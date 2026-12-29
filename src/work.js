const getTask=id=>book().tasks.find(t=>t.id===id);
const dueText=t=>{const d=dueFor(t,t.sid,t);return d?labelDay(d)+'交':t.when==='next'?'下次课交 · 未排课':'收取时间待定'};
function taskItem(t,mini=false){
  const due=dueFor(t,t.sid,t),over=due&&due<today()&&t.stage==='sent',st=t.stage;
  const info=[t.mode,t.method,t.minutes?t.minutes+' 分钟':''].filter(Boolean).join(' · ');
  const badges=line(chip(phases[st],st==='done'?'solo':st==='sent'?'check':'help'),over?chip('已逾期','stuck'):'','<small>'+e(st==='sent'?dueText(t):'布置于 '+shortDate(t.date))+'</small>');
  const heading='<h4>'+e((!mini&&ui.all?nameOf(t.sid)+' · ':'')+t.title)+'</h4>';
  if(mini)return '<article class="lr-row"><div>'+heading+badges+'</div>'+btn(st==='received'?'批改':'查看','task',t.id,'small')+'</article>';
  return card('',line('<div>'+badges+heading+'</div>',btn('详情与批改','task',t.id,'small'))+muted(info)+
    (t.detail?'<p class="lr-text">'+e(t.detail)+'</p>':'')+
    (t.submitted?muted('收到于 '+shortDate(t.submitted)+' · '+(t.channel||'来源未填')+(t.actual?' · 实际 '+t.actual+' 分钟':'')):'')+
    (t.marks.length?'<div class="lr-tags">'+t.marks.map(m=>btn(m.number+' · '+evNames[m.result],'mark',t.id+'|'+m.id,'small')).join('')+'</div>':'')+
    actions(st==='sent'?btn('登记提交','receive',t.id,'solid small','check'):btn('记一道题','mark',t.id,'small','add'),
      st==='fix'?btn('收订正','receive',t.id,'small'):'',t.items.length?btn('打印题单','printTask',t.id,'link','print'):'',btn('编辑安排','editTask',t.id,'link')), '', 'lr-job');
}
function workPage(){
  const all=tasks(ui.all?null:ui.sid);
  const selected=all.filter(t=>ui.mode==='all'||ui.mode===t.stage).sort((a,b)=>{
    const priority={received:0,fix:1,sent:2,done:3};
    return priority[a.stage]-priority[b.stage]|| (a.stage==='sent'?(dueFor(a,a.sid,a)||'9999').localeCompare(dueFor(b,b.sid,b)||'9999'):byRecent(a,b));
  });
  return '<div class="lr-heading">'+actions(btn(ui.all?'只看当前学生':'查看全部学生','toggleAll','','','user'),btn('从题库选题','page','bank','','bank'))+btn('布置作业','assign','','solid','add')+'</div>'+
    '<div class="lr-tags lr-filters">'+Object.entries({all:'全部',...phases}).map(([k,l])=>btn(l+' '+(k==='all'?all.length:all.filter(t=>t.stage===k).length),'stage',k,ui.mode===k?'on':'plain')).join('')+'</div>'+
    (selected.length?'<div class="lr-jobs">'+selected.map(t=>taskItem(t)).join('')+'</div>':card('',nothing('这里暂无'+(ui.mode==='all'?'':phases[ui.mode])+'作业。',btn('布置一份','assign'))));
}
function assign(id,fromDraft=false){
  const old=getTask(id),draft=getDraft();
  const items=old?.items||(fromDraft?draft.items:[]);
  if(fromDraft&&!items.length)return fail(Error('先选入题目。'));
  const t=old||{id:uid(),date:ui.date,cid:ui.cid,time:course(ui.cid)?.startTime||'',sid:ui.sid,stage:'sent',method:'下次带来',when:'next',files:[],marks:[],items};
  const cls=course(t.cid);
  const title=t.title||(fromDraft?draft.title:'');
  const initialDate=old||ui.date<=today()?t.date:today();
  const selected=old||initialDate===t.date?t.cid:'';
  const body=line(chip(nameOf(t.sid),'solo'),chip(items.length?items.length+' 题':'手动登记'))+
    inp('作业名称','title',title,'例如，练习册第 32 页第 3～6 题','text','required autofocus')+
    rows(inp('布置日期','date',initialDate,'','date','required'),sel('关联课次','cid',[['','课外布置'],...onDay(t.sid,initialDate).map(c=>[c.id,c.startTime+' '+scheduleSubject(c)]),...(old&&cls&&!scheduled(t.sid,t.date,t.cid)?[[t.cid,'原课次']]:[])],selected))+
    rows(sel('作业形式','mode',['打印作业','练习册','学校作业','错题订正','课堂练习','电子稿','其他'],t.mode),inp('预计用时（分钟）','minutes',t.minutes||total(items)||profile(t.sid).minutes||15,'','number','min="1" max="600" required'))+
    area('页码、题号或具体要求','detail',t.detail)+
    rows(sel('交给老师的方式','method',['下次带来','微信提交','当堂收取','其他'],t.method),sel('收取时间','when',[['next','下次课'],['fixed','指定日期'],['later','暂不定时间']],t.when))+
    inp('指定日期','due',t.due,'','date',t.when==='fixed'?'required':'disabled')+
    (items.length?fold('题单预览',items.map((q,i)=>muted((i+1)+'. '+q.stem)).join('')):'')+
    fold('附作业原件',attachmentForm(),!!t.files.length);
  modal(old?'修改作业安排':'布置作业',body,(v,ref)=>{
    if(!v.title)throw Error('请填写作业名称。');
    if(v.due && v.due<v.date)throw Error('收取日期不能早于布置日期。');
    if(old?.submitted && v.date>old.submitted)throw Error('布置日期晚于已登记的提交日期。');
    const row={...t,...v,time:course(v.cid)?.startTime||'',due:v.due||'',minutes:+v.minutes,files:ref.files,stamp:Date.now()};
    bookEdit(b=>{upsert(b.tasks,row);if(fromDraft)b.drafts=b.drafts.filter(d=>d.sid!==t.sid)},'已保存作业安排');
    context(t.sid,v.date,v.cid);ui.page='work';
  },old?'保存安排':'登记作业',t.files,old?btn('删除作业','removeTask',t.id,'danger link'):'');
  editor.sid=t.sid;
}
function taskDetail(id,receive=false){
  const t=getTask(id);if(!t)return;
  const returning=receive&&t.stage==='fix';
  const stage=receive?'received':t.stage;
  const body=line(chip(nameOf(t.sid),'solo'),chip(t.mode),chip(dueText(t)))+
    (t.detail?'<p class="lr-text">'+e(t.detail)+'</p>':'')+
    rows(sel('进度','stage',Object.entries(phases),stage),sel('实际收取方式','channel',['当面提交','微信照片','微信文件','照片或文件','当堂完成','其他'],t.channel||(t.method==='微信提交'?'微信照片':'当面提交')))+
    rows(inp(returning?'收到订正日期':'首次交回日期','submitted',returning?today():t.submitted||(stage==='sent'?'':today()),'','date','max="'+today()+'"'),inp('实际用时（分钟）','actual',t.actual,'选填','number','min="0" max="600"'))+
    attachmentForm('原始作答与圈注')+
    '<div class="lr-heading"><h3>按小题记录</h3>'+btn('记一道题','taskMark',id,'small','add')+'</div>'+
    (t.marks.map(m=>'<div class="lr-mini">'+line('<strong>'+e(m.number)+' · '+e(m.skill)+'</strong>',status(m.result),btn('编辑','taskMark',id+'|'+m.id,'link'))+
      '<p>'+e(m.fact)+'</p>'+(m.guess?muted('错因推测 · '+m.guess):'')+actions(btn('记录复测','taskCheck',m.id,'small'),btn('针对练习','taskRecommend',m.id,'small'))+'</div>').join('')||muted('可记录做对但依赖提示的题。原答和错因分开写。'))+
    (t.items.length?fold('对照本次作业的题目与解析',t.items.map((q,i)=>'<strong>'+e((i+1)+'. '+q.stem)+'</strong>'+diagram(q.diagram)+figureMarkup(q)+muted(q.answer)+btn('记录第 '+(i+1)+' 题','taskMark',id+'||'+i,'small')).join('')):'')+
    area('批改与订正记录','comment',t.comment,'哪些步骤还需要订正或追问？')+
    (t.history?.length?fold('流转记录',t.history.map(h=>muted(h.date+' · '+h.text)).join('')):'');
  const ref=modal(t.title,body,(v,r)=>{
    if(v.stage!=='sent'&&!v.submitted)v.submitted=today();
    if(v.stage!=='sent'&&v.submitted<t.date)throw Error('提交时间早于布置时间。');
    if(returning&&t.submitted&&v.submitted<t.submitted)throw Error('订正日期早于首次提交。');
    const history=[...(t.history||[])];
    if(t.stage!==v.stage||returning||t.comment!==v.comment)history.push({date:today(),text:(returning?'收到订正 · '+v.submitted+' · ':'')+phases[v.stage]+(v.stage==='sent'?'':' · '+v.channel)+(v.comment?' · '+v.comment:'')});
    if(returning)v.submitted=t.submitted;
    if(v.stage==='sent'){v.submitted='';v.channel='';}
    bookEdit(b=>upsert(b.tasks,{...t,...v,files:r.files,history}),'作业进度已更新');
    ui.mode='all';
    if(r.next)r.next();
  },'保存进度',t.files);
  ref.dirty=receive;
  loadFigures(ref).catch(err=>{if(ref===editor)fail(err)});
}
function editMark(tid,mid,idx){
  const t=getTask(tid);if(!t)return;
  if(ui.sid!==t.sid){context(t.sid,t.date,t.cid);ui.page='work';render();}
  const old=t.marks.find(m=>m.id===mid),q=t.items[idx]||t.items.find(x=>x.id===old?.qid);
  const labels=t.files.flatMap(f=>f.circles).map(c=>c.label);
  const m=old||{id:uid(),number:q?'第 '+(+idx+1)+' 题':labels[t.marks.length]||'',skill:q?.skill||infer(t.title),result:'check',checks:[]};
  modal('记录小题',line(chip(nameOf(t.sid)),chip(t.title))+
    (q?muted(q.stem)+diagram(q.diagram)+figureMarkup(q)+muted('参考 · '+q.answer):'')+
    (t.files.some(f=>f.type.startsWith('image/'))?fold('对照原始作答和圈注',figureMarkup(t,true),true):'')+
    rows(inp('题号 / 小问','number',m.number,'如，6（2）','text','required'),resultField(m.result))+
    skillInput(m.skill)+area('作答事实','fact',m.fact,'原答、少写的步骤、提示与订正情况',3,'required')+
    area('可能的错因，仅自己可见','guess',m.guess,'没有过程时保留待核实')+
    tick('已核对原答，允许在反馈草稿中引用作答事实','confirmed',m.confirmed)+
    fold('安排复测',planFields(m),!!m.plan)+
    (t.stage==='sent'?muted('保存小题将同时登记今天已收到作业，状态转为待批改。'):''),
    v=>{
      if(!v.number||!v.fact)throw Error('请保留题号和作答事实。');
      if(t.date>today())throw Error('作业尚未布置，请核对日期。');
      if(t.marks.some(x=>x.id!==m.id&&x.number===v.number))throw Error('已有这个题号，请修改原记录或区分小问。');
      bookEdit(b=>{
        const row=b.tasks.find(x=>x.id===t.id);
        upsert(row.marks,{...m,...v,...getPlan(v),confirmed:!!v.confirmed,date:m.date||today(),stamp:Date.now(),qid:q?.id||m.qid||''});
        if(row.stage==='sent'){row.stage='received';row.submitted=today();}
      },'已保存小题');
      ui.mode='all';render();taskDetail(t.id);
    },'保存小题',[],old?btn('删除小题','removeMark',t.id+'|'+m.id,'danger link'):'');
  const owner=editor;
  loadFigures(owner).catch(err=>{if(owner===editor)fail(err)});
  const f=formEl();
  for(const name of ['fact','result','number'])f.elements.namedItem(name).addEventListener('input',()=>{f.elements.confirmed.checked=false});
}
