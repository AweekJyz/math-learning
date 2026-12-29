// Optional adapter for a local 2.7 HTML file. Building the learning project never runs this.
import {readFileSync,writeFileSync} from 'node:fs';
import {Script} from 'node:vm';
import {pathToFileURL} from 'node:url';
const projection=readFileSync(new URL('./src/projection.js',import.meta.url),'utf8');
const marker='// math-learning:start';
const end='// math-learning:end';
const adapter=marker+'\n'+projection+String.raw`
function openMathLearning(sid='',cid='',date='') {
  const target=new URL('./数学学情/数学学情.html',location.href);
  const ticket=Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');
  target.hash='schedule='+ticket;
  const child=window.open(target.href,'_blank');
  if(!child){showAlert('请允许打开新窗口，或在数学学情中选择课表 JSON。');return;}
  const timer=setTimeout(()=>{
    window.removeEventListener('message',ready);
    showToast('未接通数学学情，请检查文件位置或改用课表 JSON');
  },12000);
  function ready(event){
    const same=location.protocol==='file:'?['null','file://'].includes(event.origin):event.origin===location.origin;
    if(!same||event.source!==child||event.data?.type!=='math-schedule.ready.v1'||event.data.ticket!==ticket||event.ports.length!==1)return;
    window.removeEventListener('message',ready);clearTimeout(timer);
    const port=event.ports[0];
    try{
      const examEvents=(sid?studentExams(sid):examRecords()).filter(x=>x.end>=getTodayStr());
      const snapshot=teachingSnapshot({students:state.students,classes:state.classes,examEvents},sid);
      port.postMessage({type:'math-schedule.snapshot.v1',snapshot,focus:sid?{sid,cid,date}:null});
    }catch{showToast('无法读取排课，请检查课表或导出 JSON');}
    finally{port.close()}
  }
  window.addEventListener('message',ready);
}
`+end;
export function connect(source){
  let html=source;
  const replace=(token,body)=>{
    if(html.split(token).length!==2)throw Error('无法确定课表接入位置，未写入。'+token.slice(0,45));
    html=html.replace(token,()=>body);
  };
  if(html.includes(marker)){
    const from=html.indexOf(marker),until=html.indexOf(end,from);
    if(until<0)throw Error('旧版接入代码不完整。');
    replace(html.slice(from,until+end.length),adapter);
  }else{
    const insert=(token,body)=>replace(token,body+'\n'+token);
    insert('function showExportActions(classId, dateStr) {',adapter+'\n');
    insert('        <div class="lesson-note-header"><strong>本节上课内容</strong>',
      '        <button type="button" class="btn btn-primary btn-sm no-print" id="openMathLesson" style="margin-bottom:10px">打开数学学情 ↗</button>');
    insert("  const editNote = document.getElementById('editLessonNote');",
      "  const mathLesson = document.getElementById('openMathLesson');\n  if (mathLesson) mathLesson.onclick = () => openMathLearning(cls.studentId, cls.id, noteDay);");
    insert('          <button type="button" class="btn student-add-class no-print" onclick="addStudentClass()"',
      '          <button type="button" class="btn student-add-class no-print" onclick="openMathLearning(selectedStudentId)">查看学情 ↗</button>');
    insert('        <button class="btn btn-outline" onclick="exportData()">',
      '        <button class="btn btn-outline" onclick="openMathLearning()">关联全部学生到数学学情 ↗</button>');
  }
  const js=[...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].find(m=>m[1].includes(marker));
  new Script(js[1]);
  return html;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const [input,dest]=process.argv.slice(2);
  if(!input||!dest)throw Error('用法：node connect.mjs 输入.html 输出.html');
  const source=readFileSync(input,'utf8');
  const linked=connect(source);
  if(linked!==source||dest!==input)writeFileSync(dest,linked);
}
