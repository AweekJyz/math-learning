// File data is private to each learning space. Restored files receive new IDs.
const modeKey='aweek.math.learning.v1.mode';
const readLocal=k=>{try{return localStorage.getItem(k)}catch{return null}};
const baseSheet=()=>({students:[],classes:[],examEvents:[],learning:emptyBook()});
let personal,key,disk,broken,state,dbPromise;
function loadSpace(mine){
  if(PUBLIC_DEMO)mine=false;
  personal=mine;
  key='aweek.math.learning.v1.'+(mine?'mine':'sample');
  disk=readLocal(key);
  broken=false;
  dbPromise=null;
  state=mine?baseSheet():PUBLIC_DEMO?demoSheet():sample(makeDemoData());
  if(disk!==null)try{
    const saved=JSON.parse(disk);
    if(!saved.learning||!validateBook(saved))throw Error();
    state=saved;
  }catch{broken=true;}
  ui.sid='';ui.page='lesson';
  try{localStorage.setItem(key+'.probe','1');localStorage.removeItem(key+'.probe');}
  catch{broken=true}
  $('#storageWarning').hidden=!broken;
}
function switchSpace(mine){
  if(PUBLIC_DEMO||ONLINE)return;
  dismiss();loadSpace(mine);
  try{localStorage.setItem(modeKey,mine?'mine':'sample')}catch{}
  render();window.scrollTo(0,0);
}
function persist(data){
  if(ONLINE)return cloudSave(data);
  if(broken||readLocal(key)!==disk)throw Error('当前学情已在其他窗口更改或存储不可用。请先备份，再重新打开核对。');
  const next=JSON.stringify(data);
  try{localStorage.setItem(key,next);disk=next}
  catch{throw Error('浏览器没有足够的本地空间或已禁止存储。请导出备份，当前更改尚未保存。')}
}
function saveState(){persist(state)}
function filesDb(){
  if(!window.indexedDB)throw Error('当前浏览器未开放附件存储，请在普通浏览器窗口中打开。');
  if(!dbPromise)dbPromise=new Promise((resolve,reject)=>{
    const r=indexedDB.open(key+'.files',1);
    r.onupgradeneeded=()=>r.result.createObjectStore('files');
    r.onsuccess=()=>resolve(r.result);
    r.onerror=()=>{dbPromise=null;reject(Error('附件库不可用，请改用普通浏览器窗口。'))};
  });
  return dbPromise;
}
async function fileBatch(add=[],del=[]){
  if(ONLINE)return add.length?cloudFiles(add):undefined;
  if(!add.length&&!del.length)return;
  const db=await filesDb();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('files','readwrite'),os=tx.objectStore('files');
    tx.oncomplete=resolve;tx.onabort=()=>reject(Error('附件未写入，请检查浏览器空间。'));
    for(const [id,file] of add)os.add(file,id);
    for(const id of del)os.delete(id);
  });
}
async function fileRead(id){
  if(ONLINE)return requestCloud('/files/'+encodeURIComponent(id));
  const db=await filesDb();
  return new Promise((resolve,reject)=>{
    const r=db.transaction('files').objectStore('files').get(id);
    r.onsuccess=()=>r.result?resolve(r.result):reject(Error('未找到对应原件，请在保存它的浏览器中导出完整备份。'));
    r.onerror=()=>reject(Error('附件读取失败。'));
  });
}
function cleanup(old,next){
  const keep=new Set(next.map(f=>f.id));
  const drop=old.filter(f=>!keep.has(f.id)).map(f=>f.id);
  if(drop.length)fileBatch([],drop).catch(()=>alert('记录已更新，但有旧附件未能从本机删除。'));
}
function download(blob,name){
  const a=document.createElement('a');
  a.href=URL.createObjectURL(blob);a.download=name;document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}
const encodeFile=file=>new Promise((resolve,reject)=>{
  const r=new FileReader();r.onerror=reject;r.onload=()=>resolve(r.result);r.readAsDataURL(file);
});
const supported=['image/png','image/jpeg','image/webp','application/pdf'];
async function verifyFile(blob){
  if(!supported.includes(blob.type)||blob.size>20*1024*1024||!blob.size)throw Error('请选择 20 MB 以内的 JPG、PNG、WebP 图片或 PDF。');
  const s=new Uint8Array(await blob.slice(0,12).arrayBuffer()),head=String.fromCharCode(...s);
  if(!(blob.type==='image/png' && head.startsWith('\x89PNG\r\n\x1a\n')||
       blob.type==='image/jpeg'&&s[0]===255&&s[1]===216&&s[2]===255||
       blob.type==='image/webp'&&head.startsWith('RIFF')&&head.slice(8)==='WEBP'||
       blob.type==='application/pdf'&&head.startsWith('%PDF-')))throw Error('文件内容和类型不符，未保存。');
}
async function backup(sid='',source=state){
  const data=structuredClone(source);
  if(sid){
    const b=data.learning||emptyBook();
    // Deliberately omit fees, contacts, names of peers, shared notes, referrals and shared question bank.
    const {name,school,grade}=getStudent(sid);
    data.student={name,school,grade};
    const report={kind:'学生学情档案',version:1,student:data.student,learning:{...emptyBook()}};
    for(const k of ['notes','tasks','profiles'])report.learning[k]=b[k].filter(x=>x.sid===sid);
    for(const k of Object.keys(data))delete data[k];
    Object.assign(data,report);
  }
  const photos={};
  const assets=allAssets(data);
  if(assets.length)showToast('正在打包 '+assets.length+' 个附件，请保留页面');
  for(const id of new Set(assets.map(f=>f.id)))photos[id]=await encodeFile(await fileRead(id));
  const blob=new Blob([JSON.stringify({format:sid?'math-student-v1':'math-learning-v1',created:new Date().toISOString(),data,photos})],{type:'application/json'});
  download(blob,(sid?'单人学情':personal?'数学学情':'学情样例')+'_'+today()+'.json');
  showToast('已生成含 '+Object.keys(photos).length+' 个附件的备份');
}
const unique=(rows,fn)=>Array.isArray(rows)&&new Set(rows.map(r=>r.id)).size===rows.length&&rows.every(r=>r&&safeId(r.id)&&fn(r));
function validateBook(data){
  const v=data.learning;
  if(v==null)return true;
  const ids=new Set(data.students.map(s=>s.id));
  const skill=x=>(x.skill==null||typeof x.skill==='string')&&(!x.result||Object.hasOwn(evNames,x.result))&&
    (!x.time||typeof x.time==='string')&&(!x.due||validExamDate(x.due))&&(!x.plan||typeof x.plan==='string');
  const checks=x=>skill(x)&&(!x.checks||Array.isArray(x.checks)&&x.checks.every(r=>validExamDate(r.date)&&skill(r)));
  const source=x=>ids.has(x.sid)&&validExamDate(x.date)&&(!x.cid||safeId(x.cid))&&typeof x.title==='string';
  const q=x=>typeof x.stem==='string'&&typeof x.skill==='string'&&typeof x.source==='string'&&typeof x.verified==='boolean'&&(!x.year||typeof x.year==='string')&&(!x.school||typeof x.school==='string')&&Number.isInteger(x.minutes)&&x.minutes>0;
  const qset=a=>unique(a,q);
  if(v.version!==1||!['notes','tasks','questions','drafts','profiles','schools'].every(k=>Array.isArray(v[k]))||
    !unique(v.notes,n=>source(n)&&checks(n))||!unique(v.tasks,t=>source(t)&&skill(t)&&(!t.submitted||validExamDate(t.submitted))&&(!t.history||Array.isArray(t.history))&&Object.hasOwn(phases,t.stage)&&qset(t.items)&&unique(t.marks,checks))||
    !qset(v.questions)||!v.drafts.every(d=>ids.has(d.sid)&&qset(d.items))||!v.profiles.every(p=>ids.has(p.sid)&&(!p.limit||typeof p.limit==='string'))||
    !v.schools.every(x=>x.key&&typeof x.text==='string'&&(!x.history||Array.isArray(x.history))))return false;
  const all=new Set();
  for(const x of [...v.notes,...v.tasks,...v.questions,...v.tasks.flatMap(t=>t.items),...v.drafts.flatMap(d=>d.items)]){
    if(!Array.isArray(x.files||[]))return false;
    for(const f of x.files||[]){
      if(!safeId(f.id)||!supported.includes(f.type)||typeof f.name!=='string'||!Array.isArray(f.circles)||(all.has(f.id)&&!x.stem))return false;
      if(!f.circles.every(c=>[c.x,c.y,c.r].every(n=>Number.isFinite(n)&&n>=0&&n<=1)))return false;
      all.add(f.id);
    }
  }
  return true;
}
function parseJSON(raw){
  return JSON.parse(raw,(k,v)=>{
    if(['__proto__','constructor','prototype'].includes(k))throw Error('文件字段不合法。');
    return v;
  });
}
function decodeBackup(raw){
  const parsed=parseJSON(raw);
  if(parsed?.format==='math-student-v1')throw Error('这是单人档案，仅供查阅，不能用于恢复。');
  if(!['math-learning-v1','math-schedule-v1'].includes(parsed?.format))throw Error('请选择数学学情完整备份。更新课表请用「课表联动」。');
  const data=restoreSnapshot(parsed.data,parsed.format==='math-schedule-v1');
  if(!data.learning||!validateBook(data))throw Error('学情备份结构或关联关系不完整，未替换记录。');
  const add=[],mapping=new Map();
  for(const f of allAssets(data)){
    if(mapping.has(f.id)){
      const prior=mapping.get(f.id);
      if(prior.type!==f.type)throw Error('题图格式不一致，未导入。');
      f.id=prior.id;continue;
    }
    const str=parsed.photos?.[f.id],prefix='data:'+f.type+';base64,';
    if(typeof str!=='string'||!str.startsWith(prefix))throw Error('备份缺少附件，请在原浏览器导出完整备份。');
    const file=new Blob([Uint8Array.from(atob(str.slice(prefix.length)),x=>x.charCodeAt(0))],{type:f.type});
    const old=f.id;f.id=uid();mapping.set(old,f);add.push([f.id,file]);
  }
  return {next:data,add};
}
async function replaceData(next,add=[]){
  const before=allAssets(state);
  await fileBatch(add);
  try{persist(next)}catch(err){await fileBatch([],add.map(x=>x[0]));throw err}
  state=next;ui.sid='';ui.page='lesson';cleanup(before,allAssets(state));dismiss();render();showToast('已更新当前学情空间');
}
async function restore(file){
  if(PUBLIC_DEMO)throw Error("在线演示不接受个人备份。");
  if(ONLINE&&(disk||cloud.remote))throw Error("请先完成同步，再恢复备份。");
  let result;
  try{result=decodeBackup(await file.text());}catch(err){throw Error(err instanceof SyntaxError?'无法解析，请选择学情 JSON 备份。':err.message);}
  const {next,add}=result;
  for(const [,blob] of add)await verifyFile(blob);
  if(!confirm((ONLINE?'将用备份替换账号中所有设备的学情。确认后将同步。':'将用备份替换当前')+(personal?'个人学情':'虚构样例')+'中的所有数据。包含 '+next.students.length+' 位学生、'+next.classes.length+' 条排课、'+(next.learning?.notes.length||0)+' 条记录和 '+add.length+' 份附件。请确认已有备份。继续吗？'))return;
  await replaceData(next,add);
}
