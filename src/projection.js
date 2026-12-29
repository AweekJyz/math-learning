// Keep this boundary small even when importing a full backup from an older timetable.
function lessonText(value){
  if(typeof value!=='string')return '';
  return value.split(/\r?\n/).filter(line=>!/(?:[￥¥$]|(?:\d+(?:\.\d+)?)\s*(?:元|块钱|RMB|CNY)|学费|课费|课时费|课包|金额|续费|付费|费用|已付|未付|应付|已收|应收|待收|结清|收讫|欠款|定金|尾款|预付|预收|到账|退款|打款|课酬|报酬|报价|收费|打折|[每一单]\s*(?:次|节|课时)\s*[:：]?\s*\d{2,}|(?:还剩|余)\s*\d+\s*(?:课时|节课)|\b(?:price|balance|paid|payment|billing|fee|amount)\b|充[值钱]|收[费款]|缴费|交费|欠费|补费|余额|账单|折扣|付款|支付|单价|时薪|结算|转账|退费|赠课|优惠|家长电话|1[3-9]\d{9})/i.test(line)).join('\n').trim();
}
function teachingSnapshot(data,single=''){
  const fields=(r,keys)=>Object.fromEntries(keys.filter(k=>['string','number','boolean'].includes(typeof r[k])).map(k=>[k,r[k]]));
  const students=data.students.filter(s=>!single||s.id===single).map(s=>fields(s,['id','name','school','grade']));
  const validDate=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d);
  const classes=data.classes.filter(c=>!single||c.studentId===single).map(c=>{
    const row=fields(c,['id','studentId','subject','type','mode','isTrial','date','dayOfWeek','startDate','endDate','startTime','duration']);
    if(typeof row.subject==='string')row.subject=lessonText(row.subject)||'上课';
    if(c.notes!=null)row.notes=lessonText(c.notes);
    if(c.skipDates!=null)row.skipDates=c.skipDates.map(x=>typeof x==='string'?x:x.date);
    if(c.rescheduledFrom)row.rescheduledFrom=fields(c.rescheduledFrom,['classId','date']);
    if(c.lessonNotes)row.lessonNotes=Object.fromEntries(Object.entries(c.lessonNotes).filter(([k,v])=>validDate(k)&&typeof v==='string').map(([k,v])=>[k,lessonText(v)]));
    const leave=(c.skipDates||[]).filter(x=>typeof x==='object'&&x.reason==='请假').map(x=>x.date);
    for(const key of ['leaveDates','attendedDates']){
      const dates=[...new Set([...(Array.isArray(c[key])?c[key]:[]),...(key==='leaveDates'?leave:[])].filter(validDate))];
      if(dates.length)row[key]=dates.sort();
    }
    return row;
  });
  return {students,classes};
}
