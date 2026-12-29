import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {openAccounts,sessionSeconds,dataPath} from './auth.mjs';
import {openLearningStore,serveLearning} from './learning.mjs';

const htmlType='text/html; charset=utf-8';
const plain='text/plain; charset=utf-8';
const policy="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src blob: data:; form-action 'self'; base-uri 'none'; frame-ancestors 'none'; connect-src 'self'";
const esc=s=>String(s).replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[c]));
export function site(value){
  const u=new URL(value);
  if(u.username||u.password||u.pathname!=='/'||u.search||u.hash||
    !(u.protocol==='https:'||u.protocol==='http:'&&['localhost','127.0.0.1','[::1]'].includes(u.hostname)))throw Error('请使用独立站点的 HTTPS 地址。');
  return u.origin;
}
function send(res,status,body='',type=plain,extra={}){
  res.writeHead(status,{'Content-Type':type,'Content-Length':Buffer.byteLength(body),...extra});
  res.end(body);
}
function formPage(activate,query,error=''){
  const heading=activate?'设置学情账号':'登录数学学情';
  const target=(activate?'/activate':'/login')+query;
  return '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">'+
  '<title>'+heading+'</title><style>*{box-sizing:border-box}body{margin:0;min-height:100svh;display:grid;place-items:center;padding:22px;background:#f2f6f2;color:#1c382f;font:16px/1.55 system-ui,sans-serif}main{background:white;border:1px solid #d3e1d8;width:min(100%,400px);border-radius:20px;padding:clamp(21px,6vw,36px);box-shadow:0 14px 34px #28483009}h1{font-size:25px;margin:12px 0 4px}span{color:#157059;font-size:14px;letter-spacing:.12em}p,a{font-size:14px;color:#48665d}p{margin:0 0 22px}input,button{width:100%;font:inherit;padding:11px 12px;border:1px solid #c2d4cb;border-radius:10px;display:block;margin:6px 0 18px}button{background:#105e50;border:0;color:white;cursor:pointer;font-weight:600}a{color:#105e50}aside{color:#942a26;background:#fff4ed;padding:10px;border-radius:10px;margin:10px 0}input:focus-visible{outline:2px solid #207862}</style></head><body>'+
  '<main><span>课堂观察 · 作业 · 复测</span><h1>'+heading+'</h1><p>'+(activate?'使用独立激活码，设置至少 12 个字符的密码。':'在手机和电脑上用同一学情账号继续记录。')+'</p>'+
  (error?'<aside role="alert">'+esc(error)+'</aside>':'')+
  '<form method="post" action="'+target+'"><label>学情账号<input name="name" autocomplete="username" maxlength="80" required></label>'+
  (activate?'<label>一次性激活码<input name="code" autocomplete="off" required></label>':'')+
  '<label>密码<input type="password" name="password" autocomplete="'+(activate?'new':'current')+'-password" minlength="12" maxlength="256" required></label>'+
  '<button>'+(activate?'激活并登录':'登录')+'</button></form><a href="'+(activate?'/login':'/activate')+query+'">'+(activate?'返回登录':'首次使用，激活账号')+'</a></main></body></html>';
}
async function readForm(req){
  if(req.headers['content-type']?.split(';')[0].trim().toLowerCase()!=='application/x-www-form-urlencoded'||+req.headers['content-length']>4096)return null;
  const parts=[];let size=0;
  for await(const part of req.iterator({destroyOnReturn:false})){
    if((size+=part.length)>4096)return null;
    parts.push(part);
  }
  return new URLSearchParams(Buffer.concat(parts).toString('utf8'));
}
export function createLearningServer({origin=process.env.LEARNING_ORIGIN,scheduleOrigin=process.env.SCHEDULE_ORIGIN||'',dir=dataPath()}={}){
  origin=site(origin);
  if(scheduleOrigin)scheduleOrigin=site(scheduleOrigin);
  if(scheduleOrigin===origin)throw Error('课表和学情必须在不同站点运行。');
  const template=readFileSync(new URL('../dist/public/learning.html',import.meta.url),'utf8');
  const db=openAccounts(resolve(dir,'accounts.sqlite'));
  const store=openLearningStore(resolve(dir,'learning.sqlite'));
  const secure=origin.startsWith('https:');
  const name=secure?'__Host-math_session':'math_local';
  const cookie=(token,ttl)=>name+'='+token+'; Path=/; Max-Age='+ttl+'; HttpOnly; SameSite=Lax'+(secure?'; Secure':'');
  const failures=new Map();
  let active=0;
  async function serve(req,res){
    res.setHeader('Cache-Control','private, no-store');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('X-Frame-Options','DENY');
    res.setHeader('Cross-Origin-Resource-Policy','same-origin');
    res.setHeader('Content-Security-Policy',policy);
    res.setHeader('Referrer-Policy','same-origin');
    if(secure)res.setHeader('Strict-Transport-Security','max-age=15552000');
    const url=new URL(req.url,origin),path=url.pathname;
    const read=['GET','HEAD'].includes(req.method);
    if(url.origin!==origin)return send(res,400,'地址无效');
    if(read&&path==='/healthz')return send(res,200,'ok\n');
    if(req.headers.host?.toLowerCase().replace(secure?/:443$/:/:80$/,'')!==new URL(origin).host)return send(res,421,'站点地址不匹配');
    const token=req.headers.cookie?.split(';').map(s=>s.trim()).find(s=>s.startsWith(name+'='))?.slice(name.length+1);
    if(path==='/api/learning'||path.startsWith('/api/learning/'))return serveLearning(req,res,{db,store,origin,url,token});
    const ticket=url.searchParams.get('fromClass');
    const query=scheduleOrigin&&/^[a-f0-9]{32}$/.test(ticket)?'?fromClass='+ticket:'';
    const redirect=(location,session)=>send(res,303,'',plain,{Location:location,...(session?{'Set-Cookie':session}:{})});
    const user=db.findSession(token);
    if(path==='/'&&read){
      if(!user)return redirect('/login'+query);
      const html=template.replace('__LR_OWNER__',()=>esc(user.id)).replace('__LR_ACCOUNT__',()=>esc(user.account))
        .replace('__LR_SCHEDULE__',()=>esc(scheduleOrigin));
      return send(res,200,html,htmlType);
    }
    if(!['/login','/logout','/activate'].includes(path))return send(res,404,'页面不存在');
    const activate=path==='/activate';
    if(read&&path!=='/logout')return user?redirect('/'+query):send(res,200,formPage(activate,query),htmlType);
    if(req.method!=='POST')return send(res,405,'请求方式无效');
    if(req.headers.origin!==origin||(req.headers['sec-fetch-site']&&req.headers['sec-fetch-site']!=='same-origin'))return send(res,403,'请求来源不符');
    if(path==='/logout'){req.resume();db.logout(token);return redirect('/login',cookie('',0))}
    const form=await readForm(req);
    if(!form){req.resume();return send(res,400,'提交内容无效')}
    const account=form.get('name')?.normalize('NFKC').trim().toLowerCase();
    const now=Date.now();
    for(const [k,v] of failures)if(v.until<=now)failures.delete(k);
    const limits=[['all',120],['member:'+account,10]];
    if(active>=3||limits.some(([k,n])=>(failures.get(k)?.count||0)>=n))return send(res,429,formPage(activate,query,'尝试次数较多，请稍后再试。'),htmlType);
    for(const [k] of limits){const v=failures.get(k)||{until:now+600000,count:0};v.count++;failures.set(k,v)}
    active++;
    let issued;
    try{issued=await db.login({name:account,password:form.get('password'),code:form.get('code')?.trim(),activate,previous:token})}finally{active--}
    if(!issued)return send(res,401,formPage(activate,query,activate?'激活码已失效，或账号、密码不符合要求。':'账号或密码有误。'),htmlType);
    failures.delete('member:'+account);
    return redirect('/'+query,cookie(issued,sessionSeconds));
  }
  const server=createServer({headersTimeout:10000,requestTimeout:180000,maxHeaderSize:8192},(req,res)=>{
    serve(req,res).catch(err=>{
      if(res.writableEnded||res.destroyed)return;
      console.error('请求失败',err.code||err.name);
      if(!res.headersSent)send(res,500,'服务暂时不可用');else res.destroy();
    });
  });
  server.once('close',()=>{db.close();store.close()});
  return server;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  process.umask(0o077);
  const port=Number(process.env.PORT||8080),host=process.env.HOST||'127.0.0.1';
  const origin=site(process.env.LEARNING_ORIGIN||'http://127.0.0.1:'+port);
  if(!origin.startsWith('https:')&&!['127.0.0.1','localhost','::1'].includes(host))throw Error('HTTP 开发服务器仅允许回环地址。');
  const server=createLearningServer({origin});
  server.listen(port,host,()=>console.log('数学学情服务已启动',origin));
  for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>server.close());
}
