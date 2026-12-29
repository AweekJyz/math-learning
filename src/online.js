// The host supplies an authenticated owner id. Drafts have a separate key per account.
// JSON carries only attachment metadata. Store the binary first, then commit its reference.
const cloud={owner:document.querySelector('meta[name=lr-owner]')?.content,
  name:document.querySelector('meta[name=lr-account]')?.content,
  revision:0,base:null,remote:null,sending:false,polling:false,ready:false,auth:false};
function cloudStatus(text,alert=false){
  const bar=$('#lrCloud');
  bar.toggleAttribute('data-alert',alert);
  $('#lrCloudStatus').textContent=text;
}
function statusOK(){
  cloudStatus('已同步 · 第 '+cloud.revision+' 版');
}
async function requestCloud(path='',options={}){
  const ctl=new AbortController();
  const timer=setTimeout(()=>ctl.abort(),options.body instanceof Blob?150000:30000);
  try{
    const resp=await fetch('/api/learning'+path,{...options,cache:'no-store',credentials:'same-origin',redirect:'error',
      headers:{'X-Pilot-Account':cloud.owner,...options.headers},signal:ctl.signal});
    if(resp.status===204){cloud.auth=false;return null}
    if(!resp.ok){
      cloud.auth=[401,403].includes(resp.status);
      const reason=await resp.json().catch(()=>({}));
      const msg=({401:'登录已过期，请重新登录。',403:'账号或同步权限已更改，请重新登录。',
        404:'服务器没有找到这份资料。',409:'服务器已有更新。',413:'文件太大，请分开上传。',
        415:'文件类型不支持或内容不匹配。',507:'附件空间已满，请联系管理员。'})[resp.status]||
        (reason.error==='missing_file'?'有附件尚未上传，请重新选择。':'保存失败，请检查记录或稍后重试。');
      throw Object.assign(Error(msg),{status:resp.status});
    }
    cloud.auth=false;
    return path.startsWith('/files/')&&!options.method?await resp.blob():await resp.json();
  }catch(err){
    if(err.status)throw err;
    throw Error('网络不稳定，请保持页面打开，稍后重试。');
  }finally{clearTimeout(timer)}
}
async function cloudFiles(add){
  const ref=editor;
  const progress=ref?.el.querySelector('.lr-upload-status');
  const submit=ref?.el.querySelector('button[type=submit]');
  const original=submit?.innerHTML;
  try{
    for(const [i,[id,file]] of add.entries()){
      const label='上传中 '+(i+1)+' / '+add.length;
      if(progress)progress.textContent=label+' · 请保持页面打开';
      if(submit)submit.textContent=label;
      await verifyFile(file);
      await requestCloud('/files/'+encodeURIComponent(id),{method:'PUT',body:file,headers:{'Content-Type':file.type}});
    }
  }finally{
    if(progress)progress.textContent='';
    if(submit)submit.innerHTML=original;
  }
}
function verifyRemote(row){
  if(!Number.isSafeInteger(row?.revision)||row.revision<0||(row.revision>0&&!row.data))throw Error('无法核对服务器版本。');
  const data=row.data||baseSheet();
  if(!data.learning||!validateBook(data))throw Error('服务器记录结构异常，已停止写入。');
  scheduleInput(data);
  return data;
}
function cloudDraft(data,rev){
  if(broken||readLocal(key)!==disk)throw Error('另一个窗口有待同步的编辑，请先重新打开学情。');
  if(!validateBook(data))throw Error('记录校验未通过，请核对内容。');
  const next=JSON.stringify({revision:rev,data});
  try{localStorage.setItem(key,next);disk=next}
  catch{throw Error('本机空间不足，未保存这次更改。请释放空间后再试。')}
}
function cloudSave(data){
  if(!cloud.ready||cloud.remote||cloud.auth)throw Error('请先在顶部同步状态中核对账号或新版数据。');
  cloudDraft(data,cloud.revision);
  cloudStatus('本机已暂存 · 正在同步');
  queueMicrotask(pushCloud);
}
function clearCloudDraft(){
  if(readLocal(key)!==disk)throw Error('另一窗口已有更改，请重新打开核对。');
  localStorage.removeItem(key);disk=null;
}
function applyRemote(row){
  const data=verifyRemote(row);
  cloud.revision=row.revision;cloud.base=JSON.stringify(data);cloud.remote=null;
  state=data;
  if(!getStudent(ui.sid)){ui.sid='';ui.page='lesson'}
  else if(ui.cid&&!course(ui.cid))context(ui.sid,today());
  render();statusOK();
}
const sameData=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
// Only join changes to different records. Never infer a new roster or merge a deletion.
function nonOverlapping(base,ours,theirs){
  if(!base)return;
  const rest=({learning,...other})=>other;
  if(!sameData(rest(base),rest(ours))||!sameData(rest(base),rest(theirs)))return;
  const merged=structuredClone(theirs);
  for(const field of ['notes','tasks','questions','profiles','drafts','schools']){
    const keyOf=x=>field==='schools'?x.key:['profiles','drafts'].includes(field)?x.sid:x.id;
    const index=rows=>new Map(rows.map(x=>[keyOf(x),x]));
    const prior=index(base.learning[field]),mine=index(ours.learning[field]),next=index(merged.learning[field]);
    for(const k of prior.keys())if(!mine.has(k)||!next.has(k))return;
    for(const [k,item] of mine){
      if(sameData(item,prior.get(k))||sameData(item,next.get(k)))continue;
      if(!sameData(next.get(k),prior.get(k)))return;
      next.set(k,item);
    }
    merged.learning[field]=[...next.values()];
  }
  const slots=new Set();
  for(const n of merged.learning.notes.filter(n=>n.kind==='课堂')){
    const k=slotKey(n.sid,n.cid||'',n.date);
    if(slots.has(k))return;
    slots.add(k);
  }
  return validateBook(merged)?merged:undefined;
}
async function reconcile(row){
  const remote=verifyRemote(row);
  if(readLocal(key)!==disk)throw Error('另一窗口有编辑，请重新打开核对。');
  const pending=parseJSON(disk);
  if(sameData(pending.data,remote)){
    clearCloudDraft();cloud.revision=row.revision;cloud.base=JSON.stringify(remote);statusOK();return;
  }
  const merged=!editor&&cloud.base&&nonOverlapping(parseJSON(cloud.base),pending.data,remote);
  if(merged){
    cloudDraft(merged,row.revision);state=merged;cloud.revision=row.revision;cloud.base=JSON.stringify(remote);
    render();cloudStatus('已合并不同记录，正在同步');return;
  }
  cloud.remote=row;
  cloudStatus('两端有不同编辑 · 点击核对',true);
}
async function pushCloud(){
  if(!disk||cloud.sending||cloud.remote||!cloud.ready||broken)return;
  cloud.sending=true;
  try{
    while(disk&&!cloud.remote){
      if(readLocal(key)!==disk)throw Error('另一窗口已修改，请重新打开。');
      const sending=disk;
      cloudStatus('正在同步…');
      try{
        const result=await requestCloud('',{method:'PUT',body:sending,headers:{'Content-Type':'application/json'}});
        if(result.revision!==cloud.revision+1)throw Error('请重新打开核对服务器版本。');
        if(disk===sending)clearCloudDraft();
        else cloudDraft(parseJSON(disk).data,result.revision);
        cloud.revision=result.revision;cloud.base=JSON.stringify(parseJSON(sending).data);
        if(!disk)statusOK();
      }catch(err){
        if(err.status!==409)throw err;
        await reconcile(await requestCloud());
      }
    }
  }catch(err){cloudStatus('暂未同步 · '+err.message,true)}
  finally{cloud.sending=false}
}
async function pollCloud(){
  if(!cloud.ready||cloud.polling||cloud.remote||cloud.sending||editor||broken)return;
  if(disk)return pushCloud();
  if(readLocal(key)!==null)return cloudStatus('另一窗口待同步 · 请重新打开',true);
  const rev=cloud.revision;
  cloud.polling=true;
  try{
    const row=await requestCloud('?since='+rev);
    if(cloud.revision!==rev||editor||disk||cloud.sending||readLocal(key)!==null)return;
    if(row&&row.revision<rev)throw Error('检测到服务器版本回退，请先备份再重新打开。');
    if(row&&row.revision>rev)applyRemote(row);
    else statusOK();
  }catch(err){cloudStatus(err.message,true)}
  finally{cloud.polling=false}
}
function cloudManage(){
  const other=cloud.remote;
  modal('账号与同步',
    '<div class="lr-call"><strong>'+e(cloud.name)+'</strong>'+muted($('#lrCloudStatus').textContent)+'</div>'+
    (other?muted('服务器已到第 '+other.revision+' 版。本机改动仍在此设备。请先导出本机备份，然后核对两份记录。')+
      actions(btn('导出本机备份','export','','solid'),btn('导出服务器备份','remoteExport'),btn('改用服务器版本','useRemote','','link danger')):
      actions(btn('立即同步','refreshCloud','','solid','db'),btn('导出完整备份','export'),btn('使用指南','guide')))+
    (cloud.auth?'<p><a href="/login?next=learning" target="_blank" rel="noopener">重新登录课表账号</a></p>':'')+
    '<h4>在手机和电脑上使用</h4>'+muted('在其他设备上用同一个课表账号打开数学学情。照片上传时请保持页面打开，看到「已同步」后再换设备。')+
    muted('学情、照片和作业存放在你的服务器。待同步的编辑会暂存在本浏览器。课表入口只读取你确认的课次和名单。')+
    (!other?actions(btn('恢复学情备份','import','','link'),'<input hidden type="file" id="lrImport" accept=".json,application/json">'):'')+
    '<hr>'+actions(btn('返回课表','backSchedule'),btn('退出账号','cloudLogout','','link danger')));
}
async function onlineAction(k){
  if(k==='refreshCloud'){dismiss();await pollCloud()}
  if(k==='remoteExport'&&cloud.remote){
    const ref=editor;ref.busy=true;
    try{await backup('',cloud.remote.data||baseSheet())}finally{ref.busy=false}
  }
  if(k==='useRemote'&&cloud.remote&&confirm('确认已备份本机改动？将放弃本机待同步的版本并读取服务器记录。')){
    const remote=await requestCloud();verifyRemote(remote);clearCloudDraft();dismiss();applyRemote(remote);
  }
  if(k==='scheduleCloud'){
    const ref=editor;if(ref)ref.busy=true;
    const launch=$('[data-l=scheduleCloud]');if(launch)launch.disabled=true;
    try{
      const row=await requestCloud('/schedule');
      if(!row.data)throw Error('服务器还没有课表。请先在「我的课表」开启同步并上传，或在这里选择课表 JSON。');
      if(editor===ref)previewLink(row.data);
    }finally{if(ref)ref.busy=false;if(launch)launch.disabled=false}
  }
  if(k==='backSchedule')location.href='/';
  if(k==='cloudLogout'){
    if(disk||cloud.sending)throw Error('还有编辑待同步，请先同步或导出备份。');
    const f=document.createElement('form');f.method='post';f.action='/logout';document.body.append(f);f.submit();
  }
}
function cloudRender(){
  const mode=$('#studyMode');mode.innerHTML='账号与备份'+icon('down');mode.title='账号与备份';
  $('#toolbar').innerHTML=btn('课表联动','link','','','date')+btn('同步','refreshCloud','','solid','db');
  $('#mainContent').innerHTML=panel();
}
async function startCloud(){
  personal=true;broken=false;key='math.learning.pending.v1.'+cloud.owner;
  $('#studyMode').disabled=true;
  $('.mast').insertAdjacentHTML('afterend','<div class="lr-cloud" id="lrCloud"><button id="lrCloudStatus" type="button" aria-live="polite" data-l="manage" disabled>读取学情中…</button><a href="/">返回课表</a></div>');
  try{
    if(!cloud.owner||!cloud.name)throw Error('未获得登录信息。');
    disk=localStorage.getItem(key);
    const row=await requestCloud();
    const data=verifyRemote(row);
    ui.sid='';ui.page='lesson';
    if(disk){
      const pending=parseJSON(disk);state=verifyRemote(pending);
      cloud.revision=pending.revision;
      if(row.revision!==pending.revision)await reconcile(row);
      else cloud.base=JSON.stringify(data);
    }else{state=data;cloud.revision=row.revision;cloud.base=JSON.stringify(data)}
    document.addEventListener('click',click);
    document.addEventListener('change',change);
    document.addEventListener('input',typing);
    controls();render();
    cloud.ready=true;
    $('#studyMode').disabled=false;$('#lrCloudStatus').disabled=false;
    if(disk&&!cloud.remote)pushCloud();else if(!cloud.remote)statusOK();
    const wake=()=>{if(!document.hidden)pollCloud()};
    setInterval(wake,12000);
    window.addEventListener('online',wake);window.addEventListener('focus',wake);
    document.addEventListener('visibilitychange',wake);
    window.addEventListener('beforeunload',ev=>{if(editor?.dirty||editor?.busy||disk){ev.preventDefault();ev.returnValue=''}});
  }catch(err){
    cloudStatus('尚未连接',true);
    $('#mainContent').innerHTML='<div class="lr lr-stack">'+card('暂时无法打开学情',muted(err.message)+
      '<p><a href="/learning">重新加载</a>　<a href="/login?next=learning">登录课表账号</a></p>')+'</div>';
  }
}
