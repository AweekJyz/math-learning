// Review incoming class data before binding it to a learning record.
function linkPanel(){
  const live=state.students.filter(s=>s.sourceId&&!s.inactive).length;
  const stamp=state.updatedAt?new Date(state.updatedAt).toLocaleString('zh-CN',{hour12:false}):'';
  const info=PUBLIC_DEMO?'<div class="lr-call"><strong>示例课表</strong>'+muted('从下方课次进入对应的学生。正课与晚自习分开。')+'</div>'+
    (demoCanMove()?actions(btn('模拟调课 · 小禾今天的数学课改到明天','demoMove','','solid','date')):muted('可通过「重置演示」恢复初始课表。')):personal?
    '<div class="lr-call"><strong>'+(stamp?'已关联 '+live+' 位学生':'按需关联课表')+'</strong>'+
    muted((stamp?'上次更新于 '+stamp+'。':'')+'只读取姓名、年级、学校以及上课时间、内容和出勤。课表调整后可再次更新。')+'</div>'+
    actions(scheduleSite()?btn('打开课表核对名单 ↗','scheduleCloud','','solid','date'):'',
      btn('选择课表文件','linkFile','','','date'),'<input hidden type="file" id="lrLinkFile" accept=".json,application/json">',
      !ONLINE&&location.protocol==='file:'?btn('设置本机课表链接','scheduleFile','','link'):'',
      stamp?btn('解除关联','unlink','','link danger'):'')+
    muted('学生按编号关联。同名档案需手动核对。费用、联系方式和课包留在课表中。')
    :'<div class="lr-call"><strong>正在使用虚构样例</strong>'+muted('可以点下方课次体验联动。真实名单在个人空间中单独保存。')+'</div>'+actions(btn('切到个人空间并关联','personalLink','','solid','date'));
  const courses=[];
  for(let n=0;n<14&&courses.length<18;n++){
    const date=dayPlus(today(),n);
    for(const c of state.classes.filter(c=>isClassOnDate(c,date)).sort((a,b)=>a.startTime.localeCompare(b.startTime))){
      courses.push('<div class="lr-row"><div><strong>'+e(labelDay(date)+'　'+c.startTime)+'</strong><p>'+e(studentLabel(getStudent(c.studentId))+' · '+scheduleSubject(c))+'</p></div>'+
        btn('本次课','showSlot',slotKey(c.studentId,date,c.id),'small','right')+'</div>');
    }
  }
  modal('课表联动',info+'<h4>未来两周'+(courses.length>=18?' · 最近 18 节':'')+'</h4>'+(courses.length?'<div class="lr-list lr-roll">'+courses.slice(0,18).join('')+'</div>':muted('暂无课次。可以在本次课选择日期，自主记录。')));
}
function unlink(){
  if(!personal||!confirm('解除全部课表关联并移除本地排课和课次备注？学生、学情、作业和附件将保留。“下次课”将等待重新排课。原课表不变。'))return;
  const next=structuredClone(state);
  next.classes=[];delete next.updatedAt;
  for(const s of next.students){delete s.sourceId;delete s.inactive}
  followMoves(state,next);
  persist(next);state=next;dismiss();
  if(student())context(ui.sid,today());
  render();showToast('已解除关联，学生与学情保留');
}
async function readScheduleFile(file){
  const ref=editor;
  let raw;
  try{raw=parseJSON(await file.text())}catch{throw Error('无法读取课表，请选择导出的 JSON 文件。')}
  if(ref!==editor)return;
  if(raw?.format==='math-schedule-v1')raw=raw.data;
  else if(raw?.format)throw Error('请用课表导出的 JSON。学情备份请在「备份」中恢复。');
  previewLink(raw);
}
function previewLink(raw,focus=null){
  if(PUBLIC_DEMO)throw Error("公开演示仅使用虚构排课。");
  requireSchedule(personal,'请切换到个人空间再关联。');
  const input=scheduleInput(raw);
  const {next,changes,selected}=prepareLink(input,{},focus);
  const single=!!focus?.sid;
  const known=new Set(state.students.map(s=>s.sourceId));
  const locals=state.students.filter(s=>!s.sourceId);
  const choices=locals.map(s=>[s.id,[studentLabel(s),s.grade,s.school].filter(Boolean).join(' · ')]);
  const bindings=choices.length?input.students.map((s,i)=>known.has(s.id)?'':
    sel([s.name,s.grade,s.school].filter(Boolean).join(' · ')+'（课表）','bind'+i,[['','新建独立档案'],...choices],'')).join(''):'';
  const who=input.students[0];
  const summary=single?[who.name,who.grade,who.school].filter(Boolean).join(' · '):'整份课表 · '+input.students.length+' 位学生';
  const lesson=single&&focus.cid?input.classes.find(c=>c.id===focus.cid):null;
  const open=sid=>{
    if(!sid){render();return}
    go(single&&!lesson?'stats':'lesson',sid,lesson?focus.date:'',lesson?.id);
  };
  // Returning to an already confirmed, unmodified student requires no new write.
  if(single&&known.has(focus.sid)){
    const select=data=>JSON.stringify([data.students.find(s=>s.id===selected),data.classes.filter(c=>c.studentId===selected)]);
    if(select(state)===select(next)){dismiss();open(selected);return}
  }
  const details=lesson?formatDate(focus.date)+'　'+lesson.startTime+' · '+scheduleSubject(lesson):input.classes.length+' 条排课';
  const warnings=[changes.inactive?'停排 '+changes.inactive+' 人，保留历史学情。':'',
    changes.moved?'有 '+changes.moved+' 条课堂记录或作业会跟随调课。':'',
    changes.renames.length?'编号相同，姓名有变化，请核对是否为同一人。\n'+changes.renames.join('、'):''].filter(Boolean);
  const message='<div class="lr-call"><strong>'+e(summary)+'</strong>'+muted(details)+'</div>'+
    muted(single?'只更新这位学生的资料、排课、上课内容及上课情况。其他学生不受影响。':'按课表编号更新 '+(input.students.length-changes.added)+' 人，待关联 '+changes.added+' 人。整表中缺少的学生会标为停排。')+
    (!single&&input.students.length?fold('核对名单与排课',input.students.map(s=>muted([s.name,s.grade,s.school,input.classes.filter(c=>c.studentId===s.id).length+' 条排课'].filter(Boolean).join(' · '))).join('')):'')+
    (warnings.length?'<div class="lr-notice">'+e(warnings.join(' '))+'</div>':'')+
    (bindings?'<h4>与已有档案对应</h4>'+muted('同名也会默认新建。要沿用本地学情，请为相应的学生选择已有档案。姓名、学校和年级将采用课表中的资料。')+'<div class="lr-sync-map">'+bindings+'</div>':'')+
    muted('保留课堂记录、作业、复测、题库和附件。不会导入课包、费用或联系人。');
  modal(single?'从课表进入':'核对课表更新',message,form=>{
    const result=prepareLink(input,form,focus);
    persist(result.next);state=result.next;
    if(!ONLINE)try{localStorage.setItem(modeKey,'mine')}catch{}
    dismiss();open(single?result.selected:student()?.id||result.selected);
    showToast('已更新 '+input.students.length+' 位学生的排课');
  },lesson?'关联并进入本次课':single?'关联并查看学情':'确认更新');
}
function receiveLink(ticket){
  const unavailable=()=>showToast('未收到课次。可在「课表联动」选择课表 JSON。');
  if(!window.opener||!window.MessageChannel||(ONLINE&&!scheduleSite()))return unavailable();
  const channel=new MessageChannel();
  const timeout=setTimeout(()=>{channel.port1.close();unavailable()},10000);
  channel.port1.onmessage=ev=>{
    clearTimeout(timeout);channel.port1.close();
    if(ev.data?.type!=='math-schedule.snapshot.v1'||editor)return unavailable();
    try{previewLink(ev.data.snapshot,ev.data.focus)}
    catch(error){fail(error)}
  };
  // On file: the origin is opaque. Only a fresh ticket and a reply port travel via postMessage.
  try{
    window.opener.postMessage({type:'math-schedule.ready.v1',ticket},location.protocol==='file:'?'*':ONLINE?new URL(scheduleSite()).origin:location.origin,[channel.port2]);
    window.opener=null;
  }catch{clearTimeout(timeout);channel.port1.close();unavailable()}
}

// Within the current student's lesson picker, keep dates around the selected day in reach.
function recentSlots(){
  const sid=ui.sid,list=[];
  for(let n=-7;n<14;n++){
    const date=dayPlus(ui.date,n);
    const occurrences=state.classes.filter(c=>c.studentId===sid&&(isClassOnDate(c,date)||c.leaveDates?.includes(date)||c.skipDates?.includes(date))).sort((a,b)=>a.startTime.localeCompare(b.startTime));
    for(const c of occurrences){
      const label=attendance(c,date);
      if(!isClassOnDate(c,date)){
        list.push('<div class="lr-row"><div><strong>'+e(labelDay(date)+'　'+c.startTime)+'</strong><p>'+e(scheduleSubject(c))+'</p></div>'+chip(label)+'</div>');
        continue;
      }
      const taken=notes(sid).some(x=>x.kind==='课堂'&&forSlot(x,c.id,date));
      const current=date===ui.date&&ui.cid===c.id;
      list.push('<div class="lr-row"><div><strong>'+e(labelDay(date)+'　'+c.startTime+'–'+getEndTime(c.startTime,c.duration))+'</strong>'+
        '<p>'+e(scheduleSubject(c))+' '+chip(label)+(c.rescheduledFrom?chip('调入'):'')+(taken?chip('有学情记录','solo'):'')+'</p></div>'+
        btn(current?'本节课':'打开','showSlot',slotKey(sid,date,c.id),current?'small on':'small','right')+'</div>');
    }
  }
  const heading=shortDate(dayPlus(ui.date,-7))+' 至 '+shortDate(dayPlus(ui.date,13));
  modal(studentLabel(student())+' · 近期课次',line('<strong>'+e(heading)+'</strong>',btn('课表联动','link','','link','date'))+
    (list.length?'<div class="lr-list lr-roll">'+list.join('')+'</div>':nothing('这段时间暂无排课。可以按日期自主记录，或从课表中关联。')));
}
