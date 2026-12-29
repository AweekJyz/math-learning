// Exchange scoped messages between two already signed-in windows. No shared cookie or database.
let localSchedule='';
function setScheduleFile(){
  if(ONLINE||PUBLIC_DEMO||!personal||location.protocol!=='file:')return;
  modal('设置本机课表链接',inp('本机课表文件地址','address',localSchedule,'file:///…/课表.html')+
    muted('可选。在浏览器打开你信任的本地课表，复制地址到这里。留空会关闭互跳。只在本窗口有效。'),v=>{
      if(!v.address){localSchedule='';return}
      let u;
      try{u=new URL(v.address)}catch{}
      if(u?.protocol!=='file:'||u.host||u.search||u.hash||u.href===location.href||!u.pathname.endsWith('.html'))throw Error('请使用本机的 file:/// 文件地址。');
      localSchedule=u.href;
    });
}
function scheduleSite(){
  if(PUBLIC_DEMO||!personal)return '';
  if(!ONLINE)return location.protocol==='file:'?localSchedule:'';
  const configured=document.querySelector('meta[name=lr-schedule]')?.content;
  if(!configured)return '';
  try{
    const url=new URL(configured);
    if(url.origin!==location.origin&&url.origin===configured&&
        (url.protocol==='https:'||url.protocol==='http:'&&['localhost','127.0.0.1','[::1]'].includes(url.hostname)))return url.href;
  }catch{}
  return '';
}
function attendance(c,day){
  if(c?.attendedDates?.includes(day))return '已登记上课';
  if(c?.leaveDates?.includes(day))return '请假';
  if(c?.skipDates?.includes(day))return '停排或调课';
  return c&&isClassOnDate(c,day)?'已排课':'';
}
function attendanceCard(s){
  if(!s.sourceId)return '';
  const end=today(),start=dayPlus(end,-29);
  const rows=state.classes.filter(c=>c.studentId===s.id);
  const count=k=>rows.reduce((sum,c)=>sum+(c[k]||[]).filter(d=>d>=start&&d<=end&&(k==='attendedDates'?isClassOnDate(c,d):c.skipDates?.includes(d))).length,0);
  const moved=rows.filter(c=>c.rescheduledFrom&&c.date>=start&&c.date<=end).length;
  const summary='已登记上课 '+count('attendedDates')+' 次 · 请假 '+count('leaveDates')+' 次 · 调入 '+moved+' 次';
  return card('近 30 天上课情况',line('<strong>'+e(summary)+'</strong>')+
    muted('按上次关联时的课表记录统计。未登记的排课不计入已上课。')+
    actions(btn('近期课次','slots','','small','date'),scheduleSite()?btn('查看剩余课次 ↗','toSchedule','student','small'):''),
    btn('更新课表','link','','link','date'));
}
function scheduleTools(s,cls,n){
  if(!scheduleSite())return '';
  if(!s.sourceId)return actions(btn('关联课表学生','link','','small','date'),btn('在课表新建学生 ↗','toSchedule','studentDraft','link'));
  return '<div class="lr-cross">'+actions(btn('查看剩余课次 ↗','toSchedule','student','small','date'),
    cls?btn('课表中的这节课 ↗','toSchedule','lesson','small'):'',
    cls&&n?btn('分享本节课内容','shareSummary','','link'):'')+'</div>';
}
function shareSummary(){
  const s=student(),n=currentNote(),c=scheduled(ui.sid,ui.date,ui.cid);
  if(!s?.sourceId||!c||!n||!scheduleSite())return;
  const seed=lessonText([n.title,n.skill].filter(Boolean).join(' · '));
  modal('分享本节课内容',line(chip(s.name),chip(ui.date+' '+c.startTime))+
    area('将带到课表的课堂摘要','summary',seed,'例如，圆的切线证明与辅助线',4,'required')+
    muted('仅发送这里的文字和本节课的编号、日期。在课表确认后才追加。作业、照片、批改与私密观察保留在学情里。'),v=>{
      if(!v.summary||v.summary.length>500||lessonText(v.summary)!==v.summary)throw Error('请填写 500 字以内的上课内容，去掉费用和联系方式。');
      openSchedule('summary',v.summary);
    },'在课表核对 ↗');
}
function openSchedule(action,summary=''){
  const addr=scheduleSite();
  if(!addr)throw Error('暂未设置独立课表入口。可以用课表导出的学生与课次文件。');
  const ticket=Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join('');
  const target=new URL(addr),local=target.protocol==='file:';
  if(local)target.hash='fromStudy='+ticket;else target.searchParams.set('fromStudy',ticket);
  const payload={action};
  const s=student(),sourceSid=ui.sid;
  if(action==='studentDraft'){
    if(!s||s.sourceId||!confirm('将姓名、年级和学校带到课表的新建学生表单？需要在课表中确认保存。'))return;
    payload.student={name:s.name,grade:s.grade||'',school:s.school||''};
  }else if(action!=='roster'){
    if(!s?.sourceId)throw Error('先在「课表联动」中关联这位学生。');
    payload.sid=s.sourceId;
    if(action!=='student'){
      if(!scheduled(s.id,ui.date,ui.cid))throw Error('请先选择关联课次。');
      payload.cid=ui.cid;payload.date=ui.date;
      if(action==='summary')payload.summary=summary;
    }
  }
  const child=window.open(target.href,'_blank');
  if(!child)throw Error('请允许打开新窗口，或改用课表文件。');
  dismiss();
  let port;
  const finish=()=>{window.removeEventListener('message',ready);clearTimeout(timer);port?.close()};
  const timer=setTimeout(()=>{finish();showToast('未收到课表回应。请在两个站点分别登录后再试。')},180000);
  function ready(ev){
    if(ev.source!==child||(ev.origin!==target.origin&&!(local&&ev.origin==='file://'))||ev.data?.type!=='math-learning.ready.v1'||ev.data.ticket!==ticket||ev.ports?.length!==1)return;
    window.removeEventListener('message',ready);
    port=ev.ports[0];
    port.onmessage=event=>{
      finish();
      const response=event.data;
      if(response?.type!=='math-learning.reply.v1'||!personal)return;
      if(response.result==='cancel')return showToast('课表未做更改');
      if(response.result==='missing')return showToast('课表未找到对应学生或课次，请重新关联。');
      if(response.result==='saved')return showToast('课表已更新本节课内容');
      if(action==='roster'&&response.result==='roster'&&!editor){
        try{previewLink(response.snapshot)}catch(err){fail(err)}
      }
      if(action==='studentDraft'&&response.result==='studentDraft'&&ui.sid===sourceSid)
        showToast('请在课表保存后，回到课表联动核对并关联档案。');
    };
    port.postMessage({type:'math-learning.request.v1',payload});
  }
  window.addEventListener('message',ready);
}
