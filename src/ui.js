const icons={
  add:'M12 5v14M5 12h14', down:'m6 9 6 6 6-6',right:'m9 5 7 7-7 7',left:'m15 5-7 7 7 7',
  x:'M6 6l12 12M6 18 18 6',clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2',
  db:'M4 5c0-4 16-4 16 0s-16 4-16 0v14c0 4 16 4 16 0V5M4 12c0 4 16 4 16 0',
  edit:'M12 20h9M4 16 16 4a2.8 2.8 0 0 1 4 4L8 20l-5 1ZM14 6l4 4',
  check:'m4 12 5 5L20 6',camera:'M4 7h4l2-3h4l2 3h4a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2M16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  lesson:'M12 6C9 4 5 4 2 5v14c4-1 7-1 10 1 3-2 6-2 10-1V5c-3-1-7-1-10 1v14',
  work:'M7 4H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-2M8 2h8v5H8ZM8 14l3 3 5-6',
  stats:'M4 3v17h17M8 15l4-5 3 2 5-7',bank:'M4 5h4v15H4ZM11 3v17M14 6l4-1 4 14-4 1Z',
  print:'M6 9V3h12v6M6 17H3V9h18v8h-3M6 14h12v7H6ZM17 11.5h1',
  user:'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21v-2c0-7 16-7 16 0v2',
  date:'M4 5h16v16H4ZM4 10h16M8 3v4M16 3v4M8 15h3M14 15h2',
  target:'M21 12a9 9 0 1 1-9-9M16 12a4 4 0 1 1-4-4M12 12l8-8M16 8V4l4-2v3l2 1-2 2Z',
  inbox:'M4 4h16l2 10v6H2v-6ZM2 14h6l2 3h4l2-3h6',
  time:'M11 4a8 8 0 1 1-7 5M2 3v6h6M12 8v5l3 2'
};
const icon=k=>'<svg aria-hidden="true" viewBox="0 0 24 24" class="lr-icon"><path d="'+icons[k]+'" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const btn=(name,act,arg='',style='',ico='',extra='')=>'<button type="button" class="lr-btn '+style+'" data-l="'+act+'" data-arg="'+e(arg)+'" '+extra+'>'+(ico?icon(ico):'')+e(name)+'</button>';
const chip=(txt,variant='')=>'<span class="lr-pill '+variant+'">'+e(txt)+'</span>';
const status=k=>chip(evNames[k]||'待核实',Object.hasOwn(evNames,k)?k:'check');
const nothing=(text,extra='')=>'<div class="lr-nothing">'+icon('inbox')+'<p>'+e(text)+'</p>'+extra+'</div>';
const rows=(...x)=>'<div class="lr-grid">'+x.join('')+'</div>';
const actions=(...x)=>'<div class="lr-buttons">'+x.join('')+'</div>';
const line=(...x)=>'<div class="lr-line">'+x.join('')+'</div>';
const card=(name,content,action='',cls='')=>'<section class="lr-card '+cls+'">'+(name?'<div class="lr-heading"><h3>'+name+'</h3>'+action+'</div>':'')+content+'</section>';
const listSkills=()=>[...new Set([...skills,...book().questions.map(q=>q.skill),...events(ui.sid).map(s=>s.skill)])].filter(Boolean);
const option=(v,l,sel)=>'<option value="'+e(v)+'"'+(String(sel)===String(v)?' selected':'')+'>'+e(l)+'</option>';
const opts=(values,v)=>values.map(a=>Array.isArray(a)?option(...a,v):option(a,a,v)).join('');
const field=(label,html,cls='')=>'<label class="lr-field '+cls+'"><span>'+e(label)+'</span>'+html+'</label>';
const inp=(label,k,value='',ph='',type='text',attrs='')=>field(label,'<input name="'+k+'" type="'+type+'" value="'+e(value)+'" placeholder="'+e(ph)+'" maxlength="500" '+attrs+'>');
const area=(label,k,value='',ph='',n=2,attrs='')=>field(label,'<textarea name="'+k+'" rows="'+n+'" placeholder="'+e(ph)+'" maxlength="6000" '+attrs+'>'+e(value)+'</textarea>');
const sel=(label,k,values,v='',attrs='')=>field(label,'<select name="'+k+'" '+attrs+'>'+opts(values,v)+'</select>');
const tick=(txt,k,on=false)=>'<label class="lr-tick"><input type="checkbox" name="'+k+'" '+(on?'checked':'')+'>'+e(txt)+'</label>';
const skillInput=(val='',key='skill')=>inp('要观察的知识点或步骤',key,val,'选择或直接输入','text','list="lrSkills"');
const fold=(title,content,show=false)=>'<details class="lr-fold" '+(show?'open':'')+'><summary>'+e(title)+'</summary><div class="lr-stack">'+content+'</div></details>';
const studentSelect=(k,sid,all=false)=>sel('学生',k,[...(all?[['','全部学生']]:[]),...state.students.map(s=>[s.id,s.name+' · '+(s.grade||'未填年级')])],sid);
const muted=txt=>'<p class="lr-muted">'+e(txt)+'</p>';
const $=s=>document.querySelector(s);
const formEl=()=>$('#lrDialog form');
const val=k=>clean(formEl()?.elements.namedItem(k)?.value);
function vals(f=formEl()){
  return Object.fromEntries([...new FormData(f)].map(([k,v])=>[k,typeof v==='string'?v.trim():v]));
}
let editor=null;
function fail(err){
  const msg=err?.message||String(err);
  if(editor){
    const p=$('#lrError');p.hidden=false;p.textContent=msg;
    p.scrollIntoView({block:'nearest'});
  }else window.alert(msg);
}
function dismiss(force=true){
  if(!editor)return true;
  if(!force && (editor.busy||editor.loading||editor.dirty&&!confirm('放弃还没保存的修改？')))return false;
  for(const url of editor.urls)URL.revokeObjectURL(url);
  editor.el.close();editor.el.remove();editor=null;document.body.classList.remove('lr-locked');
  return true;
}
function modal(title,body,save,submit='保存',files=[],extra=''){
  dismiss();
  const el=document.createElement('dialog');
  el.id='lrDialog';el.className='lr';el.setAttribute('aria-labelledby','lrTitle');
  el.innerHTML='<form><header><h2 id="lrTitle">'+e(title)+'</h2>'+btn('','cancel','','plain','x','aria-label="关闭"')+'</header><div class="lr-body lr-stack">'+body+
    '<datalist id="lrSkills">'+listSkills().map(s=>option(s,s,'')).join('')+'</datalist></div>'+
    '<div id="lrError" role="alert" hidden></div><footer>'+extra+btn(save?'取消':'关闭','cancel')+
    (save?'<button type="submit" class="lr-btn solid">'+icon('check')+e(submit)+'</button>':'')+'</footer></form>';
  document.body.append(el);document.body.classList.add('lr-locked');
  const ref=editor={el,save,dirty:false,busy:false,loading:0,urls:[],files:structuredClone(files||[]),pending:new Map()};
  el.oncancel=evt=>{evt.preventDefault();dismiss(false)};
  el.querySelector('form').onsubmit=async ev=>{
    ev.preventDefault();if(!save||ref.busy)return;
    if(ref.loading)return fail(Error('正在读取附件，请稍候再保存。'));
    ref.busy=true;
    const f=ev.currentTarget;
    const data=vals(f);const button=f.querySelector('button[type=submit]');button.disabled=true;
    const add=ref.files.filter(x=>ref.pending.has(x.id)).map(x=>[x.id,ref.pending.get(x.id)]);
    try{
      await fileBatch(add);
      try {await save(data,ref);}catch(err){await fileBatch([],add.map(x=>x[0]));throw err;}
      if(editor===ref){dismiss();render();}
    }catch(err){fail(err)}finally{ref.busy=false;button.disabled=false;}
  };
  el.showModal();
  if(el.querySelector('#lrFiles')&&!el.querySelector('[name="verified"]'))drawFiles();
  return ref;
}
function go(page,sid,day,cid){
  if(sid)context(sid,day,cid);
  ui.page=page;render();window.scrollTo(0,0);
}
function panel(){
  if(!student() && state.students.length)context(state.students[0].id);
  const s=student();
  const nav=[['lesson','本次课'],['work','作业批改'],['stats','学生学情'],['bank','题库与组卷']];
  const dueCount=agenda().length;
  const num=s?tasks(s.id).filter(t=>t.stage==='received').length:0;
  const pop=btn('学生名单','roster','','small','user','aria-label="学生名单"');
  if(!s)return welcome();
  const header='<div class="lr-head"><div class="lr-who"><span class="lr-avatar">'+e(Array.from(s.name).slice(-1).join('')||'生')+'</span><div>'+
    '<label class="lr-person"><select aria-label="切换学生" id="lrPerson">'+opts(state.students.map(v=>[v.id,studentLabel(v)]),s.id)+'</select>'+icon('down')+'</label>'+
    '<div class="lr-detail">'+e([s.school,s.grade,s.inactive?'已停排':''].filter(Boolean).join(' · ')||'学生档案')+'</div></div></div>'+
    '<div class="lr-head-actions">'+pop+btn('待办'+(dueCount?' '+dueCount:''),'agenda','','small','inbox')+btn('随手记','jot','','solid','edit')+'</div></div>';
  const tabs='<nav class="lr-tabs">'+nav.map(([k,l])=>'<button type="button" data-l="page" data-arg="'+k+'" aria-pressed="'+(ui.page===k)+'">'+icon(k)+e(l)+(k==='work'&&num?'<b>'+num+'</b>':'')+'</button>').join('')+'</nav>';
  return '<div class="lr" id="lrRoot">'+header+captureBar()+tabs+({lesson:lessonPage,work:workPage,stats:statsPage,bank:bankPage}[ui.page])()+'</div>';
}
function noteItem(n){
  return '<article class="lr-row"><div>'+line(chip(n.kind),n.result?status(n.result):'','<small>'+e(labelDay(n.date))+' '+e(n.time)+'</small>')+'<h4>'+e(n.title||n.skill||'课堂观察')+'</h4><p class="lr-text">'+e(n.observation||n.independent||n.content||n.goal||'已记录')+'</p>'+
    (n.files?.length?muted('附件 '+n.files.length+' 份'):'')+'</div>'+actions(btn('查看','note',n.id,'small'),btn('反馈','feedback',n.id,'plain small'))+'</article>';
}
function coursePicker(){
  const choices=onDay(ui.sid,ui.date);
  return '<div class="lr-picker">'+btn('','prev','','plain','left','aria-label="上一天"')+
    '<input aria-label="课次日期" type="date" id="lrDate" value="'+e(ui.date)+'">'+btn('','next','','plain','right','aria-label="下一天"')+
    btn('今天','today','','small')+'<select aria-label="选课次" id="lrSlot">'+opts([...choices.map(c=>[c.id,c.startTime+'–'+getEndTime(c.startTime,c.duration)+'  '+scheduleSubject(c)]),['',choices.length?'课外记录':'自主记录']],ui.cid)+'</select>'+btn('近期课次','slots','','small lr-link-info','date')+'</div>';
}
const retestButton=x=>btn('记复测','retest',x.entry.id,'small');
function reviewItem(x){
  return '<article class="lr-row"><div>'+line(status(x.result),'<strong>'+e(x.skill)+'</strong>')+muted(x.plan)+(x.due?muted('计划 '+labelDay(x.due)):'')+'</div>'+retestButton(x)+'</article>';
}
function lessonPage(){
  const s=student(),n=currentNote(),cls=scheduled(s.id,ui.date,ui.cid);
  const sorted=notes(s.id), past=sorted.filter(x=>x.date<ui.date || (cls&&x.date===ui.date&&x.time<cls.startTime));
  const pendingItems=pending(s.id);
  const focus=pendingItems.find(x=>!x.due||x.due<=ui.date);
  const last=past.find(x=>x.kind==='课堂')||past[0];
  const active=focus||pendingItems[0];
  const todo=tasks(s.id).filter(t=>t.stage!=='done');
  const subject=cls?scheduleSubject(cls):'自主记录';
  const school=scope(s),p=profile(s.id);
  const exam=studentExams(s.id).find(x=>x.start>=today() && (!x.subject||/数学|全科/.test(x.subject)));
  const remain=exam?countLessons(state.classes.filter(c=>c.studentId===s.id && c.subject.includes('数学')&&isTutoringClass(c)),today(),dayPlus(exam.start,-1)):0;
  const agenda=active?.plan||n?.goal||p.goal||'先记下这节课希望学生独立完成的一步。';
  const previous=events(s.id).find(x=>x.fact&&x.date<=ui.date&&(x.checks.length||x.date<ui.date||!cls||x.time<cls.startTime));
  const detail=active?.fact?active:previous;
  const prev=detail?.fact||last?.observation||'记录一次课堂表现后，这里会显示上次的观察。';
  const lead='<section class="lr-lead"><div><div class="lr-eyebrow">'+icon('target')+(focus?'开课先做 3 分钟':active?'下次复测':'本节教学目标')+'</div>'+
    '<h2>'+e(active?.skill||n?.title||subject)+'</h2><p>'+e(agenda)+'</p>'+
    actions(active?btn('记录复测','retest',active.entry.id,'light','check'):btn('记本节课','lesson','','light','edit'),btn('选练习','recommend',active?.entry.id||'','wash','bank'))+
    '</div>'+cubeArt()+'</section>';
  const log=card('课堂记录',
    scheduleTools(s,cls,n)+
    (cls&&courseNote(cls,ui.date)?'<div class="lr-call"><strong>课表上课内容</strong><p class="lr-text">'+e(courseNote(cls,ui.date))+'</p></div>':'')+
    (n?noteItem(n):'<div class="lr-start"><h4>他自己做到了哪一步？</h4>'+muted('补一句观察，或先留下板书照片。当天其他课次单独记录。')+actions(btn('记本节课','lesson','','solid','edit'),btn('添加板书','board','','','camera'))+'</div>')+
    sorted.filter(x=>x!==n&&forSlot(x,ui.cid,ui.date)).map(noteItem).join('')+
    (n?actions(btn('加板书','board','','','camera'),btn('配练习','recommend',n.id),btn('布置作业','assign')):''),
    '<span class="lr-detail">'+e([subject,attendance(cls,ui.date)].filter(Boolean).join(' · '))+'</span>');
  const hist=card('上次表现',line(detail?status(detail.result):'', '<small>'+e(detail?(detail.checks.length?'复测 · ':'')+shortDate(detail.date):last?shortDate(last.date):'')+'</small>')+
    '<p class="lr-text">'+e(prev)+'</p>'+(detail?btn('查看原记录',detail.type==='note'?'note':'task',detail.parent.id,'link'):last?btn('看课堂记录','note',last.id,'link'):''),
    btn('学情档案','page','stats','link'));
  const work=card('作业跟进',todo.length?todo.slice(0,3).map(t=>taskItem(t,true)).join(''):muted('目前没有待跟进的作业。'),btn('布置作业','assign','','link','add'));
  const more=card('学校与考试','<div class="lr-mini"><h4>'+e(school.text||'暂未记录学校进度')+'</h4>'+muted(school.text?[school.source,shortDate(school.date),'同校同年级共用'].filter(Boolean).join(' · '):'可以根据学生口述随时补充。')+'</div>'+
    (exam?'<div class="lr-mini"><h4>'+e(exam.type)+(exam.tentative?'（待确认）':'')+' · '+e(shortDate(exam.start))+'</h4>'+muted('从今天到考前还有 '+remain+' 节数学辅导课')+'</div>':'')+
    (p.range?muted('范围 · '+p.range):'')+actions(btn('记学校进度','school','','small'),btn('个人目标','profile','','small')));
  return coursePicker()+'<div class="lr-columns"><div class="lr-stack">'+lead+log+
    (pendingItems.length>1?card('其他复测安排',pendingItems.filter(x=>x!==active).slice(0,3).map(reviewItem).join('')):'')+
    '</div><aside class="lr-stack">'+hist+work+more+'</aside></div>';
}
function cubeArt(){
  return '<svg class="lr-art" viewBox="0 0 204 164" aria-hidden="true"><defs><pattern id="lrGrid" width="14" height="14" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" fill="#c1e8d7" r="1" opacity=".4"/></pattern></defs><path fill="url(#lrGrid)" d="M0 0h204v164H0z"/><g stroke="#c0ebda" stroke-width="1.5" stroke-linejoin="round"><path d="m14 81 44-24 44 24-44 24z" fill="#539c88"/><path d="m58 105 44-24 44 24-44 24z" fill="#b7efd8"/><path d="m102 81 44-24 44 24-44 24z" fill="#418e7e"/><path d="m102 81-44-24V10l44 24Z" fill="#f6cf87" stroke="#f6cf87"/><path d="M102 81V34l44-24v47z" fill="#85ccaf"/><path d="M102 129v27l44-24v-27" fill="none" stroke-dasharray="4 4"/></g></svg>';
}
