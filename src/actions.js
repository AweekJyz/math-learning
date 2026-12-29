function guide(){
  if(PUBLIC_DEMO)return demoGuide();
  if(ONLINE)return modal('手机使用指南',muted('直接添加学生，或在「课表联动」从独立课表选择名单和课次。两边分别登录。')+
    muted('选择学生后点「拍板书」或「收作业」，用后置相机拍照或从相册多选。可继续加图、圈出错题，最后保存。')+
    muted('顶部显示「已同步」后，电脑和手机可以继续编辑。两端同时修改同一条时请先备份，再核对两个版本。')+actions(btn('账号与备份','manage'),btn('课表联动','link')));
  modal('先用两位同学试一次',
    '<div class="lr-call"><strong>开始前</strong><p>点击左上角的空间名称，切换个人空间和虚构样例。你可以直接建档，也可以通过「课表联动」带入学生和课次。</p></div>'+
    '<h4>1　上课前看上次表现</h4>'+muted('选择学生和日期，或从本地课表的课程管理弹窗进入，核对学生和时间。试试在小禾和小川之间切换，看看同一道展开图题的两种困难。')+
    '<h4>2　课后留一句话</h4>'+muted('用「记本节课」写一句观察，或拍板书留存。照片里的文字可用设备自带的文字识别复制进来，再点整理文字。随手记可补录学生口述、晚自习或作业错题。')+
    '<h4>3　收到作业，先圈再记</h4>'+muted('在作业批改登记提交。照片点圈注，再轻点或拖动。小题分别写作答事实、错因推测和复测安排。无解题过程时先选待核实。')+
    '<h4>4　选题与复测</h4>'+muted('从小题选针对练习。复核题目后分开打印学生卷和解析，点布置给学生后计入已做题。下次上课记复测，学情档案将保留历次表现。')+
    '<h4>5　备份</h4>'+muted('点击顶部空间名称导出学情备份。课表有变动时，从课表再次打开或在「课表联动」更新。学情只存在当前浏览器，未接入云同步。'));
}
function typing(ev){
  const el=ev.target;
  if(el.closest?.('#lrDialog') && editor && (editor.save||editor.paper))editor.dirty=true;
}
function change(ev){
  const el=ev.target;
  try{
    if(el.id==='lrPerson'){
      const old=course(ui.cid);
      const peer=old&&onDay(el.value,ui.date).find(c=>c.startTime===old.startTime&&c.subject===old.subject&&isTutoringClass(c)===isTutoringClass(old));
      context(el.value,peer?ui.date:undefined,peer?.id);render();
    }
    if(el.id==='lrDate'&&validExamDate(el.value)){context(ui.sid,el.value);render();}
    if(el.id==='lrSlot'){ui.cid=el.value;render();}
    if(el.closest?.('#lrFilters')&&(el.tagName==='SELECT'||el.type==='checkbox'))filterBank();
    if(el.closest?.('#lrDraft')){
      const d=basketFromForm();if(d)saveDraft(d);
    }
    if(!editor||!el.closest?.('#lrDialog'))return;
    if(el.type==='file'){
      const files=Array.from(el.files);el.value='';
      if(!files.length||editor.busy)return;
      if(el.id==='lrImport'||el.id==='lrLinkFile'){
        const ref=editor;ref.busy=true;
        (el.id==='lrImport'?restore(files[0]):readScheduleFile(files[0])).catch(fail).finally(()=>{ref.busy=false});
      }else addFiles(files).catch(fail);
    }
    if(el.name==='when'){
      const due=formEl().elements.namedItem('due');due.disabled=el.value!=='fixed';due.required=!due.disabled;
    }
    if(el.name==='date'&&editor.sid){
      formEl().elements.cid.innerHTML=opts([['','课外布置'],...onDay(editor.sid,el.value).map(c=>[c.id,c.startTime+' '+scheduleSubject(c)])],'');
    }
    if(el.name==='stage'&&el.value!=='sent'&&!val('submitted')) formEl().elements.submitted.value=today();
  }catch(err){fail(err)}
}
function afterSave(next){
  if(editor.busy)return;
  if(!editor.dirty){dismiss();next();return;}
  editor.next=()=>{dismiss();next()};
  formEl().requestSubmit();
}
function controls(){
  document.addEventListener('paste',ev=>{
    if(!editor||!$('#lrFiles'))return;
    const files=[...ev.clipboardData.files].filter(f=>f.type.startsWith('image/'));
    if(files.length){ev.preventDefault();$('#lrFiles').closest('details')?.setAttribute('open','');addFiles(files).catch(fail);}
  });
  document.addEventListener('submit',evt=>{
    if(!evt.target.closest('#lrRoot'))return;
    evt.preventDefault();
    try{
      if(evt.target.id==='lrFilters')filterBank();
      if(evt.target.id==='lrSearch'){ui.query=vals(evt.target).query;render();}
      if(evt.target.id==='lrDraft')autoPick();
    }catch(err){fail(err)}
  });
}
const ask=(msg,action)=>{if(confirm(msg))action()};
function removeRow(key,id){
  ask('删除此记录及所属附件和复测？删除后不可撤销。',()=>{
    bookEdit(b=>{
      b[key]=b[key].filter(x=>x.id!==id);
      if(key==='questions')for(const d of b.drafts)d.items=d.items.filter(q=>q.id!==id);
    },'已删除');dismiss();render();
  });
}
async function click(evt){
  const el=evt.target.closest?.('[data-l]');if(!el||editor?.busy)return;
  const k=el.dataset.l,a=el.dataset.arg||'',[x,y,z]=a.split('|');
  try{
    if((ONLINE||PUBLIC_DEMO)&&['switch','personalLink'].includes(k))return;
    if(PUBLIC_DEMO&&['import','linkFile','unlink'].includes(k))return;
    if(ONLINE&&k==='reset')return;
    if(k==='demoMove'&&PUBLIC_DEMO)demoMove();
    else if(k==='capture')capture(a);
    else if(k==='toSchedule'||k==='scheduleCloud')openSchedule(a||'roster');
    else if(k==='scheduleFile')setScheduleFile();
    else if(k==='shareSummary')shareSummary();
    else if(k==='album')$('#lrAlbum').click();
    else if(ONLINE&&['refreshCloud','useRemote','remoteExport','cloudLogout'].includes(k))await onlineAction(k);
    else if(k==='manage')manage();
    else if(k==='agenda')openAgenda();
    else if(k==='openAgenda'){
      dismiss();go(x==='task'?'work':'lesson',y,today());
      if(x==='task')taskDetail(z);else editCheck(z);
    }
    else if(k==='guide')guide();
    else if(k==='cancel')dismiss(false);
    else if(k==='switch')switchSpace(!personal);
    else if(k==='reset'){
      if(confirm(personal?'清空本浏览器的个人学情、关联课次和附件？请确认已备份。原课表不受影响。':'恢复虚构样例？个人学情不受影响。')&&(!personal||confirm('确认永久清空当前个人空间？')))await replaceData(personal?baseSheet():PUBLIC_DEMO?demoSheet():sample(makeDemoData()));
    }
    else if(k==='export'||k==='exportOne'){
      const ref=editor;if(ref)ref.busy=true;
      try{await backup(k==='exportOne'?ui.sid:'')}finally{if(ref)ref.busy=false}
    }
    else if(k==='import')$('#lrImport').click();
    else if(k==='student'||k==='editStudent')editStudent(a);
    else if(k==='roster')roster();
    else if(k==='selectStudent'){dismiss();go('lesson',a)}
    else if(k==='removeStudent')removeStudent(a);
    else if(k==='link')linkPanel();
    else if(k==='slots')recentSlots();
    else if(k==='personalLink'){switchSpace(true);linkPanel()}
    else if(k==='linkFile')$('#lrLinkFile').click();
    else if(k==='unlink')unlink();
    else if(k==='showSlot'){dismiss();go('lesson',x,y,z)}
    else if(k==='page'){ui.page=a;render();window.scrollTo(0,0)}
    else if(k==='prev'||k==='next'||k==='today'){context(ui.sid,k==='today'?today():dayPlus(ui.date,k==='prev'?-1:1));render()}
    else if(k==='lesson'||k==='board')editNote(currentNote()?.id,false,k==='board');
    else if(k==='note')editNote(a);
    else if(k==='jot')editNote('',true);
    else if(k==='school')editSchool();
    else if(k==='clearSchool')ask('移除同校同年级共用的学校进度和历史？',()=>{bookEdit(b=>{b.schools=b.schools.filter(r=>r.key!==schoolKey(student()))});dismiss();render()});
    else if(k==='profile')editProfile();
    else if(k==='suggest'){
      const text=val('title')+val('observation')+val('fact')+val('after');
      const topic=val('skill')||editor.skill||infer(text);
      if(!val('plan')||confirm('用建议的追问替换当前复测内容？')){
        formEl().elements.plan.value=suggestion(topic,val('result'),text);editor.dirty=true;
      }
    }
    else if(k==='feedback')feedbackDraft(a);
    else if(k==='retest'||k==='changeCheck')editCheck(x,y==null?undefined:+y);
    else if(k==='removeCheck')ask('删掉这次复测，恢复前一次的安排？',()=>{bookEdit(b=>findEntry(b,x).checks.splice(+y,1),'已移除复测');dismiss();render()});
    else if(k==='removeNote')removeRow('notes',a);
    else if(k==='removeTask')removeRow('tasks',a);
    else if(k==='erase')ask('只删除「'+nameOf(ui.sid)+'」的学情、个人目标、作业、附件和题单草稿？关联课次、共用进度及题库保留。',()=>{
      bookEdit(b=>erase({learning:b},ui.sid),'已删除个人学情');render();
    });
    else if(k==='attach'||k==='camera')$(k==='attach'?'#lrAttach':'#lrCamera').click();
    else if(k==='download'){const f=editor.files.find(f=>f.id===a);download(await fileObject(editor,f),f.name);}
    else if(k==='detach')ask('从这条记录移除原件和圈注？保存后生效。',()=>{editor.files=editor.files.filter(f=>f.id!==a);editor.dirty=true;drawFiles()});
    else if(k==='parse')parseBoard();
    else if(k==='stage'){ui.mode=a;render()}
    else if(k==='toggleAll'){ui.all=!ui.all;render()}
    else if(k==='assign'||k==='editTask')assign(a);
    else if(k==='task'||k==='receive'){
      const t=getTask(a);
      if(t.sid!==ui.sid){context(t.sid,t.date,t.cid);ui.page='work';render();}
      taskDetail(a,k==='receive');
    }
    else if(k==='taskMark')afterSave(()=>editMark(x,y,z));
    else if(k==='taskRecommend')afterSave(()=>recommend(a));
    else if(k==='taskCheck')afterSave(()=>editCheck(a));
    else if(k==='mark')editMark(x,y,z);
    else if(k==='removeMark')ask('删除该小题记录和它的复测？原始作答照片会保留。',()=>{
      bookEdit(b=>{const t=b.tasks.find(t=>t.id===x);t.marks=t.marks.filter(m=>m.id!==y)},'已删除');render();taskDetail(x);
    });
    else if(k==='recommend')recommend(a);
    else if(k==='unfilter'){ui.filters={};ui.picker='';render()}
    else if(k==='question'||k==='editQuestion')editQuestion(a);
    else if(k==='variant')offerVariant(a);
    else if(k==='moreVariant')offerVariant(editor.variant.phase,editor.variant.index+1);
    else if(k==='removeQ')removeRow('questions',a);
    else if(k==='saveDraft'){const d=basketFromForm();if(d){saveDraft(d,'已保存题单');render()}}
    else if(k==='pick')updateDraft(d=>{
      const q=bank().find(r=>r.id===a);if(!q?.verified||d.items.some(i=>i.id===q.id))throw Error('请重新核对题目。');
      d.items.push(q);
    },'已选入');
    else if(k==='drop')updateDraft(d=>d.items.splice(+a,1));
    else if(k==='up')updateDraft(d=>{const [q]=d.items.splice(+a,1);d.items.splice(+a-1,0,q)});
    else if(k==='swap')updateDraft(d=>{
      const old=d.items[+a],alternatives=candidates(ui.sid,{...ui.filters,status:'',skill:old.skill},d.items);
      const q=alternatives.find(q=>total(d.items)-weight(old)+weight(q)<=d.max);
      if(!q)throw Error('没有同一知识点且符合剩余时长的其他题，已保留原题。');
      d.items[+a]=q;
    },'已更换');
    else if(k==='clearPaper')ask('清空当前学生的题单草稿？',()=>updateDraft(d=>{d.items=[]}));
    else if(k==='usePaper'||k==='print'){
      const d=basketFromForm();if(!d)return;
      saveDraft(d);
      if(total(d.items)>d.max&&!confirm('预计用时超过限时，继续吗？'))return;
      if(k==='usePaper')assign('',true);else printPreview(d);
    }
    else if(k==='printTask')printPreview(getTask(a));
    else if(k==='pupil'||k==='teacher')printPreview(editor.paper,k==='teacher');
    else if(k==='doPrint')doPrint();
  }catch(err){fail(err)}
}
