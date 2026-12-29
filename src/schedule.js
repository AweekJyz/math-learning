// A timetable refresh never consumes learning records or attachments from the input.
const validClock=t=>typeof t==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(t);
const txt=x=>typeof x==='string';
const optionalText=x=>x==null||txt(x);
const optionalDate=x=>!x||validExamDate(x);
function requireSchedule(ok,message='课表格式不完整，请重新导出 JSON。'){
  if(!ok)throw Error(message);
}
function checkExams(exams){
  requireSchedule(unique(exams,x=>txt(x.school)&&x.school.trim()&&txt(x.type)&&x.type.trim()&&
    validExamDate(x.start)&&validExamDate(x.end)&&x.start<=x.end&&optionalText(x.grade)&&optionalText(x.subject)),'校历中存在无效的学校、考试或日期。');
}
function scheduleInput(raw){
  requireSchedule(Array.isArray(raw?.students)&&Array.isArray(raw.classes));
  let input;
  try{input=teachingSnapshot(raw)}catch{throw Error('课表内容不完整，请检查排课、请假和校历。')}
  requireSchedule(unique(input.students,s=>txt(s.name)&&s.name.trim()&&optionalText(s.grade)&&optionalText(s.school)),'学生编号重复或学生资料不完整。');
  const ids=new Set(input.students.map(s=>s.id));
  requireSchedule(unique(input.classes,c=>ids.has(c.studentId)&&txt(c.subject)&&validClock(c.startTime)&&Number.isFinite(c.duration)&&c.duration>0&&c.duration<=1440&&
    optionalDate(c.date)&&optionalDate(c.startDate)&&optionalDate(c.endDate)&&(!c.startDate||!c.endDate||c.startDate<=c.endDate)&&
    (c.type==='once'?validExamDate(c.date):Number.isInteger(c.dayOfWeek)&&c.dayOfWeek>=1&&c.dayOfWeek<=7)&&
    [c.attendedDates,c.leaveDates].every(arr=>!arr||arr.every(validExamDate))&&optionalText(c.notes)&&optionalText(c.mode)&&(!c.skipDates||c.skipDates.every(validExamDate))&&
    Object.keys(c.lessonNotes||{}).every(validExamDate)&&
    (!c.rescheduledFrom||c.type==='once'&&safeId(c.rescheduledFrom.classId)&&validExamDate(c.rescheduledFrom.date))),
    '有课次的学生、日期、时间或编号无效。原有学情已保留。');
  input.examEvents=[];
  return input;
}
function ownExam(row){
  const {id,school,grade,type,subject,start,end,tentative}=row;
  return {id,school,grade,type,subject,start,end,tentative};
}
function restoreSnapshot(raw,legacy){
  const next=scheduleInput(raw),sources=new Set();
  if(!legacy&&Array.isArray(raw.examEvents)){checkExams(raw.examEvents);next.examEvents=raw.examEvents.map(ownExam)}
  next.students.forEach((s,i)=>{
    const old=raw.students[i];
    const sourceId=legacy?s.id:old.sourceId;
    if(sourceId){
      requireSchedule(safeId(sourceId)&&!sources.has(sourceId),'备份中有重复的学生关联。');
      sources.add(sourceId);s.sourceId=sourceId;
      if(!legacy&&old.inactive===true)s.inactive=true;
      if(!legacy&&old.exams){
        s.exams=old.exams.map(ownExam);
        checkExams(s.exams);
      }
    }
  });
  next.learning=raw.learning;
  if(legacy||sources.size)next.updatedAt=!legacy&&Number.isSafeInteger(raw.updatedAt)?raw.updatedAt:Date.now();
  return next;
}
function slotInfo(c){return {subject:c.subject,mode:isTutoringClass(c)?'tutoring':'homework'}}
const slotKey=(sid,cid,date)=>[sid,cid,date].join('|');
function followMoves(old,next,affected=null){
  const before=new Map(old.classes.map(c=>[c.id,c])),after=new Map(next.classes.map(c=>[c.id,c]));
  const moves=new Map();
  for(const c of next.classes){
    const from=c.rescheduledFrom;
    if(!from)continue;
    const k=slotKey(c.studentId,from.classId,from.date);
    requireSchedule(!moves.has(k),'同一个课次有多个调课去向，请先在课表核对。');
    moves.set(k,c);
  }
  let count=0;
  for(const row of [...next.learning.notes,...next.learning.tasks]){
    if(!row.cid||(affected&&!affected.has(row.sid)))continue;
    const source=before.get(row.cid);
    if(source?.studentId===row.sid)row.slot=slotInfo(source);
    const key=slotKey(row.sid,row.cid,row.date);
    const c=moves.get(key)||after.get(row.cid);
    if(c?.studentId!==row.sid)continue;
    if(c.type==='once'){
      if(row.cid!==c.id||row.date!==c.date||row.time!==c.startTime)count++;
      row.cid=c.id;row.date=c.date;row.time=c.startTime;
    }else if(isClassOnDate(c,row.date)&&row.time!==c.startTime){
      count++;row.time=c.startTime;
    }
    row.slot=slotInfo(c);
  }
  const seen=new Set();
  for(const n of next.learning.notes.filter(n=>n.kind==='课堂'&&n.cid)){
    const k=slotKey(n.sid,n.cid,n.date);
    requireSchedule(!seen.has(k),'调课后同一节课会出现两份课堂档案。请先核对，当前学情未变。');
    seen.add(k);
  }
  return count;
}
function prepareLink(input,selection={},focus=null){
  // One student from a class shortcut, or the complete roster from a timetable export.
  const single=!!focus?.sid;
  if(single){
    requireSchedule(input.students.length===1&&input.students[0].id===focus.sid,'学生与课表入口不一致。');
    if(focus.cid||focus.date)requireSchedule(validExamDate(focus.date)&&input.classes.some(c=>c.id===focus.cid&&isClassOnDate(c,focus.date)),'原课次已变化，请在课表重新选择。');
  }
  const next=structuredClone(state);
  const prior=new Map(next.students.filter(s=>s.sourceId).map(s=>[s.sourceId,s]));
  const used=new Set(),mapping=new Map();
  const changes={added:0,matched:0,inactive:0,renames:[],moved:0};
  for(const [i,s] of input.students.entries()){
    const bind=selection['bind'+i];
    let target=prior.get(s.id);
    if(!target&&bind){
      target=next.students.find(v=>v.id===bind&&!v.sourceId);
      requireSchedule(target&&!used.has(bind),'每个已有档案只能与一位课表学生关联。');
      changes.matched++;
    }
    if(!target){
      target={id:uid()};next.students.push(target);changes.added++;
    }
    if(target.name&&s.name!==target.name)changes.renames.push(target.name+' → '+s.name);
    Object.assign(target,{sourceId:s.id,name:s.name,school:s.school||'',grade:s.grade||''});
    delete target.inactive;

    mapping.set(s.id,target.id);used.add(target.id);
  }
  if(!single){
    for(const s of prior.values())if(!used.has(s.id)&&!s.inactive){s.inactive=true;changes.inactive++}

  }
  next.classes=next.classes.filter(c=>!used.has(c.studentId)&&(single||!next.students.some(s=>s.id===c.studentId&&s.sourceId)));
  const incoming=input.classes.map(c=>({...c,studentId:mapping.get(c.studentId)}));
  next.classes.push(...incoming);
  requireSchedule(new Set(next.classes.map(c=>c.id)).size===next.classes.length,'课次编号与另一位学生冲突，已取消更新。请核对课表来源。');
  const incomingIds=new Map(incoming.map(c=>[c.id,c.studentId]));
  for(const c of state.classes){
    if(incomingIds.has(c.id))requireSchedule(incomingIds.get(c.id)===c.studentId,'有课次更换了学生，请先核对所属人。学情不会转给另一位学生。');
  }
  changes.moved=followMoves(state,next,single?used:null);
  next.updatedAt=Date.now();
  return {next,changes,selected:mapping.get(focus?.sid||input.students[0]?.id)};
}
