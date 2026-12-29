function resultField(value='check',name='result'){
  return sel('这次表现',name,Object.entries(evNames),value);
}
function planFields(value){
  return area('下次验证什么','plan',value.plan,'留空则不安排复测',2)+
    actions(btn('给我一个追问','suggest','','small'),'<span class="lr-detail">按知识点建议，可自行修改</span>')+
    rows(sel('复测时机','when',[['next','下节课，跟随调课'],['fixed','指定日期'],['later','暂不定时间']],value.when||'next'),
      inp('指定日期','due',value.due,'','date',value.when==='fixed'?'required':'disabled'));
}
function getPlan(v){
  return {plan:v.plan||'',when:v.when||'next',due:v.when==='fixed'?v.due:''};
}
function editNote(id,quick=false,board=false){
  const old=book().notes.find(x=>x.id===id);
  const d=quick?today():ui.date, cid=quick?'':ui.cid;
  const cls=course(cid);
  const n=old||{id:uid(),sid:ui.sid,date:d,cid,time:cls?.startTime||'',kind:quick?'随手记':'课堂',checks:[]};
  const s=getStudent(n.sid);
  const peers=n.kind==='课堂'&&n.cid?state.classes.filter(c=>c.studentId!==n.sid && c.startTime===n.time&&c.subject===course(n.cid)?.subject&&isTutoringClass(c)===isTutoringClass(course(n.cid))&&isClassOnDate(c,n.date)):[];
  const header=line(chip(s.name,'solo'),'<strong>'+e(shortDate(n.date))+' '+e(n.time)+'</strong>',chip(n.kind));
  const common=peers.length?fold('同堂内容共用',muted('只复制主题、板书文字、方法和无姓名的板书原图。不会复制圈注、个人表现、作业或备注。已有同堂记录会跳过。')+
    peers.map((c,i)=>tick(nameOf(c.studentId),'peer'+i)).join('')):'';
  const before=fold('课前目标与课中过程',area('本节目标','goal',n.goal,'课前可以只写一个目标')+
    area('已经能独立做的部分','independent',n.independent)+area('我给的提示','prompt',n.prompt)+area('提示之后','after',n.after)+
    area('仅自己可见的备注','privateNote',n.privateNote,'不会带入家长反馈'),!!(n.goal||n.independent||n.prompt||n.after||n.privateNote));
  const isClass=n.kind==='课堂';
  const content=header+(isClass?'':rows(sel('信息来源','kind',kinds.slice(1),n.kind),inp('记录日期','date',n.date,'','date','required')))+
    area('一句课堂观察','observation',n.observation,'他自己做到了哪一步？我提示了什么？后来呢？',3,board?'':'autofocus')+
    rows(inp('本次内容','title',n.title,'如，展开图的所有补法'),resultField(n.result))+
    skillInput(n.skill)+
    fold('板书与资料'+(n.files?.length?' · '+n.files.length+' 份':''),attachmentForm('原始资料')+boardFields(n),board||quick||!!n.files?.length)+
    before+fold('下次复测',planFields(n),!!n.plan)+common+
    (old&&n.checks?.length?muted('此记录已有 '+n.checks.length+' 次复测，下一次安排以最新一次复测为准。'):'');
  const ref=modal(quick?'随手记':isClass?'本节教学档案':'修改记录',content,async (v,ref)=>{
    if(![v.observation,v.title,v.skill,v.goal,v.content,v.independent,v.plan,v.privateNote,v.prompt,v.after,v.method].some(Boolean)&&!ref.files.length)throw Error('写一句话或留一份资料即可保存。');
    const date=v.date||n.date;
    const kind=v.kind||n.kind;
    const row={...n,...v,...getPlan(v),title:v.title||v.skill||infer(v.observation)||kind,kind,date,files:ref.files,stamp:Date.now()};
    if(!row.skill)row.skill=infer([row.title,row.observation].join(' '));
    const copies=[],add=[];
    for(const [i,c] of peers.entries()){
      delete row['peer'+i];
      if(!v['peer'+i]||notes(c.studentId).some(x=>x.kind==='课堂'&&forSlot(x,c.id,n.date)))continue;
      const files=[];
      for(const f of ref.files){const id=uid();add.push([id,await fileObject(ref,f)]);files.push({...f,id,circles:[]});}
      copies.push({id:uid(),sid:c.studentId,cid:c.id,date:n.date,time:n.time,kind:'课堂',title:row.title,skill:row.skill,content:v.content,method:v.method,files,result:'check',checks:[]});
    }
    await fileBatch(add);
    try{bookEdit(b=>{upsert(b.notes,row);b.notes.push(...copies);},copies.length?'已保存，另为 '+copies.length+' 位同学建立课堂档案':'已保存记录');}
    catch(err){await fileBatch([],add.map(x=>x[0]));throw err;}
    if(!isClass){ui.page='stats';ui.skill='';ui.query='';}
  },'保存记录',n.files,old?btn('删除','removeNote',n.id,'danger link'):'');
  if(board)ref.el.querySelector('.lr-files').scrollIntoView({block:'center'});
}
function editSchool(){
  const s=student(),key=schoolKey(s),old=scope(s);
  if(!key)return modal('学校进度',muted('先在学生档案补齐学校和年级。同校同年级会共用这条进度。')+actions(btn('编辑学生','editStudent',s.id,'solid')));
  modal('学校进度',line(chip(s.school),chip(s.grade))+muted('同校同年级 '+state.students.filter(x=>schoolKey(x)===key).length+' 人共用，请只填课程进度。')+
    area('学校在讲什么','text',old.text,'教材、章节或本周进度',3,'required')+
    rows(sel('来源','source',['学生口述','学校作业','校本讲义','教师核实'],old.source),inp('更新日期','date',today(),'','date','required'))+
    (old.history||[]).slice(0,4).map(x=>muted(x.date+' · '+x.text)).join(''),
    v=>bookEdit(b=>{b.schools=b.schools.filter(x=>x.key!==key);
      b.schools.push({...v,key,school:s.school,grade:s.grade,history:old.text?[{text:old.text,date:old.date,source:old.source},...(old.history||[])]:[]})},'已更新学校进度'),'保存进度',[],old.text?btn('移除进度','clearSchool','','danger link'):'');
}
function editProfile(){
  const p=profile(ui.sid);
  modal('个人目标与复习范围',muted(nameOf(ui.sid)+' · 仅该学生使用')+
    area('近期目标','goal',p.goal,'如，期末 120 分，先练证明过程')+rows(inp('教材与辅导进度','taught',p.taught),inp('最近成绩 / 满分','score',p.score,'如，105 / 150'))+
    area('考试范围','range',p.range,'组卷前按此人工核对')+
    inp('暂时不用的方法或章节','limit',p.limit,'多个词用顿号分开，推荐时排除匹配项')+
    inp('单份作业预计分钟数','minutes',p.minutes||15,'','number','min="1" max="240" required')+
    area('备课备注','notes',p.notes),
    v=>bookEdit(b=>{b.profiles=b.profiles.filter(x=>x.sid!==ui.sid);b.profiles.push({...v,minutes:+v.minutes,sid:ui.sid})},'个人目标已更新'));
}
function feedbackDraft(id){
  const n=notes(ui.sid).find(r=>r.id===id);if(!n)return;
  const linked=tasks(ui.sid).filter(t=>forSlot(t,n.cid,n.date));
  const draft=feedback(n,linked);
  modal('家长反馈草稿',muted('根据当前记录重新整理。只带入已核对的小题事实，隐藏错因推测和私人备注。请逐句核实。')+
    area('发给家长的文字','message',draft,'',9,'required')+tick('我已核对表述与隐私','ok')+'<p id="lrCopyStatus" class="lr-muted"></p>',
    async(v,ref)=>{
      if(!v.ok||!v.message)throw Error('请先核对内容并勾选确认。');
      try{await navigator.clipboard.writeText(v.message)}catch{
        const f=ref.el.querySelector('textarea');f.focus();f.select();
        if(!document.execCommand('copy'))throw Error('当前浏览器未允许自动复制。文字已选中，请手动复制。');
      }
      showToast('已复制，未发送');
    },'确认并复制');
  formEl().elements.message.oninput=()=>{formEl().elements.ok.checked=false};
}
function eventById(id){
  return events(ui.sid).find(x=>x.entry.id===id);
}
function editCheck(id,index){
  const x=eventById(id);if(!x)return;
  const prev=index!=null?x.checks[index]:null;
  const v=prev||{date:today(),result:'check',novelty:'未记录',when:'next'};
  modal('复测记录',line(chip(x.skill,'solo'),status(x.result))+muted(x.plan||x.fact||'换一题，观察独立表现')+
    rows(inp('复测日期','date',v.date,'','date','required min="'+e(x.parent.date)+'" max="'+today()+'"'),resultField(v.result))+
    area('这次独立做到了哪一步','fact',v.fact,'尽量记录具体表现和用到的提示',3,'required')+
    rows(sel('题目','novelty',['未记录','未见过的新题','做过的原题','变式题','口头追问'],v.novelty),inp('实际用时（分钟）','minutes',v.minutes,'选填','number','min="0" max="360"'))+
    fold('继续复测',planFields(v),!!v.plan)+muted('不再安排时，留空下次验证内容。上次表现和本次答案都会保留。'),
    data=>{
      if(!data.fact)throw Error('请记录一次具体表现。');
      const item={...data,...getPlan(data),stamp:Date.now()};
      if(!item.plan&&item.result!=='solo'&&!confirm('这次还需要跟进。确认结束这条复测安排？'))throw Error('请展开「继续复测」填写下次验证内容。');
      bookEdit(b=>{
        const r=findEntry(b,id);
        const arr=r.checks||=[];
        if(prev)arr[index]=item;else arr.push(item);
        arr.sort((a,b)=>a.date.localeCompare(b.date)||(a.stamp||0)-(b.stamp||0));
      },'已保存本次表现');
    },'保存复测',[],prev?btn('删除本次','removeCheck',id+'|'+index,'danger link'):'');
  editor.skill=x.skill;
}
const findEntry=(b,id)=>b.notes.find(x=>x.id===id)||b.tasks.flatMap(t=>t.marks).find(m=>m.id===id);
function trail(ev){
  const r=ev.entry;
  return '<article class="lr-history">'+line('<strong>'+e(shortDate(ev.parent.date))+' · '+e(ev.source)+'</strong>',status(r.result))+
    '<p class="lr-text">'+e(r.fact||r.observation||r.goal||'待补充具体表现')+'</p>'+
    (r.prompt?muted('提示 · '+r.prompt):'')+(r.guess?muted('推测 · '+r.guess):'')+
    ev.checks.map((c,i)=>'<div class="lr-follow">'+line(chip('复测 · '+shortDate(c.date)),status(c.result),btn('改','changeCheck',r.id+'|'+i,'link'))+'<p>'+e(c.fact)+'</p>'+muted([c.novelty,c.minutes?c.minutes+' 分钟':''].filter(Boolean).join(' · '))+'</div>').join('')+
    (ev.plan?muted('接下来 · '+ev.plan):'')+actions(retestButton(ev),btn('配练习','recommend',r.id,'small'),btn('原记录',ev.type==='note'?'note':'task',ev.parent.id,'link'))+'</article>';
}
function statsPage(){
  const s=student(),p=profile(s.id),evs=events(s.id),groups=abilities(s.id),todo=pending(s.id),ts=tasks(s.id);
  const tried=evs.flatMap(x=>x.checks).filter(x=>x.novelty==='未见过的新题'||x.novelty==='变式题');
  const reports=card('作业与复测', '<div class="lr-metrics">'+[['有提交记录',ts.filter(t=>t.stage!=='sent').length+' / '+ts.length],['待复测',todo.length],['新题独立完成',tried.length?tried.filter(x=>x.result==='solo').length+' / '+tried.length:'—']].map(([l,v])=>'<div><strong>'+v+'</strong><span>'+l+'</span></div>').join('')+'</div>'+muted('只统计已登记的表现。新题包括未见题和变式题，排除原题和口头追问。'));
  const focus=card('分步表现',groups.length?groups.map(([key,items])=>{
    const count=items.reduce((a,x)=>a+1+x.checks.length,0);
    return '<details class="lr-ability" '+(ui.skill===key?'open':'')+'><summary><span>'+e(key)+'<small>'+count+' 次观察 · '+e(shortDate(items[0].date))+'</small></span>'+status(items[0].result)+icon('down')+'</summary>'+items.map(trail).join('')+'</details>';
  }).join(''):nothing('记录一条课堂表现或作业小题后，在这里追踪变化。'),chip('最近一次表现'));
  const ns=notes(s.id).filter(n=>[n.title,n.observation,n.kind,n.skill,n.content,n.privateNote,n.prompt,n.independent,n.method,n.after].join(' ').includes(ui.query));
  const hist=card('全部记录','<form id="lrSearch" class="lr-search"><input aria-label="查找记录" name="query" placeholder="找内容、错题、随手记…" value="'+e(ui.query)+'"><button class="lr-btn">查找</button></form>'+(ns.length?ns.map(noteItem).join(''):nothing('没有匹配记录。')),btn('随手记','jot','','link','add'));
  const target=card('备课摘要',['goal','score','taught','range','limit','notes'].map((k,i)=>p[k]?'<div class="lr-mini"><small>'+['近期目标','最近成绩','辅导进度','考试范围','暂不使用','备课备注'][i]+'</small><p class="lr-text">'+e(p[k])+'</p></div>':'').join('')+
    (s.weakPoints?muted('原档案薄弱点 · '+s.weakPoints):'')+(s.notes?muted('原备注 · '+s.notes):'')+muted('学校进度 · '+(scope(s).text||'尚未录入'))+btn('更新学校进度','school','','link'),btn('编辑','profile','','link','edit'));
  return '<div class="lr-columns"><div class="lr-stack">'+reports+attendanceCard(s)+focus+hist+'</div><aside class="lr-stack">'+target+
    card('复测清单',todo.length?todo.map(reviewItem).join(''):muted('已无待复测项目。'))+
    card('管理个人记录',muted('单人档案包含个人记录、作业和附件，不含联系方式、其他学生或收费数据。仅供查阅。')+actions(btn('导出单人档案','exportOne','','small'),btn('删除学情','erase','','danger link')))+'</aside></div>';
}
