// Across the roster, without moving an assessment into another student's records.
function agenda(){
  const now=today(),out=[];
  for(const t of book().tasks){
    const due=dueFor(t,t.sid,t);
    if(t.stage==='received'||t.stage==='fix'||t.stage==='sent'&&due&&due<=now)
      out.push({type:'task',sid:t.sid,id:t.id,label:t.stage==='sent'?(due<now?'逾期未交':'今天收取'):phases[t.stage],
        title:t.title,date:t.stage==='sent'?due:t.submitted||t.date,rank:t.stage==='received'?0:2});
  }
  for(const s of state.students){
    for(const x of pending(s.id))if(x.due&&x.due<=now)
      out.push({type:'review',sid:s.id,id:x.entry.id,label:x.due<now?'复测逾期':'今天复测',title:x.plan,date:x.due,rank:1});
  }
  return out.sort((a,b)=>a.rank-b.rank||a.date.localeCompare(b.date));
}
function openAgenda(){
  const list=agenda();
  modal('所有学生 · 教学待办',muted('按待批改、复测、订正和收取排列。点开任务后会切到对应学生。')+
    (list.length?list.map(t=>'<div class="lr-row"><div>'+line('<strong>'+e(studentLabel(getStudent(t.sid)))+'</strong>',chip(t.label,t.rank===1?'solo':'help'),'<small>'+e(labelDay(t.date))+'</small>')+
      '<p>'+e(t.title)+'</p></div>'+btn(t.type==='task'?'看作业':'复测','openAgenda',t.type+'|'+t.sid+'|'+t.id,'small')+'</div>').join(''):nothing('目前没有到期的作业和复测。')));
}
