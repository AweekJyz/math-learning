// Self-contained synthetic document, no browser, network, student data or real localStorage.
const {JSDOM,VirtualConsole}=require(process.env.JSDOM_PATH||'jsdom');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {test}=require('node:test');
const html=fs.readFileSync(path.join(__dirname,'..','数学学情.html'),'utf8');
const script=[...html.matchAll(/<script(?: [^>]*)?>([\s\S]*?)<\/script>/g)].map(x=>x[1]).find(s=>s.includes('function receiveLink('));
const layout=html.replace(/<script[^>]*>[\s\S]*?<\/script>/g,'').replace(/<style[^>]*>[\s\S]*?<\/style>/g,'');
const tick=()=>new Promise(r=>setImmediate(r));
const app=(t,init={})=>{
  const errors=[],alerts=[],downloads=[],prints=[],copies=[],cc=new VirtualConsole();
  cc.on('jsdomError',e=>errors.push(e.detail?.stack||e.message));
  const dom=new JSDOM(layout,{url:'https://testing.invalid/',pretendToBeVisual:true,runScripts:'dangerously',virtualConsole:cc});
  const w=dom.window,d=w.document;
  const store=new Map();
  for(const [key,data] of Object.entries(init))w.localStorage.setItem('aweek.math.learning.v1.'+key,data);
  Object.assign(w,{scrollTo(){},alert:m=>alerts.push(m),confirm:()=>true,structuredClone,
    print(){prints.push(d.getElementById('lrPrint').innerHTML);w.dispatchEvent(new w.Event('afterprint'))}});
  Object.assign(w.URL,{createObjectURL(file){const id='blob:fake-'+Math.random();store.set(id,file);return id},revokeObjectURL(id){store.delete(id)}});
  w.navigator.clipboard={writeText:async txt=>copies.push(txt)};
  w.HTMLAnchorElement.prototype.click=function(){downloads.push({name:this.download,file:store.get(this.href)})};
  w.HTMLElement.prototype.scrollIntoView=function(){};
  Object.assign(w.HTMLDialogElement.prototype,{showModal(){this.open=true},close(){this.open=false}});
  const el=d.createElement('script');el.textContent=script+'\nwindow.snapshot=()=>state;window.api={get key(){return key},today,dayPlus,go,previewLink,scheduleInput,teachingSnapshot,prepareLink,loadSpace,ui,agenda,restoreSnapshot,dueFor,receiveLink,saveState};';d.body.append(el);
  const $=selector=>{const e=d.querySelector(selector);assert.ok(e,'未找到 '+selector+' '+errors.join(' / '));return e};
  const page=()=>$('#mainContent').textContent;
  const field=name=>$('#lrDialog form [name="'+name+'"]');
  const input=(e,v)=>{if(typeof e==='string')e=field(e);if(e.type==='checkbox')e.checked=v;else e.value=v;
    for(const type of ['input','change'])e.dispatchEvent(new w.Event(type,{bubbles:true}));return e;};
  const click=(op,arg)=>$(op[0]==='@'?op.slice(1):'[data-l="'+op+'"]'+(arg!=null?'[data-arg="'+arg+'"]':'')).click();
  const submit=async(text='')=>{const btn=$('#lrDialog button[type="submit"]');btn.click();await tick();
    if(text)assert.match($('#lrError').textContent,text);else if(d.querySelector('#lrError:not([hidden])'))assert.fail($('#lrError').textContent)};
  t.after(()=>{dom.window.close();assert.deepEqual(errors,[]);assert.deepEqual(alerts,[])});
  assert.equal(typeof w.snapshot,'function',errors.join('\n'));
  return {w,d,$,click,field,input,submit,page,alerts,downloads,prints,copies,get book(){return w.snapshot().learning},get data(){return w.snapshot()}};
};

test('独立启动的四个入口，样例与个人空间分离',async t=>{
  const a=app(t),{click,page,input,$}=a;
  assert.match(page(),/小禾/);assert.match(page(),/找全所有补法/);
  for(const page of ['work','stats','bank','lesson'])click('page',page);
  input($('#lrPerson'),'demo-student-b');assert.match(page(),/错开一格/);assert.doesNotMatch(page(),/只画出/);
  assert.doesNotMatch(html,/teacherScheduleData|aweek.math.28|renderPackages|renderIncome|saveClass|html2canvas/);
  click('switch');assert.equal(a.data.students.length,0);assert.match(page(),/添加学生/);
  click('student');input('name','小周');input('grade','初三');input('school','学校 A');await a.submit();
  click('lesson');input('observation','能独立写出切线证明。');await a.submit();
  assert.match(page(),/小周/);assert.match(page(),/独立写出/);assert.equal(a.w.localStorage.getItem('aweek.math.learning.v1.sample'),null);
  click('manage');click('switch');assert.match(page(),/小禾/);assert.doesNotMatch(page(),/小周/);
  click('switch');assert.match(page(),/小周/);assert.match(page(),/切线证明/);
});
test('随手记可查找，输入当作文本，刷新后保留',async t=>{
  const a=app(t);a.click('jot');a.input('observation','<img src=x onerror=bad> 提醒后能重新画图');a.input('kind','学生口述');await a.submit();
  assert.equal(a.d.querySelector('#lrRoot img'),null);assert.match(a.page(),/提醒后能/);
  const b=app(t,{sample:a.w.localStorage.getItem(a.w.api.key)});b.click('page','stats');
  b.input(b.$('#lrSearch input'),'提醒后能');b.click('@#lrSearch button');assert.match(b.page(),/提醒后能/);assert.equal(b.d.querySelector('#lrRoot img'),null);
});
test('复测结束、历史修改和再次安排，不覆盖原先的课堂表现',async t=>{
  const a=app(t);a.click('retest','lesson2');a.input('result','solo');a.input('novelty','未见过的新题');a.input('fact','未提示，找齐了四格。');await a.submit();
  a.click('page','stats');assert.match(a.page(),/未提示，找齐/);assert.match(a.page(),/1 \/ 1/);
  a.click('changeCheck','lesson2|0');a.input('result','help');a.input('plan','用十字图再试');await a.submit();
  assert.equal(a.book.notes[1].checks.length,1);assert.equal(a.book.notes[1].result,'help');assert.match(a.page(),/用十字图再试/);
});
test('布置、微信提交、圈错事实、订正、复测与重新核对',async t=>{
  const a=app(t);const {click,input,submit,page}=a;
  click('assign');input('title','错题作业');input('method','微信提交');await submit();
  const id=a.book.tasks.at(-1).id;
  click('receive',id);input('actual','12');click('taskMark',id);await tick();
  input('number','6（1）');input('skill','一元一次方程');input('fact','漏乘一项');input('guess','推测为不熟悉分配律');input('confirmed',true);input('plan','先练去括号');await submit();
  input('stage','fix');input('comment','带回订正');await submit();
  const task=()=>a.book.tasks.find(x=>x.id===id);
  assert.equal(task().actual,'12');assert.equal(task().channel,'微信照片');assert.equal(task().stage,'fix');
  click('receive',id);await submit();click('task',id);input('stage','done');await submit();
  assert.equal(task().marks.length,1);assert.equal(task().stage,'done');assert.ok(task().history.some(h=>h.text.includes('订正')));
  click('page','stats');assert.match(page(),/漏乘一项/);click('recommend',task().marks[0].id);assert.match(page(),/一元一次方程/);
});
test('筛选真题不补位、推荐、换题、分别打印、布置与按人去重',async t=>{
  const a=app(t);const {click,input,$,submit}=a;
  click('recommend','lesson2');input($('#lrFilters [name=source]'),'真题');assert.match(a.page(),/没有符合条件的真题/);input($('#lrFilters [name=source]'),'');
  input($('#lrDraft [name=max]'),'8');click('@#lrDraft button');const items=a.book.drafts[0].items;
  assert.ok(items.length);assert.ok(items.every(q=>q.skill==='正方体展开图'&&!['net1','net2'].includes(q.id)));
  assert.ok(items.reduce((n,x)=>n+x.minutes,0)<=8);
  click('swap','0');assert.notEqual(a.book.drafts[0].items[0].id,items[0].id);
  click('print');click('doPrint');assert.doesNotMatch(a.prints[0],/参考答案|教师解析|lr-sol|小禾|小川|提示　/);
  click('teacher');click('doPrint');assert.match(a.prints[1],/参考答案/);click('cancel');
  click('usePaper');await submit();assert.equal(a.book.drafts.length,0);assert.equal(a.book.tasks.length,4);
  click('page','bank');for(const q of a.book.tasks.at(-1).items)assert.ok(!a.d.querySelector('[data-l=pick][data-arg="'+q.id+'"]'));
});
test('同道展开图题，两人的追问与变式不同，选择未见题且教师输出有解答',async t=>{
  const a=app(t);const {click,$,input,submit}=a;
  click('recommend','lesson2');assert.equal($('[data-l=pick]').dataset.arg,'net4');
  click('variant');assert.match($('#lrDialog').textContent,/找全|所有可补/);assert.equal($('#lrDialog .lr-fig').tagName,'svg');
  await submit();assert.equal(a.book.drafts[0].items[0].source,'原创变式');click('print');click('teacher');click('doPrint');
  assert.match(a.prints[0],/易错点/);assert.match(a.prints[0],/原创变式/);click('cancel');
  input($('#lrPerson'),'demo-student-b');click('page','lesson');click('recommend','lesson3');
  const q=$('[data-l=pick]').dataset.arg;
  assert.ok(['net3','net6'].includes(q));
  click('variant');assert.match($('#lrDialog').textContent,/甲在第/);click('moreVariant');await submit();
  assert.notEqual(a.book.drafts[0].sid,a.book.drafts[1].sid);
  assert.notEqual(a.book.drafts[0].items[0].stem,a.book.drafts[1].items[0].stem);
});
test('同级进度共享，个人禁止方法独立，真题核验前不选题',async t=>{
  const a=app(t);const {click,page,input,submit,$}=a;
  click('school');input('text','第二章解方程');await submit();
  click('profile');input('limit','去括号');await submit();
  click('page','bank');assert.equal(a.d.querySelector('[data-arg="eq1"]'),null);
  input($('#lrPerson'),'demo-student-b');assert.ok(a.d.querySelector('[data-arg="eq1"]'));
  click('page','lesson');assert.match(page(),/第二章解方程/);click('page','bank');click('question');
  input('stem','测试题，求 2x = 4 的解');input('skill','一元一次方程');input('answer','x = 2');input('verified',true);await submit(/真题核验前/);
  input('verified',false);await submit();
  assert.equal(a.d.querySelector('[data-l=pick]'),null);click('editQuestion');input('school','示例中学');input('year','2026-10');
  input('exam','测验');input('ref','模拟试卷第 1 页第 2 题');input('verified',true);await submit();
  input($('#lrFilters [name=source]'),'真题');assert.match(page(),/2x = 4/);click('pick');assert.equal(a.book.drafts[0].items[0].source,'真题');
});
test('不同步写入旧窗口，失败不丢草稿，删除个人学情不动课次与同校同学',async t=>{
  const a=app(t);const before=JSON.stringify(a.data.classes);a.click('page','stats');a.click('erase');
  assert.ok(a.book.notes.every(n=>n.sid!=='demo-student-a'));assert.ok(a.book.notes.some(n=>n.sid==='demo-student-b'));
  assert.equal(JSON.stringify(a.data.classes),before);assert.equal(a.book.schools.length,1);
  const prior=JSON.stringify(a.book);
  a.w.localStorage.setItem(a.w.api.key,'new-other-window');a.click('jot');a.input('observation','尚未保存');await a.submit(/其他窗口/);
  assert.equal(a.field('observation').value,'尚未保存');assert.equal(JSON.stringify(a.book),prior);
});
test('作答事实只在核对后进入草稿，猜测和教师私记不进入',async t=>{
  const a=app(t);const {click,input,submit,field}=a;
  click('page','work');click('task','work1');click('taskMark','work1');input('number','第 6 题');input('fact','先补了一个位置');input('guess','可能因为视觉障碍');input('result','help');await submit();click('cancel');
  click('page','stats');click('feedback','lesson2');assert.doesNotMatch(field('message').value,/先补了一个位置|视觉障碍/);click('cancel');
  click('page','work');click('mark','work1|'+a.book.tasks[0].marks[0].id);input('confirmed',true);await submit();click('cancel');
  click('page','stats');click('feedback','lesson2');assert.match(field('message').value,/先补了一个位置/);assert.doesNotMatch(field('message').value,/视觉障碍/);
});
// Minimal transactional blob store for testing commit / abort logic independently from a browser.
function fileFixture(a){
  const {w,d,$}=a;
  const db=new Map(),control={abort:false};
  if(!w.Blob.prototype.arrayBuffer)w.Blob.prototype.arrayBuffer=function(){return new Promise((resolve,reject)=>{
    const f=new w.FileReader();f.onload=()=>resolve(f.result);f.onerror=reject;f.readAsArrayBuffer(this);
  })};
  w.HTMLImageElement.prototype.decode=()=>Promise.resolve();
  w.indexedDB={open(){
    const request={result:{transaction(){
      const next=new Map(db);
      const tx={objectStore(){return {
        get(id){const r={result:db.get(id)};queueMicrotask(()=>r.onsuccess());return r},
        add(v,id){assert.ok(!next.has(id));next.set(id,v)},delete(id){next.delete(id)}
      }}};
      queueMicrotask(()=>{
        if(!tx.oncomplete)return;
        if(control.abort)return tx.onabort();
        db.clear();for(const [k,v] of next)db.set(k,v);tx.oncomplete();
      });
      return tx;
    }}};
    queueMicrotask(()=>request.onsuccess());return request;
  }};
  const until=async f=>{for(let i=0;i<80;i++){if(f())return;await tick()}assert.fail('附件处理超时 '+d.querySelector('#lrError')?.textContent)};
  const bytes=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl2jZgAAAAASUVORK5CYII=','base64');
  async function upload(){
    const f=$('#lrAttach');Object.defineProperty(f,'files',{value:[new w.File([bytes],'test.png',{type:'image/png'})],configurable:true});
    f.dispatchEvent(new w.Event('change',{bubbles:true}));await until(()=>d.querySelector('.lr-picture'));
  }
  function mark(){
    const pic=$('.lr-picture');Object.defineProperty($('.lr-picture img'),'naturalWidth',{value:100});
    pic.getBoundingClientRect=()=>({left:0,top:0,width:100,height:100});
    pic.setPointerCapture=()=>{};a.click('pen');
    for(const type of ['pointerdown','pointerup']){
      const ev=new w.MouseEvent(type,{clientX:40,clientY:70,bubbles:true});Object.defineProperty(ev,'isPrimary',{value:true});pic.dispatchEvent(ev);
    }
  }
  const exportFull=async()=>{
    const count=a.downloads.length;a.click('manage');a.click('export');await until(()=>a.downloads.length>count);
    const blob=a.downloads.at(-1).file;
    return new Promise(resolve=>{const r=new w.FileReader();r.onload=()=>resolve(JSON.parse(r.result));r.readAsText(blob)});
  };
  const restore=async payload=>{
    const f=$('#lrImport');Object.defineProperty(f,'files',{value:[{text:async()=>JSON.stringify(payload)}],configurable:true});
    f.dispatchEvent(new w.Event('change',{bubbles:true}));await until(()=>!d.querySelector('#lrDialog')||d.querySelector('#lrError:not([hidden])'));
  };
  return {db,bytes,upload,mark,exportFull,restore,until,control};
}
test('照片与圈注分离，导出和恢复字节一致，单人删除不误删同堂板书',async t=>{
  const a=app(t),f=fileFixture(a);
  a.click('board');await f.upload();f.mark();a.input('peer0',true);await a.submit();
  const [teacher,peer]=a.book.notes.slice(-2);assert.equal(teacher.files[0].circles.length,1);assert.equal(peer.files[0].circles.length,0);assert.notEqual(teacher.files[0].id,peer.files[0].id);
  assert.equal(f.db.size,2);const payload=await f.exportFull();
  for(const v of Object.values(payload.photos))assert.deepEqual(Buffer.from(v.split(',')[1],'base64'),f.bytes);
  await f.restore(payload);assert.ok(!a.d.querySelector('#lrDialog'));assert.equal(f.db.size,2);
  const [x,y]=a.book.notes.slice(-2);assert.notEqual(x.files[0].id,teacher.files[0].id);
  assert.equal(x.files[0].circles[0].x,.4);assert.equal(x.files[0].circles[0].y,.7);
  a.click('page','stats');a.click('erase');await tick();assert.equal(f.db.size,1);assert.ok(f.db.has(y.files[0].id));
});
test('附件库拒绝时保留修改，恢复备份缺图时不覆盖现有数据',async t=>{
  const a=app(t),f=fileFixture(a),before=JSON.stringify(a.data);a.click('board');await f.upload();a.input('title','草稿内容');
  f.control.abort=true;await a.submit(/附件未写入/);assert.equal(JSON.stringify(a.data),before);assert.equal(a.field('title').value,'草稿内容');
  f.control.abort=false;await a.submit();const saved=JSON.stringify(a.data);
  const payload=await f.exportFull();payload.photos={};await f.restore(payload);
  assert.match(a.$('#lrError').textContent,/缺少附件/);assert.equal(JSON.stringify(a.data),saved);
});
test('题图跟随已布置作业，题库删除后仍能恢复、打印并回收原件',async t=>{
  const a=app(t),f=fileFixture(a);const {click,input,submit,$}=a;
  click('page','bank');click('question');input('source','原创');input('stem','测试图');input('answer','教师测试解答');input('skill','一元一次方程');input('verified',true);
  await f.upload();await submit();const id=a.book.questions[0].id;
  click('pick',id);click('usePaper');await submit();const tid=a.book.tasks.at(-1).id;
  const data=await f.exportFull();assert.equal(Object.keys(data.photos).length,1);await f.restore(data);
  assert.ok(!a.d.querySelector('#lrDialog'));assert.equal(f.db.size,1);
  click('page','bank');input($('#lrFilters [name=source]'),'原创');click('@#lrFilters input[name=showSeen]');click('editQuestion',id);click('removeQ',id);await tick();
  assert.equal(f.db.size,1);click('page','work');click('printTask',tid);await f.until(()=>!$('[data-l=doPrint]').disabled);
  click('doPrint');assert.match(a.prints[0],/blob:fake/);assert.doesNotMatch(a.prints[0],/教师测试解答/);click('cancel');
  click('editTask',tid);click('removeTask',tid);await tick();assert.equal(f.db.size,0);
});
test('复测未指定时不计入新题独立完成，之后明确选择才计入',async t=>{
  const a=app(t);a.click('retest','lesson2');a.input('fact','仅口述做法');await a.submit();a.click('page','stats');
  assert.equal(a.$('.lr-metrics div:last-child strong').textContent,'—');
  a.click('changeCheck','lesson2|0');a.input('result','solo');a.input('novelty','变式题');await a.submit();
  assert.equal(a.$('.lr-metrics div:last-child strong').textContent,'1 / 1');
  a.click('page','lesson');assert.match(a.page(),/仅口述做法/);
});
test('课表管理的进入本次课按钮带入课次，同一天的数学和晚自习不混用',async t=>{
  const a=app(t),d=a.w.api.today(),{w,click,input,submit,$}=a;
  click('link');click('showSlot','demo-student-a|'+d+'|demo-study');
  assert.equal($('#lrSlot').value,'demo-study');click('lesson');input('observation','自习专属记录');await submit();
  assert.match(a.page(),/自习专属记录/);input($('#lrSlot'),'demo-math');assert.doesNotMatch(a.page(),/自习专属记录/);
  click('lesson');input('observation','正课专属记录');await submit();assert.match(a.page(),/正课专属记录/);
  input($('#lrSlot'),'demo-study');assert.match(a.page(),/自习专属记录/);
  assert.equal(a.book.notes.filter(n=>n.sid==='demo-student-a'&&n.date===d).length,2);
});
test('非法的课次、学生关联和日期均在导入前拒绝，保留原数据',async t=>{
  const a=app(t);const before=JSON.stringify(a.data);
  for(const mutate of [v=>v.classes[0].studentId='missing',v=>v.learning.notes[0].date='2026-02-31',v=>v.learning.tasks[0].sid='missing',v=>v.learning.tasks[0].stage='typo',v=>v.learning.tasks[0].items[0].verified='1']){
    const bad=JSON.parse(before);mutate(bad);a.click('manage');
    const f=a.$('#lrImport');Object.defineProperty(f,'files',{value:[{text:async()=>JSON.stringify({format:'math-learning-v1',data:bad})}]});
    f.dispatchEvent(new a.w.Event('change',{bubbles:true}));await tick();assert.match(a.$('#lrError').textContent,/结构或关联|有课次/);a.click('cancel');
    assert.equal(JSON.stringify(a.data),before);
  }
});
function dataFor(a){
  const {today,dayPlus}=a.w.api,d=today();
  const day=n=>dayPlus(d,n);
  const c={id:'am',studentId:'one',type:'recurring',dayOfWeek:new Date(d+'T12:00:00').getDay()||7,
    subject:'数学',startDate:day(-14),endDate:day(35),startTime:'09:00',duration:90,notes:'课堂通用内容',
    lessonNotes:{[d]:'分步证明',other:'PRIVATE'},skipDates:[{date:day(7),reason:'PRIVATE'}],unitPrice:'PRIVATE'};
  return {
    dataVersion:2,teacher:{name:'PRIVATE'},config:{productName:'PRIVATE'},packages:[{phone:'PRIVATE'}],
    students:[{id:'one',name:'同学甲',grade:'初三',school:'测试中学',phone:'PRIVATE',notes:'PRIVATE',parentName:'PRIVATE',hourlyRate:'PRIVATE'},
      {id:'two',name:'同学乙',school:'测试中学',grade:'初三'}],
    classes:[c,{...c,id:'pm',mode:'homework',startTime:'19:00',lessonNotes:{}},{...c,id:'peer',studentId:'two',lessonNotes:{}}],
    hiddenExams:['omit'],examEvents:[{id:'exam1',school:'测试中学',grade:'九年级',subject:'数学',type:'期末考',start:day(20),end:day(22),source:'PRIVATE'},
      {id:'omit',school:'测试中学',type:'PRIVATE',start:day(5),end:day(5)}],
    __personalSync:{id:'PRIVATE'},learning:{notes:[{title:'PRIVATE'}]}
  };
}
async function selectFile(a,data,key='lrLinkFile'){
  const f=a.$('#'+key);
  Object.defineProperty(f,'files',{value:[{text:async()=>JSON.stringify(data)}],configurable:true});
  f.dispatchEvent(new a.w.Event('change',{bubbles:true}));await tick();
}
async function attach(a,source){
  a.click('link');await selectFile(a,source);await a.submit();
}
test('只接收教学字段，导入前预览，取消不写入，同日课次与考试数正确',async t=>{
  const a=app(t,{mode:'mine'}),s=dataFor(a),{w,click,page,$}=a;
  w.localStorage.setItem('teacherScheduleData','unchanged');
  click('link');await selectFile(a,s);assert.match($('#lrDialog').textContent,/整份课表/);
  assert.equal(w.localStorage.getItem(w.api.key),null);click('cancel');
  assert.equal(a.data.students.length,0);
  await attach(a,s);
  assert.doesNotMatch(w.localStorage.getItem(w.api.key),/PRIVATE|teacher|packages|__personalSync|unitPrice|hourlyRate/);
  assert.equal(w.localStorage.getItem('teacherScheduleData'),'unchanged');
  assert.match(page(),/分步证明/);assert.match(page(),/期末考/);assert.match(page(),/考前还有 2 节/);
  assert.equal($('#lrSlot').value,'am');
  assert.equal(a.book.notes.length,0);
  assert.equal(a.data.classes.length,3);
  assert.equal(a.data.examEvents.length,1);
  const snapshot=JSON.stringify(s);await attach(a,s);assert.equal(JSON.stringify(s),snapshot);
  assert.equal(a.data.students.length,2);assert.equal(a.data.classes.length,3);
});
test('独立建档后可人工对应，绝不按同名合并，不准两人绑定同一档案',async t=>{
  const a=app(t,{mode:'mine'}),{click,input,submit,$}=a,s=dataFor(a);
  click('student');input('name','同学甲');await submit();
  click('jot');input('observation','已有观察');await submit();
  const id=a.data.students[0].id;s.students[1].name='同学甲';
  click('link');await selectFile(a,s);
  assert.equal(a.field('bind0').value,'');assert.equal(a.field('bind1').value,'');
  input('bind0',id);input('bind1',id);await submit(/只能与一位/);
  assert.equal(a.data.students.length,1);input('bind1','');await submit();
  assert.equal(a.data.students.length,2);assert.equal(a.data.students[0].sourceId,'one');assert.equal(a.book.notes[0].sid,id);
  assert.equal(a.data.classes[0].studentId,id);assert.notEqual(a.data.classes[2].studentId,id);
  assert.notEqual($('#lrPerson').options[0].textContent,$('#lrPerson').options[1].textContent);
});
test('调课跟随原课次，跨日再改时同堂同学、固定日期和附件保持独立',async t=>{
  const a=app(t,{mode:'mine'}),s=dataFor(a),{click,input,submit,w}=a,f=fileFixture(a);
  const {today,dayPlus,dueFor}=w.api,d=today(),next=dayPlus(d,1);
  await attach(a,s);click('board');await f.upload();input('observation','课堂反馈');input('privateNote','私记');
  input('content','板书共用');input('peer0',true);input('plan','独立再试');await submit();
  const file=a.book.notes[0].files[0].id;
  assert.equal(f.db.size,2);assert.equal(a.book.notes[1].privateNote,undefined);assert.equal(a.book.notes[1].observation,undefined);
  click('assign');input('title','重做第三题');await submit();
  const due=()=>dueFor(a.book.tasks[0],a.book.tasks[0].sid,a.book.tasks[0]);
  assert.equal(due(),dayPlus(d,14));
  const c=s.classes[0];c.skipDates.push({date:d,reason:'调课'});
  s.classes.push({...c,type:'once',date:next,id:'moved',startTime:'13:20',rescheduledFrom:{classId:c.id,date:d},skipDates:[]});
  await attach(a,s);
  assert.equal(a.book.notes[0].date,next);assert.equal(a.book.notes[0].cid,'moved');
  assert.equal(a.book.tasks[0].cid,'moved');assert.equal(a.book.tasks[0].time,'13:20');
  assert.equal(a.book.notes[1].date,d);assert.equal(a.book.notes[1].cid,'peer');
  s.classes.at(-1).date=dayPlus(d,2);s.classes.at(-1).startTime='15:40';await attach(a,s);
  assert.equal(a.book.notes[0].date,dayPlus(d,2));assert.equal(a.book.notes[0].time,'15:40');
  assert.equal(a.book.notes[0].files[0].id,file);assert.equal(f.db.size,2);assert.equal(due(),dayPlus(d,14));
  c.skipDates.shift();await attach(a,s);assert.equal(due(),dayPlus(d,7));
  click('link');click('unlink');assert.equal(a.data.classes.length,0);assert.equal(a.data.students.length,2);
  assert.equal(due(),'');assert.equal(a.book.notes.length,2);assert.ok(f.db.has(file));
});
test('单个学生入口只更新一人，打开指定自习，重复打开不改写，整表停排保留历史',async t=>{
  const a=app(t,{mode:'mine'}),{click,input,submit,w,$}=a,s=dataFor(a);
  await attach(a,s);const second=a.data.students[1].id;
  click('roster');click('selectStudent',second);click('jot');input('observation','同学乙的错题');await submit();
  const focus={sid:'one',cid:'pm',date:w.api.today()};
  const snapshot=w.api.teachingSnapshot(s,'one');snapshot.students[0].name='新代号';
  assert.doesNotMatch(JSON.stringify(snapshot),/PRIVATE|同学乙|peer/);
  w.api.previewLink(snapshot,focus);assert.match($('#lrDialog').textContent,/同学甲 → 新代号/);await submit();
  assert.equal($('#lrSlot').value,'pm');assert.equal(a.data.students[1].name,'同学乙');
  const before=JSON.stringify(a.data);
  w.api.previewLink(snapshot,focus);assert.equal(a.d.querySelector('#lrDialog'),null);assert.equal(JSON.stringify(a.data),before);
  assert.throws(()=>w.api.previewLink(snapshot,{...focus,cid:'peer'}),/课次/);
  await attach(a,snapshot);
  assert.ok(a.data.students.find(x=>x.id===second).inactive);assert.equal(a.data.classes.length,2);
  assert.equal(a.book.notes[0].observation,'同学乙的错题');assert.equal(a.book.notes[0].sid,second);
  const f=fileFixture(a),full=await f.exportFull();assert.equal(full.format,'math-learning-v1');
  await f.restore(full);assert.ok(a.data.students.find(x=>x.id===second).inactive);
  await attach(a,s);assert.ok(!a.data.students.find(x=>x.id===second).inactive);assert.equal(a.data.students.length,2);
});
test('2.8 完整备份单独迁移，照片可恢复，旧课表里的收费、账号与家长信息均不导入',async t=>{
  const a=app(t),f=fileFixture(a);a.click('board');await f.upload();await a.submit();
  const old=await f.exportFull();old.format='math-schedule-v1';
  Object.assign(old.data,{packages:[{phone:'PRIVATE'}],teacher:{name:'PRIVATE'},__personalSync:{id:'PRIVATE'}});
  old.data.students[0].parentName='PRIVATE';old.data.students[0].phone='PRIVATE';old.data.students[0].hourlyRate='PRIVATE';
  a.click('switch');a.click('manage');await f.restore(old);
  assert.equal(a.book.notes.length,old.data.learning.notes.length);assert.ok(f.db.has(a.book.notes.at(-1).files[0].id));
  assert.doesNotMatch(JSON.stringify(a.data),/PRIVATE|phone|hourlyRate|__personalSync/);
  a.click('page','stats');a.click('exportOne');await tick();
  for(let i=0;i<15&&a.downloads.length<2;i++)await tick();
  const one=await new Promise(resolve=>{const r=new a.w.FileReader();r.onload=()=>resolve(r.result);r.readAsText(a.downloads.at(-1).file)});
  assert.doesNotMatch(one,/小川|安安|unitPrice|PRIVATE/);
});
test('有误的课表、单人档案与旧窗口均不能覆盖学情',async t=>{
  const a=app(t,{mode:'mine'}),s=dataFor(a);await attach(a,s);
  const before=JSON.stringify(a.data);
  for(const alter of [v=>v.classes.push(v.classes[0]),v=>v.classes[0].studentId='xx',v=>v.classes[0].startTime='25:00',v=>v.classes[0].skipDates=['2026-09-31'],v=>v.students[0].id='two',v=>v.format='math-student-v1']){
    const bad=structuredClone(s);alter(bad);
    a.click('link');await selectFile(a,bad);assert.equal(a.$('#lrError').hidden,false);a.click('cancel');
    assert.equal(JSON.stringify(a.data),before);
  }
  a.click('link');await selectFile(a,s);
  a.w.localStorage.setItem(a.w.api.key,'other-tab');await a.submit(/其他窗口/);assert.equal(JSON.stringify(a.data),before);
});
test('课表窗口带入指定学生、课次及日期，拒绝错误来源，链接中不含个人资料',async t=>{
  const {connect}=await import('../connect.mjs');
  const source=`<script>
function showExportActions(classId, dateStr) {
  const editNote = document.getElementById('editLessonNote');
}
</script>
        <div class="lesson-note-header"><strong>本节上课内容</strong>
          <button type="button" class="btn student-add-class no-print" onclick="addStudentClass()"
        <button class="btn btn-outline" onclick="exportData()">`;
  const linked=connect(source);
  assert.equal(connect(linked),linked);
  const sender=linked.split('<script>')[1].split('</script>')[0];
  const {MessageChannel}=require('node:worker_threads');
  const vm=require('node:vm');
  const a=app(t,{mode:'mine'}),s=dataFor(a),saved=JSON.stringify(s);
  const d=a.w.api.today();
  const child={},events=new Map();let url;
  const host={
    open:target=>{url=new URL(target);return child},
    addEventListener:(k,cb)=>events.set(k,cb),
    removeEventListener:(k,cb)=>{if(events.get(k)===cb)events.delete(k)}
  };
  const ctx=vm.createContext({window:host,crypto:globalThis.crypto,location:{href:'https://testing.invalid/local/schedule.html',protocol:'https:',origin:'https://testing.invalid'},
    URL,state:s,studentExams:()=>[],getTodayStr:()=>d,showToast:assert.fail,showAlert:assert.fail,setTimeout,clearTimeout});
  vm.runInContext(sender,ctx);
  ctx.openMathLearning('one','pm',d);
  assert.match(url.hash,/^#schedule=[0-9a-f]{32}$/);assert.equal(url.search,'');assert.equal(decodeURIComponent(url.pathname),'/local/数学学情/数学学情.html');
  const ticket=url.hash.split('=')[1];
  const fake={source:child,origin:ctx.location.origin,data:{type:'math-schedule.ready.v1',ticket},ports:[{postMessage:assert.fail,close:assert.fail}]};
  const callback=events.get('message');callback({...fake,source:{}});
  callback({...fake,origin:'https://other.invalid'});callback({...fake,data:{...fake.data,ticket:'unknown'}});
  assert.ok(events.has('message'));
  a.w.MessageChannel=MessageChannel;
  a.w.opener={postMessage:(data,origin,ports)=>{
    assert.equal(origin,ctx.location.origin);assert.equal(data.ticket,ticket);
    callback({...fake,data,ports});
  }};
  a.w.api.receiveLink(ticket);
  for(let i=0;i<60&&!a.d.querySelector('#lrDialog');i++)await tick();
  assert.ok(!events.has('message'));
  assert.match(a.$('#lrDialog').textContent,/同学甲/);
  assert.doesNotMatch(a.$('#lrDialog').textContent,/同学乙/);
  assert.equal(a.data.students.length,0);
  await a.submit();
  assert.equal(a.data.students.length,1);assert.equal(a.$('#lrSlot').value,'pm');
  assert.equal(a.$('#lrDate').value,d);assert.equal(a.w.api.ui.page,'lesson');
  assert.doesNotMatch(JSON.stringify(a.data),/PRIVATE|同学乙/);
  a.click('lesson');a.input('observation','自习观察');await a.submit();assert.equal(JSON.stringify(s),saved);
  assert.equal(a.w.localStorage.getItem('aweek.math.learning.v1.mode'),'mine');
});
