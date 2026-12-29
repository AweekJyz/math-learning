// Pure calendar helpers. Weekdays run from Monday (1) through Sunday (7).
const DAY_NAMES=['','周一','周二','周三','周四','周五','周六','周日'];
const GRADE_ORDER=['初一','初二','初三','高一','高二','高三'];
const getStudent=id=>state.students.find(x=>x.id===id);
const pad=n=>String(n).padStart(2,'0');
const scheduleDateKey=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const getTodayStr=()=>scheduleDateKey(new Date());
const localDate=d=>new Date(d+'T12:00:00');
const getDowFromDateStr=d=>localDate(d).getDay()||7;
const validExamDate=d=>typeof d==='string'&&/^(19|20|21)\d\d-\d\d-\d\d$/.test(d)&&scheduleDateKey(localDate(d))===d;
const formatDateShort=d=>d?Number(d.slice(5,7))+'/'+Number(d.slice(8)):'';
const formatDate=d=>d?d.slice(0,4)+'年'+Number(d.slice(5,7))+'月'+Number(d.slice(8))+'日':'';
function shiftDay(date,n){
  const d=localDate(date);
  d.setDate(d.getDate()+n);
  return Number.isFinite(d.getTime())&&d.getFullYear()<10000?scheduleDateKey(d):'';
}
function courseText(value){
  const chars={'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'};
  return String(value??'').replace(/[&<>"']/g,c=>chars[c]);
}
function getEndTime(start,duration){
  const [h,m]=start.split(':').map(Number),total=h*60+m+duration;
  return pad(Math.floor(total/60))+':'+pad(total%60);
}
const isTutoringClass=cls=>cls?.mode!=='homework';
function scheduleSubject(cls){
  const subject=cls.subject.trim();
  if(cls.isTrial)return subject?'试听 · '+subject:'试听';
  if(isTutoringClass(cls))return subject||'上课';
  if(!subject||['写作业','作业','作业/自习','作业自习','自习'].includes(subject.replace(/\s/g,'')))return '晚自习';
  return subject.includes('晚自习')?subject:'晚自习 · '+subject;
}
const courseNote=(c,d)=>c.lessonNotes?.[d]??c.notes??'';
function isClassOnDate(c,d){
  if(!d||c.skipDates?.some(v=>(v.date||v)===d))return false;
  if(c.type==='once')return c.date===d;
  return c.dayOfWeek===getDowFromDateStr(d)&&(!c.startDate||d>=c.startDate)&&(!c.endDate||d<=c.endDate);
}
function nextClassDate(c,from){
  if(!from)return '';
  if(c.type==='once')return c.date>=from&&isClassOnDate(c,c.date)?c.date:'';
  const start=c.startDate>from?c.startDate:from;
  let d=dayPlus(start,(c.dayOfWeek-getDowFromDateStr(start)+7)%7);
  while(d&&(!c.endDate||d<=c.endDate)){
    if(isClassOnDate(c,d))return d;
    d=dayPlus(d,7);
  }
  return '';
}
const compareOccurrences=(a,b)=>a.date.localeCompare(b.date)||a.cls.startTime.localeCompare(b.cls.startTime);
function countLessons(classes,start,end){
  let count=0;
  for(const c of classes){
    for(let d=nextClassDate(c,start);d&&d<=end;d=c.type==='once'?'':nextClassDate(c,dayPlus(d,7)))count++;
  }
  return count;
}
const examGrade=g=>({七年级:'初一',八年级:'初二',九年级:'初三'})[g]||g;
function examSchool(school){
  const name=String(school||'').replace(/\s+/g,'').replace(/^福建省/,'');
  if(/^(福州(市)?)?(第?十九中(学)?|19中)$/.test(name))return '福州十九中';
  if(/^(福州(市)?)?屏东(中学)?(屏北校区|本部)?$/.test(name))return '福州屏东中学';
  if(/^(福州(市)?)?(第?一中(学)?|1中)$/.test(name))return '福州一中';
  return name;
}
function studentExams(id){
  const s=getStudent(id);
  return (s.exams||state.examEvents).filter(x=>{
    if(x.school!=='福州市'&&examSchool(s.school)!==examSchool(x.school))return false;
    if(!x.grade||x.grade==='全校')return true;
    if(x.grade==='初中')return /^初/.test(examGrade(s.grade));
    return examGrade(x.grade)===examGrade(s.grade);
  }).sort((a,b)=>a.start.localeCompare(b.start));
}
function makeDemoData(){
  const d=n=>dayPlus(today(),n);
  const students=['a','b','c','d'].map(k=>({id:'demo-student-'+k,name:'小雨',grade:'初二',school:'示例中学'}));
  const weekly=(id,n,startTime,mode='tutoring',duration=90)=>({id,studentId:students[n].id,subject:'数学',mode,
    type:'recurring',startTime,duration,startDate:d(-14),endDate:d(30),dayOfWeek:getDowFromDateStr(d(0))});
  return {students,classes:[weekly('demo-math',0,'09:00'),weekly('demo-physics',2,'16:30'),
    weekly('demo-study',0,'18:30','homework',60),{...weekly('demo-trial',3,'14:30'),type:'once',date:d(0),isTrial:true}]};
}
