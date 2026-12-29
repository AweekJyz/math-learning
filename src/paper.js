function getDraft(){
  return book().drafts.find(x=>x.sid===ui.sid)||{sid:ui.sid,title:'数学课后练习',type:'日常作业',max:profile(ui.sid).minutes||15,items:[]};
}
function saveDraft(d,message){
  bookEdit(b=>{b.drafts=b.drafts.filter(x=>x.sid!==d.sid);b.drafts.push(d)},message);
}
function updateDraft(fn,msg){
  const d=structuredClone(getDraft());fn(d);saveDraft(d,msg);render();
}
function recommend(id){
  const ev=eventById(id),n=currentNote();
  const skill=ev?.skill||n?.skill||pending(ui.sid)[0]?.skill||'';
  const topic=bank().some(q=>q.skill===skill)?skill:infer(skill)||infer(ev?.fact+' '+ev?.plan)||skill;
  ui.filters={skill:topic};
  ui.picker=id||'';
  ui.page='bank';render();window.scrollTo(0,0);
}
function paperTitle(d){
  return d.title||d.type;
}
function qDisplay(q,sid){
  const seen=seenBy(sid).has(q.id);
  const source=origin(q);
  const reason=[q.grade, q.focus,q.minutes+' 分钟',q.points+' 分',seen?'已布置':'未布置'].filter(Boolean).join(' · ');
  return '<article class="lr-problem">'+line(chip(q.skill,'solo'),chip(source),!q.verified?chip('待核验','help'):'')+
    '<h4>'+e(q.stem)+'</h4>'+diagram(q.diagram)+muted(reason)+
    '<div class="lr-line">'+fold('答案与提示',muted(q.answer||'待补充')+muted(q.hint||''))+
    actions(q.source!=='原创'||book().questions.some(v=>v.id===q.id)?btn('编辑','editQuestion',q.id,'link'):'',
      q.verified?btn('选入','pick',q.id,'small','add'):'')+'</div></article>';
}
function bankPage(){
  const d=getDraft(),s=student(),f=ui.filters,b=book(),p=profile(s.id),ev=eventById(ui.picker);
  const range=p.range||scope(s).text,goal=ev?.plan||ev?.fact||'';
  const choices=candidates(ui.sid,{...f,focus:practiceFocus(goal)},d.items);
  const bankHeader='<div class="lr-heading"><div><h3>可选题目 <small>'+choices.length+' 道</small></h3></div>'+actions(Object.hasOwn(families,f.skill)&&(!f.source||f.source==='原创')?btn('出一道变式','variant','','small','edit'):'',btn('录入题目','question','','small','add'))+'</div>';
  const filters='<form id="lrFilters" class="lr-stack">'+
    rows(sel('知识点','skill',[['','不限'],...listSkills()],f.skill),sel('来源','source',[['','全部来源'],['真题','只看真题'],'校本作业','原创','改编'],f.source))+
    '<div class="lr-search"><input name="search" aria-label="题库关键词" value="'+e(f.search)+'" placeholder="题干、关键步骤或方法"><button class="lr-btn">筛选</button>'+btn('重置','unfilter','','link')+'</div>'+
    fold('学校、年级、考试与已做题',rows(inp('学校或命题单位','school',f.school),sel('年级','grade',[['','不限'],...GRADE_ORDER],f.grade))+
      rows(sel('考试类型','exam',[['','不限'],...new Set(b.questions.map(q=>q.exam).filter(Boolean))],f.exam),inp('年份或年月','year',f.year,'如 2026-11'))+
      sel('核验状态','status',[['','已核验'],['pending','待核验'],['all','全部']],f.status)+
      tick('显示该生做过的题','showSeen',f.showSeen)+tick('包含更高年级','broader',f.broader)+
      actions('<button class="lr-btn">应用筛选</button>'),!!(f.exam||f.school||f.grade||f.year||f.status||f.showSeen||f.broader))+'</form>';
  const match=ev?'<div class="lr-call"><strong>针对「'+e(ev.skill)+'」</strong><p>'+e(goal||suggestion(ev.skill,ev.result))+'</p></div>':'';
  const picker=card('',bankHeader+match+filters+
    muted('内置 '+originals.length+' 道原创题，已录入 '+b.questions.length+' 道。选中内置知识点可出原创变式。默认排除高年级、已布置、待核验及个人禁用词命中的题。')+
    (choices.length?choices.map(q=>qDisplay(q,s.id)).join(''):nothing(f.source==='真题'?'当前没有符合条件的真题，不用原创题补位。':'没有匹配的题目。可以修改筛选或录入一道新题。',btn('录入题目','question'))));
  const minutes=total(d.items),score=d.items.reduce((a,x)=>a+Number(x.points||0),0);
  const editor='<form id="lrDraft" class="lr-stack">'+inp('题单名称','title',paperTitle(d),'','text','required')+
    rows(sel('用途','type',['日常作业','专题小册','限时卷','开课复测'],d.type),inp('限时（分钟）','max',d.max,'','number','min="1" max="240" required'))+
    actions('<button class="lr-btn solid">按条件选题</button>',btn('保存设置','saveDraft','','small'))+'</form>';
  const items=d.items.map((q,i)=>'<article class="lr-chosen"><strong>'+(i+1)+' · '+e(q.focus||q.skill)+'</strong>'+muted(q.stem)+
    line(chip(q.minutes+' 分钟'),actions(i?btn('上移','up',i,'link'):'',btn('换题','swap',i,'link'),btn('移除','drop',i,'link danger')))+'</article>').join('');
  const basket=card('当前题单',editor+line('<strong>'+d.items.length+' 题 · '+score+' 分</strong>',chip(minutes+' / '+d.max+' 分钟',minutes>d.max?'stuck':'solo'))+
    (items?items+actions(btn('预览打印','print','','','print'),btn('布置给学生','usePaper','','solid'),btn('清空','clearPaper','','link')):muted('选题后将显示在这里，题单按学生分别保留。')),null,'lr-basket');
  const info=card('选题依据',muted('近期范围 · '+(range||'待填写'))+muted('暂不用 · '+(p.limit||'未设置'))+muted('范围和难度请人工核对。自动选题按当前筛选、关键步骤、来源和用时排序。')+btn('调整个人目标','profile','','link'));
  return '<div class="lr-columns lr-bank"><div>'+picker+'</div><aside class="lr-stack">'+basket+info+'</aside></div>';
}
function filterBank(){
  const f=$('#lrFilters');ui.filters=vals(f);render();
}
function basketFromForm(){
  const f=$('#lrDraft');if(!f.reportValidity())return;
  const v=vals(f);
  if(!v.title)throw Error('请给题单填写名称。');
  return {...getDraft(),...v,max:+v.max};
}
function autoPick(){
  const d=basketFromForm();if(!d)return;
  ui.filters=vals($('#lrFilters'));
  const ev=eventById(ui.picker),f=ui.filters;
  if(f.status==='pending')throw Error('待核验的题目不能用于自动组卷。');
  const items=pick(ui.sid,{...f,status:'',examGoal:f.exam},d.max,ev?.plan||ev?.fact||'');
  if(!items.length){render();throw Error('没有符合范围和时长的已核验题，原题单已保留。');}
  if(d.items.length&&!confirm('按当前筛选重新选题，将替换这个学生的题单草稿。继续吗？'))return;
  saveDraft({...d,items},'已按范围选入 '+items.length+' 题');render();
}
function editQuestion(id){
  const q=book().questions.find(x=>x.id===id)||{id:uid(),grade:student().grade,minutes:5,points:5,source:'真题'};
  const content=rows(sel('题目来源','source',['真题','校本作业','改编','原创'],q.source),sel('适用年级','grade',GRADE_ORDER,q.grade))+
    rows(inp('学校或命题单位','school',q.school),inp('考试年月','year',q.year,'','month'))+
    rows(inp('考试类型','exam',q.exam,'如，期末考、联考、中考'),inp('原卷、页码与题号','ref',q.ref,'如，卷 A 第 2 页第 6 题'))+
    inp('改编说明','changed',q.changed,'改编题必填')+area('完整题干','stem',q.stem,'含小问所需的公共条件，确保不依赖缺失图片',4,'required')+
    rows(skillInput(q.skill),inp('关键步骤','focus',q.focus))+
    rows(inp('用时（分钟）','minutes',q.minutes,'','number','required min="1" max="240"'),inp('分值','points',q.points,'','number','required min="0" max="150" step="0.5"'))+
    inp('所需方法','method',q.method)+area('答案与关键步骤','answer',q.answer)+area('一句提示','hint',q.hint)+
    fold('附题图 · 将完整印在学生卷上',muted('只选已裁好的题图，不要含作答、身份信息或答案。')+attachmentForm('题图'),!!q.files?.length)+
    tick('已核验题目、图文、答案和出处，可用于打印','verified',q.verified)+muted('共享题目中不要填写学生身份或作答。暂无来源时先保留为待核验。');
  const form=modal(id?'编辑题目':'录入题目',content,(v,ref)=>{
    if(!v.stem||!v.skill)throw Error('请填写完整题干和知识点。');
    if(v.verified&&!v.answer)throw Error('用于组卷前请补充答案。');
    if(v.verified&&v.source==='真题'&&!(v.school&&v.year&&v.exam&&v.ref))throw Error('真题核验前请补齐学校、年月、考试和原卷题号。');
    if(v.source==='改编'&&!v.changed)throw Error('请注明改编了什么。');
    const row={id:q.id,...v,files:ref.files,verified:!!v.verified,minutes:+v.minutes,points:+v.points};
    if(book().questions.some(x=>x.id!==q.id&&(x.stem===v.stem||v.ref&&v.school&&x.school===v.school&&x.year===v.year&&x.exam===v.exam&&x.ref===v.ref)))throw Error('已录入相同题干或相同来源题号，请核对原题。');
    bookEdit(b=>{
      upsert(b.questions,row);
      for(const d of b.drafts)d.items=d.items.flatMap(it=>it.id===row.id?(row.verified?[row]:[]):[it]);
    },'题目已保存');
    ui.filters={status:v.verified?'':'pending',broader:true,showSeen:true};
  },'保存题目',q.files,id?btn('删除','removeQ',id,'danger link'):'');
  form.question=true;drawFiles();
  $('#lrCamera').accept=$('#lrAttach').accept='image/jpeg,image/png,image/webp';
  $('#lrAttach').closest('.lr-files').querySelector('.lr-muted').textContent='请上传一张或多张 JPG、PNG 或 WebP 格式题图。';
}
function printHTML(d,teacher=false){
  const minutes=d.minutes||d.max||total(d.items);
  return '<section class="lr-paper"><div class="lr-stripe">'+e(d.type||'课后练习')+'　/　'+(teacher?'教师解析':'学生用卷')+'</div><h1>'+e(paperTitle(d))+'</h1>'+
    '<div class="lr-line"><span>'+(teacher?'参考答案与提示':'姓名 ______________　日期 ____________')+'</span><span>'+d.items.length+' 题　'+e(minutes)+' 分钟　'+d.items.reduce((n,q)=>n+Number(q.points||0),0)+' 分</span></div>'+
    d.items.map((q,i)=>'<article><div class="lr-text"><strong>'+(i+1)+'. （'+e(q.points)+' 分）</strong>'+e(q.stem)+'</div>'+diagram(q.diagram)+figureMarkup(q)+
      (teacher?'<div class="lr-sol"><p><b>解答　</b>'+e(q.answer)+'</p><p><b>观察　</b>'+e(q.focus||q.skill)+'</p>'+(q.error?'<p><b>易错点　</b>'+e(q.error)+'</p>':'')+(q.hint?'<p><b>提示　</b>'+e(q.hint)+'</p>':'')+'<p>'+e(origin(q))+'</p></div>':'<div class="lr-space" style="height:'+Math.max(24,Math.min(92,weight(q)*7))+'mm"></div>')+'</article>').join('')+'</section>';
}
function printPreview(d,teacher=false){
  if(!d.items.length||d.items.some(q=>!q.verified||!q.answer))throw Error('请先核对题单和答案。');
  const html=printHTML(d,teacher);
  const ref=modal(teacher?'教师解析预览':'学生用卷预览',actions(btn('学生用卷','pupil','',teacher?'':'on'),btn('教师解析','teacher','',teacher?'on':''))+html,null,'',[],btn('打印或另存 PDF','doPrint','','solid','print'));
  ref.paper=d;ref.print=html;
  const figures=ref.el.querySelectorAll('img[data-figure]');
  if(figures.length){
    const printBtn=ref.el.querySelector('[data-l="doPrint"]');printBtn.disabled=true;
    loadFigures(ref).then(()=>{
      if(editor===ref){ref.print=ref.el.querySelector('.lr-paper').outerHTML;printBtn.disabled=false}
    }).catch(err=>{if(editor===ref)fail(err)});
  }
}
function doPrint(){
  const content=editor.print;
  const wrap=document.createElement('div');wrap.className='lr';wrap.id='lrPrint';wrap.innerHTML=content;
  document.body.append(wrap);document.body.classList.add('lr-printing');
  const finish=()=>{wrap.remove();document.body.classList.remove('lr-printing');};
  window.addEventListener('afterprint',finish,{once:true});
  window.print();
}
