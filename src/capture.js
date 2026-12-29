// Mobile intake shares the existing editor, attachment store and marking tools.
function captureBar(){
  return '<div class="lr-capture" aria-label="快捷上传">'+
    btn('拍板书','capture','board','solid','camera')+btn('收作业','capture','work','','work')+
    btn('存图片','capture','photo','','add')+'</div>';
}
function capture(kind){
  const sid=ui.sid;
  if(!getStudent(sid))return;
  const work=kind==='work',board=kind==='board';
  const title=work?'收作业':board?'拍板书':'存图片';
  const choices=work?tasks(sid).filter(t=>t.stage!=='done'&&t.date<=today()).sort(byRecent):[];
  const day=board&&ui.date&&ui.date<=today()?ui.date:today();
  const options=day=>[['','不关联课次'],...onDay(sid,day).map(c=>[c.id,c.startTime+' '+scheduleSubject(c)])];
  const slot=day===ui.date&&onDay(sid,day).some(c=>c.id===ui.cid)?ui.cid:'';
  const content='<div class="lr-receipt">'+icon('user')+'<strong>'+e(nameOf(sid))+'</strong><span>'+e(work?'收到后进入待批改':'保存到这位学生的档案')+'</span></div>'+
    (work?sel('对应作业','target',[['','新收一份作业'],...choices.map(t=>[t.id,shortDate(t.date)+' · '+t.title])]):'')+
    attachmentForm(work?'作业照片':board?'板书照片':'课堂资料')+
    inp('备注（选填）','caption','',work?'例如，练习册第 32 页':board?'例如，展开图的四种补法':'留一句话，便于以后搜索')+
    rows(inp(work?'收到日期':'记录日期','intakeDate',day,'','date','required max="'+today()+'"'),
      sel('关联课次','intakeSlot',options(day),slot));
  const ref=modal(title,content,(v,form)=>{
    if(!form.files.length)throw Error('请先拍一张照片，或从相册、文件中选择资料。');
    if(!validExamDate(v.intakeDate)||v.intakeDate>today())throw Error('请确认记录日期。');
    const date=v.intakeDate,cid=v.intakeSlot||'',time=course(cid)?.startTime||'',stamp=Date.now();
    if(cid&&!onDay(sid,date).some(c=>c.id===cid))throw Error('课次已变更，请重新选择。');
    if(work){
      const prior=v.target?getTask(v.target):null;
      if(v.target&&(!prior||prior.sid!==sid||prior.date>date))throw Error('请核对该作业和收到日期。');
      const task=prior||{id:uid(),sid,date,cid,time,title:v.caption||shortDate(date)+' 作业',items:[],marks:[],
        files:[],when:'later',mode:'学校作业',method:'当堂收取',history:[]};
      if(task.submitted&&date<task.submitted)throw Error('补交日期不能早于首次收到的日期。');
      const action=task.stage==='fix'?'收到订正':task.submitted?'补充作业':'收到作业';
      const history=[...(task.history||[]),{date,text:action+' · '+form.files.length+' 份资料'}];
      const row={...task,stage:'received',submitted:task.submitted||date,channel:task.channel||'照片或文件',history,stamp,
        files:[...(task.files||[]),...form.files]};
      if(prior&&v.caption)row.detail=[task.detail,v.caption].filter(Boolean).join('\n');
      bookEdit(b=>upsert(b.tasks,row),'已收到 '+form.files.length+' 份资料，进入待批改');
      ui.page='work';ui.mode='received';ui.all=false;
    }else{
      const prior=board?notes(sid).find(n=>n.kind==='课堂'&&n.date===date&&(n.cid||'')===cid):null;
      const item=prior||{id:uid(),sid,date,cid,time,title:v.caption||(board?'课堂板书':'课堂图片'),
        kind:board?'课堂':'其他',result:'check',checks:[],files:[]};
      const row={...item,stamp,files:[...(item.files||[]),...form.files]};
      if(v.caption)row.content=[item.content,v.caption].filter(Boolean).join('\n');
      bookEdit(b=>upsert(b.notes,row),'已保存 '+form.files.length+' 份资料');
      context(sid,date,cid);
      ui.page=board?'lesson':'stats';ui.query='';ui.skill='';
    }
  },'保存到'+nameOf(sid),[]);
  ref.el.classList.add('lr-intake');
  const form=formEl().elements;
  form.intakeDate.onchange=()=>{form.intakeSlot.innerHTML=opts(options(form.intakeDate.value),'')};
  if(work)form.target.onchange=()=>{
    form.intakeSlot.disabled=!!form.target.value;
    form.intakeSlot.closest('label').hidden=!!form.target.value;
  };
}
async function mobilePhoto(f){
  // Retain original supported files. Convert only if the browser can decode the image.
  const heic=/image\/hei[cf]/i.test(f.type)||/\.hei[cf]$/i.test(f.name);
  if(!heic&&(!f.type.startsWith('image/')||f.size<=20*1024*1024))return f;
  if(f.size>60*1024*1024)throw Error('照片太大，请先裁剪或另存为 JPG。');
  const url=URL.createObjectURL(f);
  try{
    const pic=new Image();pic.src=url;
    await pic.decode();
    const scale=Math.min(1,3600/Math.max(pic.naturalWidth,pic.naturalHeight));
    const canvas=document.createElement('canvas');
    canvas.width=Math.round(pic.naturalWidth*scale);canvas.height=Math.round(pic.naturalHeight*scale);
    const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(pic,0,0,canvas.width,canvas.height);
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',0.92));
    if(!blob)throw Error();
    return new File([blob],f.name.replace(/\.[^.]*$/,'')+'.jpg',{type:'image/jpeg'});
  }catch{throw Error('这张照片当前浏览器无法转换，请用相册导出 JPG 或截图再选。')}
  finally{URL.revokeObjectURL(url)}
}
