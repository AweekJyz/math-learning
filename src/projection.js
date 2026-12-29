// Read-only bridge format. Explicit fields only, including inside nested structures.
function teachingSnapshot(data,single=''){
  const fields=(row,keys)=>Object.fromEntries(keys.filter(k=>row[k]!=null&&typeof row[k]!=='object').map(k=>[k,row[k]]));
  const hidden=new Set(data.hiddenExams||[]);
  const students=data.students.filter(s=>!single||s.id===single).map(s=>fields(s,['id','name','school','grade']));
  const classes=data.classes.filter(c=>!single||c.studentId===single).map(c=>{
    const lesson=fields(c,['id','studentId','subject','type','mode','isTrial','date','dayOfWeek','startDate','endDate','startTime','duration','notes']);
    if(c.skipDates!=null)lesson.skipDates=c.skipDates.map(x=>typeof x==='string'?x:x.date);
    if(c.rescheduledFrom)lesson.rescheduledFrom=fields(c.rescheduledFrom,['classId','date']);
    if(c.lessonNotes)lesson.lessonNotes=Object.fromEntries(Object.entries(c.lessonNotes).filter(([k,v])=>/^\d{4}-\d{2}-\d{2}$/.test(k)&&typeof v==='string'));
    return lesson;
  });
  const examEvents=(data.examEvents||[]).filter(x=>!hidden.has(x.id)).map(x=>fields(x,['id','school','grade','type','subject','start','end','tentative']));
  return {students,classes,examEvents};
}
