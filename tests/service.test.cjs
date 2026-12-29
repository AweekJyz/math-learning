const {test}=require('node:test');
const assert=require('node:assert/strict');
const {once}=require('node:events');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {randomBytes}=require('node:crypto');
async function start(t,linked=false){
  const {createLearningServer}=await import('../server/main.mjs');
  const {openAccounts}=await import('../server/auth.mjs');
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'learning-private-'));
  const db=openAccounts(path.join(dir,'accounts.sqlite'));
  const code=db.invite('teacher').code,otherCode=db.invite('second').code;
  db.close();
  const host='math.example',origin='https://'+host;
  const server=createLearningServer({origin,dir,scheduleOrigin:linked?'https://plan.example':''});
  server.listen(0,'127.0.0.1');await once(server,'listening');
  t.after(async()=>{await new Promise(done=>server.close(done));fs.rmSync(dir,{recursive:true,force:true})});
  const call=(route,{cookie='',form=null,method=form?'POST':'GET',headers={},body=null}={})=>new Promise((resolve,reject)=>{
    const input=form?new URLSearchParams(form).toString():body;
    const req=require('node:http').request({host:'127.0.0.1',port:server.address().port,path:route,agent:false,method,
      headers:{host,origin,cookie,...(input?{'Content-Type':form?'application/x-www-form-urlencoded':'application/json','Content-Length':Buffer.byteLength(input)}:{}),...headers}},res=>{
      const pieces=[];res.on('data',c=>pieces.push(c));res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,
        cookie:res.headers['set-cookie']?.[0].split(';')[0],text:Buffer.concat(pieces).toString()}));
    });
    req.on('error',reject);req.end(input);
  });
  return {call,code,otherCode,dir,pass:randomBytes(20).toString('hex')};
}
test('独立站点可离开课表启动。独立激活、双端登录、注销、跨账号隔离和原图读回',async t=>{
  const {call,code,otherCode,pass,dir}=await start(t);
  assert.equal((await call('/healthz')).status,200);
  assert.equal((await call('/')).headers.location,'/login');
  assert.equal((await call('/learning')).status,404);
  assert.equal((await call('/api/sync')).status,404);
  assert.equal((await call('/api/learning',{cookie:'__Host-pilot_session=irrelevant'})).status,401);
  assert.equal((await call('/login',{headers:{host:'other.example'}})).status,421);
  const form={name:'teacher',password:pass,code};
  assert.equal((await call('/activate',{form,headers:{origin:'https://other.example'}})).status,403);
  assert.equal((await call('/activate',{form:{...form,code:'wrong'}})).status,401);
  const phone=await call('/activate',{form});assert.equal(phone.status,303);
  assert.match(phone.cookie,/^__Host-math_session=/);assert.match(phone.headers['set-cookie'][0],/HttpOnly; SameSite=Lax; Secure/);
  assert.equal((await call('/activate',{form})).status,401);
  const page=await call('/',phone);
  assert.match(page.text,/name="lr-schedule" content=""/);
  assert.doesNotMatch(page.text,/\/api\/learning\/schedule|X-Pilot-Account|__LR_OWNER__|kebiao\.aweek/);
  const owner=page.text.match(/name="lr-owner" content="([^"]+)"/)[1];
  const headers={'X-Learning-Account':owner};
  const url='/api/learning',file=url+'/files/image1';
  const jpeg=Buffer.from([255,216,255,219,0,4]);
  assert.equal((await call(file,{method:'PUT',cookie:phone.cookie,headers:{...headers,'Content-Type':'image/jpeg'},body:jpeg})).status,201);
  const data={students:[{id:'one',name:'示例'}],classes:[],examEvents:[],learning:{version:1,notes:[{id:'obs',sid:'one',files:[{id:'image1',name:'work.jpg',type:'image/jpeg',circles:[]}]}],tasks:[],questions:[],schools:[],profiles:[],drafts:[]}};
  const save=async (device,revision,d=data)=>call(url,{method:'PUT',cookie:device.cookie,headers,body:JSON.stringify({revision,data:d})});
  assert.equal((await save(phone,0)).status,200);
  const pc=await call('/login',{form:{name:'teacher',password:pass}});
  assert.notEqual(phone.cookie,pc.cookie);
  assert.deepEqual(JSON.parse((await call(url,{cookie:pc.cookie,headers})).text).data,data);
  assert.equal((await call(file,{cookie:pc.cookie,headers})).headers['content-type'],'image/jpeg');
  assert.equal((await save(pc,0)).status,409);
  assert.equal((await save(pc,1,{...data,students:[{...data.students[0],hourlyRate:823}]})).status,400);
  assert.equal((await save(pc,1)).status,200);
  const other=await call('/activate',{form:{...form,name:'second',code:otherCode}});
  assert.equal((await call(file,{cookie:other.cookie,headers})).status,403);
  const second=(await call('/',other)).text.match(/name="lr-owner" content="([^"]+)"/)[1];
  assert.equal((await call(file,{cookie:other.cookie,headers:{'X-Learning-Account':second}})).status,404);
  assert.equal((await call('/logout',{cookie:phone.cookie,method:'POST'})).status,303);
  assert.equal((await call(url,{cookie:phone.cookie,headers})).status,401);
  assert.equal((await call(url,{cookie:pc.cookie,headers})).status,200);
  for(const name of ['accounts.sqlite','learning.sqlite'])assert.ok(fs.existsSync(path.join(dir,name)));
});
test('站点互跳只保留临时编号，登录后不携带姓名、费用或任意回跳网址',async t=>{
  const {call,code,pass}=await start(t,true);
  const q='?fromClass='+'a'.repeat(32);
  const result=await call('/'+q+'&name=secret&fee=1');
  assert.equal(result.headers.location,'/login'+q);
  assert.ok((await call(result.headers.location)).text.includes('action="/login'+q+'"'));
  const res=await call('/activate'+q,{form:{code,name:'teacher',password:pass}});
  assert.equal(res.headers.location,'/'+q);
  assert.match((await call('/',res)).text,/name="lr-schedule" content="https:\/\/plan.example"/);
  assert.equal((await call('/?fromClass=https://other.example')).headers.location,'/login');
});
