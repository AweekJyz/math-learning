// Images are read via blob URLs. Red circles and sub-question labels are independent of the source bytes.
function attachmentForm(name='板书、讲义或作答'){
  return '<section class="lr-files"><div class="lr-heading"><h4>'+e(name)+'</h4>'+
    actions(btn('拍照','camera','','solid','camera'),btn('相册多选','album'),btn('选文件','attach','','small','add'))+'</div>'+
    '<div role="status" class="lr-upload-status"></div><input id="lrAlbum" type="file" multiple hidden accept="image/*"><input id="lrAttach" type="file" multiple hidden accept="image/jpeg,image/png,image/webp,application/pdf"><input id="lrCamera" type="file" hidden accept="image/*" capture="environment">'+
    muted(PUBLIC_DEMO?'仅用虚构示例图片，不要上传真实资料。':'请遮住姓名、学号和二维码。可多次拍照，图片可圈注。每份限 20 MB，超大照片或 HEIC 会尝试转成 JPG。')+
    '<div id="lrFiles" class="lr-stack"></div></section>';
}
function fileObject(ref,file){
  return ref.pending.get(file.id)||fileRead(file.id);
}
async function addFiles(files){
  const ref=editor;
  if(!ref||ref.busy)return;
  const add=[];
  ref.loading++;
  try {
    for(const source of files){
      const f=await mobilePhoto(source);
      if(ref.question && f.type==='application/pdf')throw Error('请把需要印入学生卷的题图截成图片。');
      await verifyFile(f);
      add.push([uid(),f]);
    }
  } finally {ref.loading--}
  if(editor!==ref||ref.busy)return;
  for(const [id,f] of add){
    ref.pending.set(id,f);
    ref.files.push({id,name:f.name,type:f.type,circles:[]});
  }
  ref.dirty=true;drawFiles();
}
function drawFiles(){
  const wrap=$('#lrFiles'),ref=editor;
  if(!wrap||!ref)return;
  wrap.innerHTML='';
  for(const file of ref.files){
    const box=document.createElement('div');
    box.className='lr-file';
    const pdf=file.type==='application/pdf';
    box.innerHTML=line('<strong>'+e(file.name)+'</strong>',actions(btn('原件','download',file.id,'link'),btn('移除','detach',file.id,'link danger')))+
      (pdf?'':'<div class="lr-picture"><img alt="作答或板书原图"><div class="lr-pins"></div></div>'+
      line('<label class="lr-tick">题号<input class="lr-num" value="'+(file.circles.length+1)+'" aria-label="批注题号" maxlength="18"></label>',
        btn('圈注','pen',file.id,'small'),btn('撤回一圈','undo',file.id,'small'))+'<div class="lr-caption"></div>');
    wrap.append(box);
    if(pdf)continue;
    const image=box.querySelector('img'),pins=box.querySelector('.lr-pins'),pic=box.querySelector('.lr-picture');
    const label=box.querySelector('.lr-num'),caption=box.querySelector('.lr-caption');
    const draw=()=>{
      pins.innerHTML=file.circles.map(c=>'<i style="left:'+c.x*100+'%;top:'+c.y*100+'%;width:'+c.r*200+'%"><b>'+e(c.label)+'</b></i>').join('');
      caption.textContent=(pic.classList.contains('marking')?'轻点原图圈错，或拖动调整半径。':'')+(file.circles.length?' 已圈题号 '+file.circles.map(c=>c.label).join('、'):'');
    };
    box.querySelector('[data-l="pen"]').onclick=ev=>{
      const on=pic.classList.toggle('marking');
      ev.currentTarget.textContent=on?'完成圈注':'圈注';ev.currentTarget.setAttribute('aria-pressed',String(on));draw();
    };
    box.querySelector('[data-l="undo"]').onclick=()=>{file.circles.pop();ref.dirty=true;draw()};
    draw();
    if(ref.question){
      box.querySelector('.lr-num').closest('.lr-line').hidden=true;
      caption.textContent='完整题图会用于组卷，仅可上传不含个人作答和解析的图片。';
    }
    let point;
    const pt=ev=>{const r=pic.getBoundingClientRect();return {x:Math.min(1,Math.max(0,(ev.clientX-r.left)/r.width)),y:Math.min(1,Math.max(0,(ev.clientY-r.top)/r.height))}};
    pic.addEventListener('pointerdown',ev=>{
      if(!ev.isPrimary||!pic.classList.contains('marking')||!image.naturalWidth)return;
      ev.preventDefault();pic.setPointerCapture(ev.pointerId);point={...pt(ev),label:clean(label.value)||String(file.circles.length+1),r:.05};
      file.circles.push(point);draw();
    });
    pic.addEventListener('pointermove',ev=>{
      if(!point||!ev.isPrimary)return;
      const n=pt(ev);point.r=Math.max(.033,Math.min(.42,Math.hypot(n.x-point.x,(n.y-point.y)*pic.clientHeight/pic.clientWidth)));draw();
    });
    pic.addEventListener('pointerup',ev=>{
      if(!point||!ev.isPrimary)return;
      ref.dirty=true;point=null;label.value=file.circles.length+1;draw();
    });
    pic.addEventListener('pointercancel',()=>{if(point)file.circles.pop();point=null;draw()});
    Promise.resolve(fileObject(ref,file)).then(blob=>{
      if(editor!==ref||!box.isConnected)return;
      const url=URL.createObjectURL(blob);ref.urls.push(url);
      image.onerror=()=>{caption.textContent='此浏览器无法预览，请下载原件核对。'};
      image.src=url;
    }).catch(err=>{caption.textContent=err.message});
  }
}
function boardFields(n){
  return area('板书文字或系统识别结果','content',n.content,'可粘贴手机或 Mac 从照片中提取的文字。数学符号请对照原图。',3)+
    actions(btn('整理文字','parse','','small'))+
    '<div id="lrParse" class="lr-muted"></div>'+area('例题与方法','method',n.method,'例题、关键步骤和暂时不用的方法');
}
function parseBoard(){
  const text=val('content')||val('observation'),s=infer(text),f=formEl().elements;
  if(!text)return fail(Error('先粘贴板书文字，或写一句课堂观察。'));
  const lines=text.split(/\n|。/).map(clean).filter(Boolean);
  const steps=lines.filter(x=>/法|例|连接|先|设|化简|证明|移项|解[：:]|配方|[=＝]/.test(x)).slice(0,8).join('\n');
  if(s&&!f.skill.value)f.skill.value=s;
  if(!f.title.value)f.title.value=s||lines[0]?.slice(0,50)||'';
  if(steps&&!f.method.value)f.method.value=steps;
  $('#lrParse').textContent='已按关键词整理空白栏。'+(s?'可能的主题为「'+s+'」。':'未识别出明确知识点。')+'请对照原图确认。';
  editor.dirty=true;
}
function figureMarkup(source,marks=false){
  return (source.files||[]).filter(f=>f.type.startsWith('image/')).map(f=>{
    const circles=marks?'<div class="lr-pins">'+f.circles.map(c=>'<i style="left:'+c.x*100+'%;top:'+c.y*100+'%;width:'+c.r*200+'%"><b>'+e(c.label)+'</b></i>').join('')+'</div>':'';
    return '<div class="'+(marks?'lr-picture':'lr-qimage')+'"><img data-figure="'+e(f.id)+'" alt="'+(marks?'作答原件':'题图')+'">'+circles+'</div>';
  }).join('');
}
async function loadFigures(ref){
  await Promise.all([...ref.el.querySelectorAll('img[data-figure]')].map(async image=>{
    const file=await fileRead(image.dataset.figure);
    if(ref!==editor)return;
    const url=URL.createObjectURL(file);ref.urls.push(url);
    image.src=url;
    try{await image.decode()}catch{throw Error('此题图无法显示，请补齐题图后再打印。')}
  }));
}
