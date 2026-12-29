// Only the learning service can access this store.
import { DatabaseSync } from 'node:sqlite';


const MiB = 1024 * 1024;
const limit = 20 * MiB;
const quota = 5 * 1024 * MiB;
const id = s => typeof s === 'string' && /^[A-Za-z0-9_-]{1,100}$/.test(s);
const types = ['image/jpeg','image/png','image/webp','application/pdf'];
const plain = o => !!o && typeof o === 'object' && !Array.isArray(o);
const safe = (x, d=0) => d<=48 && (Array.isArray(x) ? x.every(v=>safe(v,d+1)) :
  plain(x) ? Object.keys(x).every(k=>!['__proto__','constructor','prototype'].includes(k)&&safe(x[k],d+1)) :
  typeof x !== 'number' || Number.isFinite(x));
const distinct = rows => Array.isArray(rows) && rows.every(r=>plain(r)&&id(r.id)) && new Set(rows.map(r=>r.id)).size===rows.length;
const revision = n => Number.isSafeInteger(n) && n>=0;
function checkSnapshot(data) {
  if(!plain(data)||!safe(data)||Object.keys(data).some(k=>!['students','classes','examEvents','learning','updatedAt'].includes(k))) return null;
  const allowed=(v,keys)=>plain(v)&&Object.keys(v).every(k=>keys.includes(k));
  const studentFields=['id','name','grade','school','sourceId','inactive','exams'];
  const classFields=['id','studentId','subject','type','mode','isTrial','date','dayOfWeek','startDate','endDate','startTime','duration','notes','lessonNotes','skipDates','rescheduledFrom','attendedDates','leaveDates'];
  const b=data.learning;
  if(!Array.isArray(data.students)||!Array.isArray(data.classes)||
    data.students.some(s=>!allowed(s,studentFields))||
    data.classes.some(c=>!allowed(c,classFields)||['skipDates','attendedDates','leaveDates'].some(k=>
      c[k]!=null&&(!Array.isArray(c[k])||c[k].some(d=>typeof d!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(d))))||
      (c.rescheduledFrom!=null&&!allowed(c.rescheduledFrom,['classId','date']))||
      (c.lessonNotes!=null&&(!plain(c.lessonNotes)||Object.entries(c.lessonNotes).some(([d,v])=>!/^\d{4}-\d{2}-\d{2}$/.test(d)||typeof v!=='string')))))return null;
  if(!plain(b)||b.version!==1||![data.students,data.classes,data.examEvents,b.notes,b.tasks,b.questions].every(distinct)||
    ![b.drafts,b.profiles,b.schools].every(Array.isArray)) return null;
  const roster=new Set(data.students.map(s=>s.id));
  if(data.students.some(s=>typeof s.name!=='string'||!s.name.trim())||data.classes.some(c=>!roster.has(c.studentId))||
    [...b.notes,...b.tasks,...b.profiles,...b.drafts].some(r=>!plain(r)||!roster.has(r.sid))||
    [...b.tasks,...b.drafts].some(r=>!distinct(r.items))||b.tasks.some(r=>!distinct(r.marks))||
    b.schools.some(s=>!plain(s)||typeof s.key!=='string'||typeof s.text!=='string'))return null;
  const refs=new Map();
  for(const row of [...b.notes,...b.tasks,...b.questions,...b.tasks.flatMap(t=>t.items),...b.drafts.flatMap(d=>d.items)]){
    if(row.files!=null&&!Array.isArray(row.files))return null;
    for(const f of row.files||[]){
      if(!plain(f)||!id(f.id)||!types.includes(f.type)||typeof f.name!=='string'||!Array.isArray(f.circles)||
        (refs.has(f.id)&&refs.get(f.id)!==f.type))return null;
      refs.set(f.id,f.type);
    }
  }
  return refs;
}
function imageOrPdf(mime,b){
  return mime==='image/jpeg'? b.length>3&&b[0]===255&&b[1]===216&&b[2]===255 :
    mime==='image/png'? b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])) :
    mime==='image/webp'? b.toString('latin1',0,4)==='RIFF'&&b.toString('latin1',8,12)==='WEBP' :
    mime==='application/pdf'&&b.toString('latin1',0,5)==='%PDF-';
}
export function openLearningStore(path) {
  const db=new DatabaseSync(path);
  db.exec(`PRAGMA busy_timeout=5000;
    PRAGMA foreign_keys=ON;
    PRAGMA journal_mode=WAL;
    CREATE TABLE IF NOT EXISTS sheets (
      owner TEXT NOT NULL, rev INTEGER NOT NULL, saved INTEGER NOT NULL, data TEXT NOT NULL,
      PRIMARY KEY(owner,rev)
    ) STRICT;
    CREATE TABLE IF NOT EXISTS attachments (
      owner TEXT NOT NULL, id TEXT NOT NULL, mime TEXT NOT NULL, added INTEGER NOT NULL, bytes BLOB NOT NULL,
      PRIMARY KEY(owner,id)
    ) STRICT;
    CREATE TABLE IF NOT EXISTS sheet_files (
      owner TEXT NOT NULL, rev INTEGER NOT NULL, file TEXT NOT NULL,
      PRIMARY KEY(owner,rev,file),
      FOREIGN KEY(owner,rev) REFERENCES sheets(owner,rev) ON DELETE CASCADE,
      FOREIGN KEY(owner,file) REFERENCES attachments(owner,id)
    ) STRICT;
    CREATE INDEX IF NOT EXISTS attached ON sheet_files(owner,file);`);
  const latest=db.prepare('SELECT rev AS revision, saved AS updatedAt FROM sheets WHERE owner=? ORDER BY rev DESC LIMIT 1');
  const meta=owner=>latest.get(owner)||{revision:0,updatedAt:null};
  const read=db.prepare('SELECT rev AS revision, saved AS updatedAt, data FROM sheets WHERE owner=? ORDER BY rev DESC LIMIT 1');
  const asset=db.prepare('SELECT mime,bytes FROM attachments WHERE owner=? AND id=?');
  const check=db.prepare('SELECT mime FROM attachments WHERE owner=? AND id=?');
  const space=db.prepare('SELECT coalesce(sum(length(bytes)),0) AS used FROM attachments WHERE owner=?');
  const prune=db.prepare(`DELETE FROM attachments WHERE owner=? AND added<? AND NOT EXISTS
    (SELECT 1 FROM sheet_files WHERE owner=attachments.owner AND file=attachments.id)`);
  const insert=db.prepare('INSERT INTO attachments VALUES (?,?,?,?,?)');
  const save=db.prepare('INSERT INTO sheets VALUES (?,?,?,?)');
  const link=db.prepare('INSERT INTO sheet_files VALUES (?,?,?)');
  const trim=db.prepare('DELETE FROM sheets WHERE owner=? AND rev<=?');
  const atomic=fn=>{
    db.exec('BEGIN IMMEDIATE');
    try{const value=fn();db.exec('COMMIT');return value}
    catch(e){db.exec('ROLLBACK');throw e}
  };
  return {
    close:()=>db.close(),
    current(owner,since){
      if(meta(owner).revision===since)return null;
      const row=read.get(owner);
      return row?{...row,data:JSON.parse(row.data)}:{revision:0,updatedAt:null,data:null};
    },
    file:(owner,fid)=>asset.get(owner,fid),
    putFile(owner,fid,mime,bytes){
      return atomic(()=>{
        const existing=asset.get(owner,fid);
        if(existing)return existing.mime===mime&&bytes.equals(existing.bytes)?200:409;
        const now=Date.now();
        prune.run(owner,now-7*86400000);
        if(space.get(owner).used+bytes.length>quota)return 507;
        insert.run(owner,fid,mime,now,bytes);
        return 201;
      });
    },
    put(owner,payload) {
      if(!plain(payload)||!revision(payload.revision))return {error:'invalid_snapshot'};
      const refs=checkSnapshot(payload.data);
      if(!refs)return {error:'invalid_snapshot'};
      const str=JSON.stringify(payload.data);
      return atomic(()=>{
        const current=meta(owner);
        if(current.revision!==payload.revision)return {error:'conflict',...current};
        for(const [fid,type] of refs)if(check.get(owner,fid)?.mime!==type)return {error:'missing_file'};
        const rev=current.revision+1,now=Date.now();
        save.run(owner,rev,now,str);
        for(const fid of refs.keys())link.run(owner,rev,fid);
        trim.run(owner,rev-10);
        prune.run(owner,now-7*86400000);
        return {revision:rev,updatedAt:now};
      });
    }
  };
}
async function bytes(req,max){
  if(Number(req.headers['content-length'])>max)return null;
  let size=0;
  const parts=[];
  for await(const chunk of req.iterator({destroyOnReturn:false})){
    size+=chunk.length;
    if(size>max)return null;
    parts.push(chunk);
  }
  return Buffer.concat(parts);
}
export async function serveLearning(req,res,{db,store,origin,url,token}){
  function reply(status,data){
    if(!req.complete)req.resume();
    res.statusCode=status;
    if(status===204)return res.end();
    res.setHeader('Content-Type','application/json; charset=utf-8');
    res.end(JSON.stringify(data));
  }
  const get=req.method==='GET';
  if(!get&&req.method!=='PUT')return reply(405,{error:'method_not_allowed'});
  const user=db.findSession(token,Date.now());
  if(!user)return reply(401,{error:'unauthorized'});
  const owner=user.id;
  if(req.headers['x-learning-account']!==owner||
    (req.headers['sec-fetch-site']&&req.headers['sec-fetch-site']!=='same-origin')||
    ((!get||req.headers.origin!==undefined)&&req.headers.origin!==origin))return reply(403,{error:'forbidden'});
  const path=url.pathname;
  const fid=/^\/api\/learning\/files\/([A-Za-z0-9_-]{1,100})$/.exec(path)?.[1];
  if(!fid&&path!=='/api/learning')return reply(404,{error:'not_found'});
  if(get&&fid){
    const file=store.file(owner,fid);
    if(!file)return reply(404,{error:'file_not_found'});
    res.writeHead(200,{'Content-Type':file.mime,'Content-Length':file.bytes.byteLength,
      'Content-Disposition':'attachment','Content-Security-Policy':"default-src 'none'; sandbox"});
    return res.end(file.bytes);
  }
  if(get){
    const since=url.searchParams.has('since')?Number(url.searchParams.get('since')):undefined;
    if(since!==undefined&&!revision(since))return reply(400,{error:'invalid_query'});
    const latest=store.current(owner,since);
    return latest?reply(200,latest):reply(204);
  }
  const mime=req.headers['content-type']?.split(';')[0].trim().toLowerCase();
  if(req.headers['content-encoding']||!(fid?types.includes(mime):mime==='application/json'))return reply(415,{error:'bad_type'});
  const buf=await bytes(req,fid?limit:8*MiB);
  if(!buf)return reply(413,{error:'too_large'});
  const current=db.findSession(token,Date.now());
  if(!current)return reply(401,{error:'unauthorized'});
  if(current.id!==owner)return reply(403,{error:'forbidden'});
  if(fid){
    if(!imageOrPdf(mime,buf))return reply(415,{error:'bad_type'});
    const status=store.putFile(owner,fid,mime,buf);
    return reply(status,status<300?{saved:true}:{error:status===507?'quota':'file_conflict'});
  }
  let body;
  try{body=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(buf))}catch{return reply(400,{error:'invalid_snapshot'})}
  const result=store.put(owner,body);
  return reply(result.error==='conflict'?409:result.error?400:200,result);
}
