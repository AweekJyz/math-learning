// Learning owns its records. Courses are read-only references from an optional timetable.
const today = () => getTodayStr();
const dayPlus = (date,n) => shiftDay(date,n);
const uid = () => globalThis.crypto?.randomUUID?.() || 'lx'+Date.now().toString(36)+Math.random().toString(36).slice(2);
const evNames = {solo:'独立完成',help:'提示后完成',stuck:'仍有困难',check:'待核实'};
const phases = {sent:'待交',received:'待批改',fix:'待订正',done:'已批改'};
const kinds = ['课堂','随手记','学生口述','作业错题','学校进度','晚自习','考试'];
const e = value => courseText(value);
const safeId = value => typeof value==='string' && /^[a-zA-Z0-9_-]{1,100}$/.test(value);
const clean = s => String(s||'').trim();
const byRecent = (a,b)=>b.date.localeCompare(a.date)||(b.time||'').localeCompare(a.time||'')||(b.stamp||0)-(a.stamp||0);
const shortDate = d=>d?formatDateShort(d)+' '+DAY_NAMES[getDowFromDateStr(d)]:'日期待定';
const labelDay = d=>d===today()?'今天':d===dayPlus(today(),1)?'明天':d===dayPlus(today(),-1)?'昨天':shortDate(d);
const nameOf = sid => getStudent(sid)?.name || '已移除学生';
const emptyBook = () => ({version:1,notes:[],tasks:[],profiles:[],schools:[],questions:[],drafts:[]});
const book = () => state.learning || emptyBook();
const ui = {sid:'',page:'lesson',date:'',cid:'',mode:'all',all:false,skill:'',query:'',picker:'',filters:{},onlyDay:false};
const student = ()=>getStudent(ui.sid);
const schoolKey = s=> s?.school?.trim() && s?.grade ? JSON.stringify([s.school.trim(),examGrade(s.grade)]) : '';
const profile = sid=>book().profiles.find(p=>p.sid===sid)||{};
const scope = s=>book().schools.find(x=>x.key===schoolKey(s))||{};
const notes = sid => book().notes.filter(n=>n.sid===sid).sort(byRecent);
const tasks = sid => book().tasks.filter(t=>!sid||t.sid===sid).sort(byRecent);
const course = cid=>state.classes.find(c=>c.id===cid);
const forSlot = (obj,cid,d)=>obj.cid===cid && obj.date===d;
const onDay = (sid,d)=>state.classes.filter(c=>c.studentId===sid && isClassOnDate(c,d)).sort((a,b)=>a.startTime.localeCompare(b.startTime));
function nextSlot(sid,d,after='',source=null){
  const choices=[];
  for(const c of state.classes.filter(c=>c.studentId===sid && (!source||(c.subject===source.subject && isTutoringClass(c)===isTutoringClass(source))))){
    const next=nextClassDate(c,after && c.startTime>after?d:dayPlus(d,1));
    if(next) choices.push({cls:c,date:next});
  }
  return choices.sort(compareOccurrences)[0];
}
function dueFor(item,sid,source) {
  if (item.due) return item.due;
  if (item.when==='next') {
    const cls=course(source.cid);
    const like=cls?.studentId===sid?cls:source.slot;
    if(source.cid && !like)return '';
    return nextSlot(sid,item.date||source.date,item.date&&item.date!==source.date?'':source.time||'',like)?.date||'';
  }
  return '';
}
function scheduled(sid,date,cid){
  const cls=course(cid);
  return cls && cls.studentId===sid && isClassOnDate(cls,date) ? cls:null;
}
function erase(data,sid) {
  if(!data.learning)return;
  for(const k of ['notes','tasks','profiles','drafts']) data.learning[k]=data.learning[k].filter(x=>x.sid!==sid);
}
function allAssets(data){
  const b=data.learning;
  if(!b)return [];
  // Each paper keeps the exact version of its figures when assigned, even after edits in the bank.
  return [...b.notes,...b.tasks,...b.questions,...b.tasks.flatMap(t=>t.items),...b.drafts.flatMap(d=>d.items)].flatMap(x=>x.files||[]);
}
function events(sid){
  const out=[];
  function add(parent,entry,type) {
    if(!entry.skill && !entry.plan && (!entry.result||entry.result==='check') && !entry.checks?.length) return;
    const last=entry.checks?.at(-1);
    const frozen=last||entry;
    const src=last||(entry.date&&type==='task'?entry:parent);
    out.push({parent,entry,type,sid,skill:entry.skill||parent.skill||parent.title||'未分类',
      result:frozen.result||'check',plan:frozen.plan||'',due:dueFor(frozen,sid,parent),
      date:src.date,time:src.time,stamp:src.stamp||parent.stamp||0,checks:entry.checks||[],
      fact:last?.fact||entry.fact||entry.observation||'',source:parent.title||parent.kind});
  }
  for(const n of notes(sid)) add(n,n,'note');
  for(const t of tasks(sid)) for(const m of t.marks||[]) add(t,m,'task');
  return out.sort(byRecent);
}
function pending(sid){
  return events(sid).filter(x=>x.plan).sort((a,b)=>(a.due||'9999').localeCompare(b.due||'9999')||byRecent(a,b));
}
function abilities(sid) {
  const map=new Map();
  for(const ev of events(sid)){
    if(!map.has(ev.skill)) map.set(ev.skill,[]);
    map.get(ev.skill).push(ev);
  }
  return [...map.entries()];
}
function currentNote(){
  return notes(ui.sid).find(n=>n.kind==='课堂'&&forSlot(n,ui.cid,ui.date));
}
function context(sid,day,cid){
  ui.sid=sid;
  const first=day?null:nextSlot(sid,dayPlus(today(),-1));
  ui.date=day||first?.date||today();
  ui.cid=scheduled(sid,ui.date,cid)?.id||onDay(sid,ui.date)[0]?.id||'';
  ui.skill='';ui.query='';ui.all=false;ui.mode='all';ui.filters={};ui.picker='';ui.onlyDay=false;
}
function bookEdit(fn,msg){
  const b=structuredClone(book());
  fn(b);
  const prev=state.learning;
  const old=allAssets(state);
  state.learning=b;
  try { saveState(); }
  catch(err){ if(prev) state.learning=prev;else delete state.learning;throw err; }
  cleanup(old,allAssets(state));
  if(msg) showToast(msg);
}
function upsert(list,row){
  const idx=list.findIndex(x=>x.id===row.id);
  if(idx<0) list.push(row);else list[idx]=row;
}
function gradeLevel(grade){
  return ['初一','初二','初三','高一','高二','高三'].indexOf(examGrade(grade));
}
function infer(text){
  const t=clean(text);
  for(const [pattern,value] of [
    [/展开图|正方体|补一格|补法|折成/,'正方体展开图'],
    [/切线|连半径|切点/,'圆的切线证明'],[/二次函数|抛物线|顶点式/,'二次函数'],
    [/一次函数|直线解析式/,'一次函数'],[/方程|去括号|移项/,'一元一次方程'],
    [/同类项|整式/,'整式加减'],[/椭圆|焦距/,'椭圆标准式'],[/数列|公差/,'等差数列'],
    [/相似|比例线段/,'相似三角形'],[/数轴|线段中点/,'数轴与线段']
  ]) if(pattern.test(t))return value;
  return '';
}
function suggestion(skill,result,observation=''){
  if(infer(skill)==='正方体展开图'&&/对齐|错开|正对/.test(observation))return '先判断错开一格是否可行，再动手折叠验证。';
  if(infer(skill)==='一元一次方程'&&/去分母|漏乘/.test(observation))return '给一道有常数项的分式系数方程，观察去分母时有没有漏乘。';
  const a={
    '正方体展开图':['换个位置补一格，找全所有补法，说明怎样排除遗漏。','先试两种错位补法，说出折后哪两面会重叠。'],
    '圆的切线证明':['换一张没画半径的图，独立证明直线与圆相切。','指出切点，先说需要证明哪两条线垂直。'],
    '一元一次方程':['换一道括号前有负号的方程，独立求解并代回验算。','只写去括号的第一步，逐项说出符号。'],
    '二次函数':['换一个开口方向，独立配方并解释最值。','在配方的等式两边找一找，补了多少、又减了多少。'],
    '椭圆标准式':['换一个长轴方向，化成标准式后再标焦点。','先把常数项化成 1，再比较两个分母。']
  }[infer(skill)];
  if(a)return a[result==='stuck'||result==='check'?1:0];
  return skill?'换一道「'+skill+'」的新题，不给提示，请学生说出第一步和理由。':'换一道同类题，不提示方法，先听解题理由。';
}
function feedback(n,linked){
  // Deliberately exclude teacher-only notes, predictions and unconfirmed errors.
  const out=[formatDate(n.date)+'的课上，我们学习了'+(n.title||n.skill||'本节内容')+'。'];
  const sentence=s=>s.replace(/[，。！？\s]+$/,'')+'。';
  if(n.observation && n.result!=='check') out.push(sentence(n.observation));
  if(n.independent)out.push(sentence('独立完成的部分是'+n.independent));
  if(n.prompt)out.push(sentence('我提醒了'+n.prompt));
  if(n.after)out.push(sentence('之后，'+n.after));
  for(const t of linked) {
    out.push(sentence('本次作业为'+t.title+(dueFor(t,t.sid,t)?'，请于'+formatDateShort(dueFor(t,t.sid,t))+'前完成':'')));
    for(const m of t.marks||[]) if(m.confirmed && m.result!=='check' && m.fact)
      out.push(sentence(m.number+'，'+m.fact));
  }
  const last=n.checks?.at(-1);
  if(last && last.result!=='check') out.push(sentence('最近一次复测，'+last.fact));
  const plan=(last||n).plan;
  if(plan) out.push(sentence('下次课计划'+plan));
  return out.join('\n');
}
function sample(base){
  const d=n=>dayPlus(today(),n);
  const [a,b,c]=base.students;
  Object.assign(a,{name:'小禾',grade:'初一',school:'示例中学'});
  Object.assign(b,{name:'小川',grade:'初一',school:'示例中学'});
  Object.assign(c,{name:'安安',grade:'初三',school:'实验示例校'});
  base.classes.push({...base.classes[0],id:'demo-peer',studentId:b.id});
  base.classes.find(x=>x.id==='demo-physics').subject='数学';
  base.examEvents=[{id:'exMath',school:a.school,grade:a.grade,type:'期末考',subject:'数学',start:d(16),end:d(16),source:'虚构校历，仅供试用'}];
  const v=base.learning=emptyBook();
  const net='正方体展开图';
  const mk=(id,sid,cid,date,skill,observation,result,plan,more={})=>({id,sid,cid,date:d(date),time:cid==='demo-physics'?'16:30':'09:00',kind:'课堂',title:skill,skill,observation,result,plan,when:plan?'next':'',files:[],checks:[],...more});
  v.notes=[
    mk('lesson1',a.id,'demo-math',-14,net,'能把四个侧面围成一圈。','solo','',{title:'辨认相对面',checks:[{date:d(-12),fact:'换图后能独立指出相对面。',result:'solo',plan:''}]}),
    mk('lesson2',a.id,'demo-math',-7,net,'只画出 1 种补法。提醒沿外圈逐格检查后，找齐了 4 种。','help','换一张图，不提醒检查顺序，看能否找全所有补法。',{title:'找全所有补法',goal:'独立找全，并能解释没有遗漏的原因。',independent:'判断给出的两个位置是否可行',prompt:'沿外圈逐格检查',after:'找到了另外三种补法'}),
    mk('lesson3',b.id,'demo-peer',-7,net,'只接受上下正对的补法，还没有试过错开一格。','stuck','用纸片折一次，再判断错开一格能否成立。',{title:'比较两种补法'}),
    mk('lesson4',c.id,'demo-physics',-7,'圆的切线证明','能说出判定定理。提醒连接圆心与切点后证出了垂直。','help','换一张未画半径的图，看能否主动连接圆心与切点。')
  ];
  v.tasks=[
    {id:'work1',sid:a.id,cid:'demo-math',date:d(-7),time:'09:00',title:'展开图变式练习',mode:'打印作业',when:'next',method:'下次带来',stage:'received',channel:'微信照片',submitted:d(-1),minutes:8,actual:9,items:originals.slice(0,2),files:[],marks:[]},
    {id:'work2',sid:b.id,cid:'demo-peer',date:d(-7),time:'09:00',title:'折叠与相对面',mode:'练习册',detail:'第 36 页第 4、6 题',when:'next',method:'下次带来',stage:'sent',minutes:10,items:[],files:[],marks:[]},
    {id:'work3',sid:c.id,cid:'demo-physics',date:d(-7),time:'16:30',title:'切线证明订正',mode:'打印作业',when:'next',method:'微信提交',stage:'fix',channel:'当面提交',submitted:d(-5),minutes:12,items:[],files:[],marks:[{id:'mark1',number:'第 2 题',skill:'圆的切线证明',result:'help',fact:'写出了判定条件，未连接半径。',guess:'可能还不熟悉辅助线的选择。',confirmed:true,plan:'给出一张旋转后的图，请独立补出辅助线。',when:'next',checks:[]}]}
  ];
  v.schools=[{key:schoolKey(a),school:a.school,grade:a.grade,date:d(-2),text:'几何图形初步 · 展开与折叠',source:'学生口述'}];
  v.profiles=[{sid:a.id,goal:'期末复习，优先检查解题步骤是否完整。',minutes:12,limit:'',range:'几何图形、整式加减与一元一次方程'}];
  return base;
}
