function demoSheet(){
  const sheet=sample(makeDemoData());
  for(const s of sheet.students)s.sourceId=s.id;
  for(const c of sheet.classes){
    const history=sheet.learning.notes.filter(n=>n.cid===c.id&&n.kind==='课堂');
    if(!history.length)continue;
    c.attendedDates=history.map(n=>n.date);
    c.lessonNotes=Object.fromEntries(history.map(n=>[n.date,n.title]));
  }
  const study=sheet.classes.find(c=>c.id==='demo-study');
  if(study){study.skipDates=[dayPlus(today(),-7)];study.leaveDates=[...study.skipDates]}
  return sheet;
}
function demoGuide(){
  modal('数学学情 · 公开演示',
    '<div class="lr-call"><strong>从同一堂课的两位学生开始</strong>'+muted('小禾能判断一种补法，但容易遗漏。小川认为上下两格必须正对。两人听了相同的课，需要不同的练习。')+'</div>'+
    '<h4>1　比较两份练习</h4>'+muted('在「本次课」点「选练习」，试试「出一道变式」。再切换学生，回到本次课，比较推荐的题目。')+
    '<h4>2　拍板书和收作业</h4>'+muted('可以用空白纸上的示例图片试试拍照或相册多选。不要放入真实学生档案。进入「作业批改」后可以按小题记录和圈注。')+
    '<h4>3　从课表进入</h4>'+muted('在「课表联动」选择一节课，或者模拟把小禾今天的数学课改到明天，观察课堂记录如何变化。')+
    actions(btn('查看示例课表','link','','solid','date'),btn('重置演示','reset')));
}
function demoCanMove(){
  const c=course('demo-math');
  return c?.studentId==='demo-student-a'&&isClassOnDate(c,today())&&!course('demo-rescheduled');
}
function demoMove(){
  if(!PUBLIC_DEMO||!demoCanMove())return;
  const d=today(),tomorrow=dayPlus(d,1),source=course('demo-math');
  const input=teachingSnapshot(state,source.studentId);
  const cls=input.classes.find(c=>c.id===source.id);
  const slot={...cls,id:'demo-rescheduled',type:'once',date:tomorrow,startDate:tomorrow,endDate:tomorrow,
    dayOfWeek:getDowFromDateStr(tomorrow),startTime:'10:00',skipDates:[],rescheduledFrom:{classId:cls.id,date:d}};
  delete slot.attendedDates;delete slot.lessonNotes;delete slot.leaveDates;
  cls.skipDates=[...(cls.skipDates||[]),d];input.classes.push(slot);
  const result=prepareLink(scheduleInput(input),{},{sid:source.studentId,cid:slot.id,date:tomorrow});
  persist(result.next);state=result.next;dismiss();go('lesson',result.selected,tomorrow,slot.id);
  showToast('示例数学课已调至明天 10:00，晚自习保持原时间');
}
function demoBar(){
  return '<div class="demo-info"><span>虚构学生 · 仅在此浏览器保存，请勿录入真实资料。</span>'+
    '<a href="https://github.com/AweekJyz/math-learning" target="_blank" rel="noopener noreferrer">GitHub 源码 ↗</a></div>';
}
function demoRender(){
  const mode=$('#studyMode');
  mode.innerHTML='公开演示'+icon('down');mode.title='演示说明';mode.classList.add('sample');
  $('#toolbar').innerHTML=btn('使用指南','guide','','plain')+btn('课表联动','link','','','date')+btn('重置演示','reset','','solid');
  $('#mainContent').innerHTML=panel();
}
