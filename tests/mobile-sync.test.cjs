const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {Readable}=require('node:stream');
const {JSDOM,VirtualConsole}=require(process.env.JSDOM_PATH||'jsdom');
const root=path.resolve(__dirname,'..');
const origin='https://school.example',empty=()=>({students:[],classes:[],examEvents:[],learning:{
  version:1,notes:[],tasks:[],schools:[],profiles:[],drafts:[],questions:[]
}});
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/aLoAAAAASUVORK5CYII=','base64');
const next=()=>new Promise(r=>setImmediate(r));
async function until(fn,msg){
  for(let i=0;i<120;i++){if(fn())return;await next()}
  assert.fail(msg());
}
async function host(t){
  const {openLearningStore,serveLearning}=await import('../dist/learning.mjs');
  const temp=fs.mkdtempSync(path.join(os.tmpdir(),'math-sync-'));
  const store=openLearningStore(path.join(temp,'learning.sqlite'));
  t.after(()=>{store.close();fs.rmSync(temp,{recursive:true,force:true})});
  const db={findSession:token=>token&&({id:token,sync_enabled:token!=='guest'}),
    syncLatest:()=>({revision:4}),syncSnapshot:()=>({data:{students:[{id:'s1',name:'测试甲',phone:'secret'}],
      classes:[],packages:[{fee:123}],examEvents:[]}})};
  // Exercise the actual API with in-process streams. No external network or real account.
  const call=async(route,{method='GET',headers={},body,token='owner',source=origin}={})=>{
    const parts=body?[body instanceof Blob?Buffer.from(await body.arrayBuffer()):Buffer.from(body)]:[];
    const req=Readable.from(parts);req.method=method;req.headers={origin:source,'x-pilot-account':token};
    for(const [name,value] of Object.entries(headers))req.headers[name.toLowerCase()]=value;
    let response;
    const res={statusCode:200,headers:{},setHeader(k,v){this.headers[k]=String(v)},writeHead(s,h){this.statusCode=s;Object.assign(this.headers,h)},
      end(data){response=new Response(data,{status:this.statusCode,headers:this.headers})}};
    await serveLearning(req,res,{db,store,origin,url:new URL(route,origin),token});
    return response;
  };
  const save=(data,revision=0)=>call('/api/learning',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({data,revision})});
  return {store,call,save};
}
test('仅本人能读取自己的记录和原件，课表投影无联系方式及收费',async t=>{
  const {call,save,store}=await host(t),api='/api/learning',f=api+'/files/test1';
  assert.equal((await call(api,{token:''})).status,401);
  assert.equal((await call(api,{token:'guest'})).status,403);
  assert.equal((await call(api,{headers:{'X-Pilot-Account':'wrong'}})).status,403);
  assert.equal((await call(api,{source:'https://untrusted.example'})).status,403);
  const mapped=await (await call(api+'/schedule')).json();
  assert.deepEqual(mapped.data.students,[{id:'s1',name:'测试甲'}]);
  assert.equal(mapped.data.packages,undefined);
  const sheet=empty();
  sheet.students.push({id:'s1',name:'测试甲'});
  sheet.learning.notes.push({id:'n1',sid:'s1',date:'2026-12-29',kind:'课堂',title:'板书',
    files:[{id:'test1',type:'image/png',name:'图.png',circles:[]}]});
  assert.equal((await save(sheet)).status,400);
  const upload={method:'PUT',headers:{'Content-Type':'image/png'},body:png};
  assert.equal((await call(f,{...upload,body:'<html>'})).status,415);
  assert.equal((await call(f,upload)).status,201);
  assert.equal((await call(f,upload)).status,200);
  assert.equal((await call(f,{...upload,body:Buffer.concat([png,png])})).status,409);
  assert.equal((await call(f,{token:'other'})).status,404);
  assert.equal((await save(sheet)).status,200);
  assert.equal((await save(empty())).status,409);
  assert.equal((await call(api+'?since=1')).status,204);
  assert.equal(store.current('owner').data.learning.notes.length,1);
  assert.deepEqual(Buffer.from(await (await call(f)).arrayBuffer()),png);
  assert.equal((await save({...sheet,packages:[]},1)).status,400);
});
function device(t,call,demo=false){
  const file=demo?'docs/index.html':'dist/public/learning.html';
  const source=fs.readFileSync(path.join(root,file),'utf8').replace('__LR_OWNER__','owner').replace('__LR_ACCOUNT__','模拟老师');
  const errors=[],cc=new VirtualConsole();
  cc.on('jsdomError',e=>errors.push(e.cause?.stack||e.message));
  const dom=new JSDOM(source,{url:demo?'https://example.github.io/math-learning/#schedule='+'1'.repeat(32):origin+'/learning',
    virtualConsole:cc,runScripts:'dangerously',pretendToBeVisual:true,beforeParse(w){
      Object.assign(w,{fetch:call,structuredClone,File,Blob,scrollTo(){},alert:m=>errors.push(m),confirm:()=>true});
      Object.assign(w.URL,{createObjectURL(){return 'blob:fixture'},revokeObjectURL(){}});
      w.HTMLElement.prototype.scrollIntoView=function(){};
      Object.assign(w.HTMLDialogElement.prototype,{showModal(){this.open=true},close(){this.open=false}});
      if(demo)w.localStorage.setItem('aweek.math.learning.v1.mode','mine');
    }});
  const w=dom.window,d=w.document;
  const el=s=>d.querySelector(s);
  const diagnostic=()=>errors.join(' / ')+' '+d.body.innerText?.slice(0,450)+' '+el('#lrError')?.textContent+' '+el('#lrCloudStatus')?.textContent;
  const click=(k,a)=>{const button=el('[data-l="'+k+'"]'+(a?'[data-arg="'+a+'"]':''));assert.ok(button,k+' '+diagnostic());button.click()};
  t.after(()=>{w.close();assert.deepEqual(errors,[])});
  const submit=()=>el('#lrDialog button[type=submit]').click();
  const wait=fn=>until(fn,diagnostic);
  const select=async(count=1)=>{
    const input=el('#lrAlbum');
    Object.defineProperty(input,'files',{configurable:true,value:Array.from({length:count},(_,i)=>new File([png],i+'.png',{type:'image/png'}))});
    input.dispatchEvent(new w.Event('change',{bubbles:true}));
    await wait(()=>d.querySelectorAll('#lrFiles .lr-file').length===count);
  };
  return {w,d,el,click,submit,wait,select,source};
}
test('手机拍板书、相册多选、收作业后电脑能查看原图并回写，两端独立修改可合并',async t=>{
  const {store,call}=await host(t);
  const phone=device(t,call),desktop=device(t,call);
  await phone.wait(()=>phone.el('[data-l=student]'));
  phone.click('student');phone.el('input[name=name]').value='示例学生';phone.submit();
  await phone.wait(()=>store.current('owner').revision===1&&!phone.el('#lrDialog'));
  desktop.click('refreshCloud');await desktop.wait(()=>desktop.el('#lrPerson'));
  phone.click('capture','board');
  assert.equal(phone.el('#lrCamera').getAttribute('capture'),'environment');
  assert.equal(phone.el('#lrAlbum').multiple,true);
  await phone.select(2);phone.submit();
  await phone.wait(()=>store.current('owner').revision===2&&!phone.el('#lrDialog'));
  const record=store.current('owner').data.learning.notes[0];
  assert.equal(record.files.length,2);
  assert.equal((await call('/api/learning/files/'+record.files[0].id)).status,200);
  desktop.click('capture','work');await desktop.select();desktop.submit();
  await desktop.wait(()=>store.current('owner').revision===3&&!desktop.el('#lrDialog'));
  assert.equal(store.current('owner').data.learning.tasks[0].stage,'received');
  assert.equal(store.current('owner').data.learning.notes.length,1);
  phone.click('refreshCloud');
  await phone.wait(()=>phone.el('#lrCloudStatus').textContent.includes('第 3 版'));
  phone.click('page','work');assert.match(phone.el('#mainContent').textContent,/待批改|作业/);
  assert.equal(phone.w.localStorage.getItem('math.learning.pending.v1.owner'),null);
});
test('公开演示隔离私人存储和登录接口，可以模拟调课、重置',async t=>{
  const a=device(t,()=>{throw Error('公开演示不应访问同步接口')},true);
  assert.doesNotMatch(a.source,/aweek\.math\.learning\.v1\.|\/api\/learning|__LR_OWNER__/);
  assert.match(a.el('#mainContent').textContent,/小禾/);a.click('manage');
  assert.equal(a.el('[data-l=switch],#lrImport'),null);a.click('link');
  assert.equal(a.el('[data-l=personalLink],#lrLinkFile'),null);
  a.click('demoMove');assert.equal(a.el('#lrSlot').value,'demo-rescheduled');
  a.click('reset');await next();assert.ok(a.el('#lrSlot').value!=='demo-rescheduled');
});

test('从账号读取排课要先确认，第一次上传失败可重试，换设备补交保留首次日期及附件',async t=>{
  const {call,store}=await host(t);
  let failFirst=true;
  const phone=device(t,async (path,opt)=>{
    if(path.includes('/files/')&&opt.method==='PUT'&&failFirst){
      failFirst=false;
      throw new Error('offline');
    }
    return call(path,opt);
  });
  await phone.wait(()=>phone.el('[data-l=scheduleCloud]'));
  phone.click('scheduleCloud');
  await phone.wait(()=>phone.el('#lrDialog button[type=submit]'));
  assert.equal(store.current('owner').revision,0);
  phone.submit();
  await phone.wait(()=>phone.el('#lrCloudStatus').textContent.includes('第 1 版'));
  assert.deepEqual(store.current('owner').data.students.map(x=>x.sourceId),['s1']);
  assert.equal(store.current('owner').data.students[0].phone,undefined);
  phone.click('capture','work');await phone.select();
  const day=new Date(Date.now()-2*86400000).toISOString().slice(0,10);
  phone.el('input[name=intakeDate]').value=day;
  phone.submit();await phone.wait(()=>phone.el('#lrError:not([hidden])'));
  assert.match(phone.el('#lrError').textContent,/网络/);
  assert.equal(phone.d.querySelectorAll('#lrFiles .lr-file').length,1);
  assert.equal(store.current('owner').revision,1);
  phone.submit();await phone.wait(()=>phone.el('#lrCloudStatus').textContent.includes('第 2 版'));
  const first=store.current('owner').data.learning.tasks[0];
  const desktop=device(t,call);
  await desktop.wait(()=>desktop.el('#lrPerson'));
  desktop.click('page','work');desktop.click('task',first.id);
  await desktop.wait(()=>desktop.el('#lrFiles img[src="blob:fixture"]'));
  assert.equal(desktop.el('[name=channel]').value,'照片或文件');
  desktop.click('cancel');
  desktop.click('capture','work');
  const field=desktop.el('select[name=target]');
  field.value=first.id;field.dispatchEvent(new desktop.w.Event('change',{bubbles:true}));
  await desktop.select();desktop.submit();
  await desktop.wait(()=>desktop.el('#lrCloudStatus').textContent.includes('第 3 版'));
  const rows=store.current('owner').data.learning.tasks;
  assert.equal(rows.length,1);assert.equal(rows[0].files.length,2);
  assert.equal(rows[0].submitted,day);assert.equal(rows[0].history.length,2);
  assert.equal(rows[0].files[0].id,first.files[0].id);
});

test('重新登录成功后即使服务器版本未变化，也能恢复同步',async t=>{
  const {call,store}=await host(t);
  let expired=false;
  const phone=device(t,(path,opt)=>call(path,{...opt,token:expired?'':'owner'}));
  await phone.wait(()=>phone.el('[data-l=student]'));
  expired=true;
  phone.click('refreshCloud');await phone.wait(()=>phone.el('#lrCloudStatus').textContent.includes('登录已过期'));
  expired=false;
  phone.click('refreshCloud');await phone.wait(()=>phone.el('#lrCloudStatus').textContent.includes('已同步'));
  phone.click('student');phone.el('input[name=name]').value='示例乙';phone.submit();
  await phone.wait(()=>store.current('owner').revision===1);
});
