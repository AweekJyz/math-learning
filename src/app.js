let toastTimer;
function showToast(message){
  const el=$('#toast');clearTimeout(toastTimer);
  el.textContent=message;el.hidden=false;
  toastTimer=setTimeout(()=>{el.hidden=true},3300);
}
function manage(){
  if(ONLINE)return cloudManage();
  if(PUBLIC_DEMO)return demoGuide();
  const b=book();
  modal('空间与备份','<div class="lr-call"><strong>'+(personal?'我的学情':'虚构样例')+'</strong>'+
    muted(state.students.length+' 位学生 · '+b.notes.length+' 条记录 · '+b.tasks.length+' 份作业 · '+new Set(allAssets(state).map(f=>f.id)).size+' 份附件')+'</div>'+
    actions(btn(personal?'切换到虚构样例':'切换到个人空间','switch','','solid','user'),btn('使用指南','guide'))+
    '<h4>学情备份</h4>'+muted('在同一浏览器和文件中使用。清理缓存、移动文件或换设备前，请导出含题库、原图和批注的完整备份，妥善保管。')+
    actions(btn('导出完整备份','export'),btn('恢复学情备份','import'),'<input hidden type="file" id="lrImport" accept=".json,application/json">')+
    muted('恢复会替换当前空间，兼容旧 2.8 完整备份。只更新排课请用「课表联动」。')+
    '<hr>'+actions(btn('课表联动','link','','link','date'),btn(personal?'清空个人空间':'重置虚构样例','reset','','link danger')));
}
function studentLabel(s){
  const group=state.students.filter(x=>x.name===s.name);
  return group.length>1?s.name+' · '+(group.findIndex(x=>x.id===s.id)+1):s.name;
}
function roster(){
  modal('学生名单',actions(btn('添加学生','student','','solid','add'),btn('课表联动','link','','','date'))+
    '<div class="lr-list">'+state.students.map(s=>'<div class="lr-row"><div>'+
      btn(studentLabel(s),'selectStudent',s.id,'link lr-roster','user')+
      muted([s.grade,s.school,s.inactive?'课表已停排':s.sourceId?'来自课表':'自主建档'].filter(Boolean).join(' · '))+'</div>'+
      btn('管理','editStudent',s.id,'small')+'</div>').join('')+'</div>');
}
function editStudent(id){
  const old=getStudent(id);
  modal(old?'学生资料':'添加学生',inp('姓名或代号','name',old?.name,'例如，小禾','text','required autofocus')+
    rows(sel('年级','grade',[['','暂不填写'],...new Set([...GRADE_ORDER,...(old?.grade?[old.grade]:[])])],old?.grade),inp('学校','school',old?.school,'选填'))+
    muted(old?.sourceId?'这里只修改学情档案。下次关联时，课表中的学生资料会覆盖这三项。':'可以先用代号独立记录。日后关联课表时，可选择沿用这份档案。'),v=>{
      if(!v.name)throw Error('请填写姓名或代号。');
      const s={...old,id:old?.id||uid(),name:v.name,grade:v.grade,school:v.school};
      const next=structuredClone(state);upsert(next.students,s);
      persist(next);state=next;
      if(ui.sid!==s.id){context(s.id);ui.page='lesson'}
      showToast(old?'已更新学生资料':'已建立学情档案');
    },old?'保存资料':'开始记录',[],old?btn(ONLINE?'删除档案':'删除本地档案','removeStudent',old.id,'link danger'):'');
}
function removeStudent(id){
  if(!confirm('从数学学情删除「'+nameOf(id)+'」的档案、历史记录、作业和附件？不影响课表、共享题库和其他学生。此操作不可撤销。'))return;
  const next=structuredClone(state);
  next.students=next.students.filter(s=>s.id!==id);
  next.classes=next.classes.filter(c=>c.studentId!==id);
  erase(next,id);persist(next);cleanup(allAssets(state),allAssets(next));state=next;
  if(id===ui.sid){ui.sid='';ui.page='lesson'}
  dismiss();render();showToast(ONLINE?'已删除档案':'已删除本地档案');
}
function welcome(){
  if(ONLINE)return '<div class="lr lr-entry lr-stack" id="lrRoot"><section class="lr-lead"><div><div class="lr-eyebrow">'+icon('lesson')+'我的学情</div>'+
    '<h2>先选择一位学生</h2><p>读取账号中已同步的课表，确认学生名单。也可以直接建档，再拍板书或收作业。</p>'+
    actions(btn('读取我的课表','scheduleCloud','','light','date'),btn('添加学生','student','','wash','add'))+'</div>'+cubeArt()+'</section>'+
    card('已有学情？',muted('用这个账号在其他设备打开，即可继续编辑。原先离线使用的学情，可从完整备份恢复。')+actions(btn('账号与备份','manage')))+'</div>';
  return '<div class="lr lr-entry lr-stack" id="lrRoot"><section class="lr-lead"><div><div class="lr-eyebrow">'+icon('lesson')+'我的学情</div>'+
    '<h2>从一位学生开始</h2><p>先记下学生独立做到哪一步，下次上课就能接着复测。也可以直接用课表里的学生和课次。</p>'+
    actions(btn('添加学生','student','','light','add'),btn('关联课表','link','','wash','date'))+'</div>'+cubeArt()+'</section>'+
    card('已有记录？',muted('可以恢复数学学情备份，也可以用小禾和小川的虚构样例试一次。两个空间独立保存。')+
      actions(btn('恢复备份','manage'),btn('体验样例','switch','','link')))+'</div>';
}
function render(){
  if(ONLINE)return cloudRender();
  if(PUBLIC_DEMO)return demoRender();
  const mode=$('#studyMode');
  mode.innerHTML=(personal?'个人空间':'虚构样例')+icon('down');
  mode.classList.toggle('sample',!personal);
  $('#toolbar').innerHTML=btn('使用指南','guide','','plain')+btn('备份','manage','','plain','db')+
    btn('课表联动','link','',personal&&state.updatedAt?'linked':'','date')+
    (personal?'':btn('开始使用','switch','','solid'));
  $('#mainContent').innerHTML=panel();
}
function start(){
  if(ONLINE)return startCloud();
  const ticket=/^#schedule=([a-f0-9]{32})$/.exec(location.hash)?.[1];
  if(ticket)try{history.replaceState(null,'',location.href.split('#')[0])}catch{}
  loadSpace(!PUBLIC_DEMO&&(!!ticket||readLocal(modeKey)==='mine'));
  if(PUBLIC_DEMO)$('.mast').insertAdjacentHTML('afterend',demoBar());
  document.addEventListener('click',click);
  document.addEventListener('change',change);
  document.addEventListener('input',typing);
  window.addEventListener('storage',ev=>{if((ev.key===key||ev.key===null)&&readLocal(key)!==disk)$('#storageWarning').hidden=false});
  controls();render();
  if(!PUBLIC_DEMO&&ticket)receiveLink(ticket);
}
start();
