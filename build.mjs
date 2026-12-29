import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {Script} from 'node:vm';
const read=name=>readFileSync(new URL('src/'+name,import.meta.url),'utf8');
const sources=['calendar','core','bank','variants','storage','ui','files','capture','records','work','paper','agenda','actions','projection','schedule','link','app'];
function build(kind,file){
  const demo=kind==='demo',online=kind==='online';
  const parts=demo?['demo',...sources]:online?['online',...sources]:sources;
  const js='"use strict";\nconst PUBLIC_DEMO='+demo+', ONLINE='+online+';\n'+parts.map(name=>read(name+'.js')).join('\n');
  new Script(js);
  if(/<\/script/i.test(js))throw Error('脚本中出现 HTML 结束标签');
  let page=read('app.html').replace('/* styles */',()=>['learning','app','mobile'].map(name=>read(name+'.css')).join('\n')).replace('/* scripts */',()=>js);
  if(demo)page=page.replace('<title>数学学情</title>','<title>数学学情 · 在线演示</title>').replaceAll('aweek.math.learning.v1.', 'io.github.aweekjyz.math-learning.demo.v1.');
  if(online)page=page.replace('name="referrer" content="no-referrer"','name="referrer" content="same-origin"').replace("connect-src 'none'","connect-src 'self'").replace("form-action 'none'","form-action 'self'")
    .replace('</head>','<meta name="lr-owner" content="__LR_OWNER__"><meta name="lr-account" content="__LR_ACCOUNT__"></head>');
  if(/<script [^>]*src|<link [^>]*stylesheet|__PILOT_|teacherScheduleData|function renderIncome|function saveReschedule/.test(page))throw Error('检测到外部依赖或课表代码');
  if(!online&&/\/api\/learning|__LR_OWNER__/.test(page))throw Error('离线页面包含同步接口');
  writeFileSync(new URL(file,import.meta.url),page);
  console.log(file,Buffer.byteLength(page),'bytes');
}
mkdirSync(new URL('docs/',import.meta.url),{recursive:true});
build('offline','数学学情.html');
build('demo','docs/index.html');
writeFileSync(new URL('docs/.nojekyll',import.meta.url),'');
if(process.argv.includes('--server')){
  mkdirSync(new URL('dist/public/',import.meta.url),{recursive:true});
  build('online','dist/public/learning.html');
  writeFileSync(new URL('dist/learning-projection.mjs',import.meta.url),read('projection.js')+'\nexport {teachingSnapshot};\n');
  writeFileSync(new URL('dist/learning.mjs',import.meta.url),readFileSync(new URL('server/learning.mjs',import.meta.url)));
}
