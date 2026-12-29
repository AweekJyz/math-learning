// The built-in problems are original. All source labels in the UI distinguish them from verified exam questions.
const originals = [];
function problem(id,grade,skill,focus,minutes,stem,answer,hint,diagram='',points=5,method=''){
  originals.push({id,grade,skill,focus,minutes,stem,answer,hint,diagram,points,method,verified:true,source:'原创'});
}
const cube='正方体展开图',eq='一元一次方程',circle='圆的切线证明';
problem('net1','初一',cube,'找全所有补法',4,'图中每个小方格大小相同。在图外补一个与原图共边的方格，使它能折成正方体。请在图中标出所有可补的位置，每次只补一格。','横排 4 格的正上方各可补一格，共 4 处。横排围成侧面，下面已有一面，还缺上面。','四个侧面围好后，缺的是哪一面？','rowDown');
problem('net2','初一',cube,'换图找全补法',4,'在十字形外补一格，使新图能折成正方体。请标出所有可行位置，并解释没有遗漏的理由。','从四个端点各向外延伸一格，共 4 处。新面要和中心面相对。内角处添格会形成 2×2 方块，无法折叠成立。','找一找，缺的是哪一格的对面？','cross');
problem('net3','初一',cube,'判断错位能否折叠',3,'从左到右将横排编号为 1～4。分别试着在 ① 1 号下方、② 4 号上方各补一格。哪一种能折成正方体？说说理由。','① 能，② 不能。① 新面与原来凸出的面相对，② 两格会折到同一面。','沿横排围成一圈，看看凸出的格子封住了哪一端。','rowUp');
problem('net4','初一',cube,'找全所有补法',5,'竖排有四格。请找全补一格后能围成正方体的所有位置，并说明判断依据。','在竖排四格的左侧任选一处。已有的右侧面和新添的左侧面相对。','把纸旋转一下，再判断四个侧面。','colRight');
problem('net5','初一',cube,'判断相对面',4,'把图中的展开图折成正方体。请写出 A、B、E 各自的相对面。','A 和 C、B 和 D、E 和 F 分别相对。中间的四格围成四个侧面。','先在横排里找隔一格的面。','letters');
problem('net6','初一',cube,'比较错位与对齐',3,'横排四格，第二格上方已有一格。在第三格下方或第二格下方分别补一格，哪几种能折成正方体？请说明理由。','两种都可以。上、下两面相对，连接到不同的侧面也不影响封口。','把上下两格看成两个盖子。','rowUp');
problem('alg1','初一','整式加减','去括号变号',3,'化简  3(2x − y) − 2(x − 3y)，并求 x = −1，y = 2 时的值。','6x − 3y − 2x + 6y = 4x + 3y。代入得 2。','第二个括号前的系数是什么？');
problem('alg2','初一','整式加减','同类项与整体代入',4,'已知 2a − b = 3，求 5(2a − b) − (4a − 2b) + 1 的值。','令 t = 2a − b，原式为 5t − 2t + 1 = 10。','把第二个括号变成已知式的倍数。');
problem('seg1','初一','数轴与线段','分类讨论',5,'数轴上 A 对应 −2，B 对应 4。点 P 到点 A 的距离是 3，求 PB 的长，写出所有可能的答案。','P 对应 1 或 −5，所以 PB = 3 或 9。','距 A 相同距离的点有几个？');
problem('seg2','初一','数轴与线段','中点与动点',6,'数轴上 A、B 对应 −4、8。点 P 从 A 向右运动，每秒 2 个单位。设 M 是 AP 的中点。出发几秒后 M 到 B 的距离恰好是 5？P 可越过 B。','M 对应 −4 + t，故 −4 + t = 3 或 13。得 t = 7 或 17 秒。','先写 M 的位置，再考虑它在 B 的哪侧。');
problem('eq1','初一',eq,'去括号变号',3,'解方程  5 − 2(3x − 1) = 1 − 3x，并把解代回原式检验。','7 − 6x = 1 − 3x，故 3x = 6，x = 2。代回两边均为 −5。','负号和 2 要乘到括号里的每一项。');
problem('eq2','初一',eq,'找出第一处错误',3,'小明解  2 − (x − 3) = 7，第一步写成 2 − x − 3 = 7。请指出问题，写出正确的解。','去括号时 −3 应变为 +3。2 − x + 3 = 7，解得 x = −2。','把括号前的减号看成乘以 −1。');
problem('eq3','初一',eq,'去分母不漏项',5,'解方程  (x + 1)/3 − (x − 2)/2 = 1。','两边乘 6 得 2(x + 1) − 3(x − 2) = 6，解得 x = 2。','右边的 1 变成了多少？');
problem('line1','初二','一次函数','由两点求解析式',4,'直线经过 A(−1, 4)、B(2, −2)。求它的解析式以及与 x 轴交点的坐标。','k = (−2 − 4)/(2 + 1) = −2，b = 2。y = −2x + 2，交点为 (1, 0)。','先看 x 增加 3 时 y 变化了多少。');
problem('line2','初二','一次函数','从交点判断大小',4,'已知 y₁ = 2x − 1，y₂ = −x + 5。求两直线交点并写出 y₁ < y₂ 时 x 的取值范围。','2x − 1 = −x + 5 得 x = 2，y = 3。交点 (2, 3)，当 x < 2 时 y₁ < y₂。','在交点左边任选一个 x，比较两条直线的高度。');
problem('sim1','初三','相似三角形','对应边与面积比',5,'在 △ABC 中，D、E 分别在 AB、AC 上，DE ∥ BC。已知 AD : DB = 2 : 3，△ADE 的面积为 8，求四边形 DBCE 的面积。','相似比 AD : AB = 2 : 5，面积比 4 : 25。大三角形面积 50，四边形面积 42。','AD 与哪条边对应？');
problem('sim2','初三','相似三角形','相似判定',5,'△ABC 中，点 D 在 AB 上，点 E 在 AC 上。已知 AD = 3，AE = 4，AB = 8，AC = 6。判断 △ADE 与 △ACB 是否相似，并说明理由。','AD/AC = AE/AB = 1/2，夹角 ∠DAE = ∠CAB，因此两三角形相似。','按题目给出的顺序核对对应顶点。');
problem('tan1','初三',circle,'补辅助线证明垂直',5,'点 A 在 ⊙O 上，半径为 3。圆外一点 P 满足 OP = 5，AP = 4。求证直线 PA 是 ⊙O 的切线。','连接 OA。OA² + AP² = 25 = OP²，由勾股定理逆定理得 OA ⟂ AP。A 在圆上，故 PA 是切线。','已知的三段长度能组成怎样的三角形？','tangent',6,'勾股定理逆定理');
problem('tan2','初三',circle,'由角平分线得到垂直',7,'点 A、B 在 ⊙O 上，∠AOB = 100°。射线 OP 平分 ∠AOB，P 在圆外，且 ∠APO = 40°。求证 PA 与 ⊙O 相切。','连接 OA。由角平分线得到 ∠AOP = 50°，故 ∠OAP = 180° − 40° − 50° = 90°。A 在圆上，所以 PA 是切线。','观察 △AOP 的两个已知角。');
problem('tan3','初三',circle,'判定还是性质',4,'点 T 在 ⊙O 上，P 是圆外一点。小周说“因为 PT 是切线，所以 OT ⟂ PT”，用它来证明 PT 是切线。请指出问题，并写出若已知 OP² = OT² + PT² 的完整证明。','把待证结论当成了已知。由勾股定理逆定理得 ∠OTP = 90°，又 T 在圆上，故 PT 是切线。','区分用切线性质和用切线判定的前提。');
problem('tan4','初三',circle,'连半径后证全等',8,'PA、PB 分别交 ⊙O 于 A、B，且 A ≠ B。已知 PA 与 ⊙O 相切，PA = PB，P 在圆外。求证 PB 也与 ⊙O 相切。','连接 OA、OB、OP。OA = OB，PA = PB，OP 公共，由 SSS 得 △OAP ≌ △OBP。∠OBP = ∠OAP = 90°，B 在圆上，故 PB 与圆相切。','先试着把已知切点处的直角转移到 B 点。','',8,'全等三角形');
problem('quad1','初三','二次函数','配方与最值',5,'将 y = −2x² + 8x − 3 化成顶点式，写出函数的最大值以及取到最大值时 x 的值。','y = −2(x − 2)² + 5。x = 2 时最大值为 5。','先提出 −2，再配方。');
problem('quad2','初三','二次函数','限制定义域',5,'已知 y = x² − 6x + 5，求 0 ≤ x ≤ 2 时 y 的最小值。','y = (x − 3)² − 4，区间在对称轴左侧，函数递减。x = 2 时最小值为 −3。','顶点是否落在题目给的区间内？');
problem('ell1','高二','椭圆标准式','标准化与焦点',5,'将 9x² + 4y² = 36 化为椭圆的标准方程，并求焦点坐标。','x²/4 + y²/9 = 1，长轴在 y 轴上。c² = 9 − 4 = 5，焦点为 (0, ±√5)。','等号右边为 1 时，哪个分母更大？');
problem('ell2','高二','椭圆标准式','反向构造',6,'椭圆中心在原点，焦点为 (±3, 0)，短轴长为 8。求其标准方程和离心率。','b = 4，c = 3，a = 5。方程 x²/25 + y²/16 = 1，e = 3/5。','短轴长是 b 还是 2b？');
problem('seq1','高二','等差数列','对称项求和',4,'等差数列中 a₃ + a₉ = 18，求前 11 项和。','a₃ + a₉ = 2a₆，故 a₆ = 9。S₁₁ = 11a₆ = 99。','配成下标和为 12 的数对。');
problem('seq2','高二','等差数列','由项求和',4,'已知等差数列中 a₂ = 5，a₇ = 20。求公差及前 10 项和。','5d = 15，故 d = 3，a₁ = 2，a₁₀ = 29，S₁₀ = 155。','两项之间隔了几个公差？');
const skills=[...new Set(originals.map(q=>q.skill))];
const layouts={
  rowUp:[[0,1],[1,1],[2,1],[3,1],[1,0]],rowDown:[[0,0],[1,0],[2,0],[3,0],[2,1]],
  letters:[[0,1],[1,1],[2,1],[3,1],[1,0],[2,2]],
  colRight:[[0,0],[0,1],[0,2],[0,3],[1,1]],cross:[[0,1],[1,1],[2,1],[1,0],[1,2]]
};
function diagram(name){
  if(name==='tangent')return '<svg class="lr-fig" role="img" aria-label="圆 O 上的 A 和外部的 P，连接 AP、OP" viewBox="0 0 230 150"><g stroke="currentColor" stroke-width="1.8" fill="none"><circle cx="86" cy="78" r="54"/><path d="M86 78L158 24H86"/></g><g fill="currentColor"><circle cx="86" cy="78" r="2.6"/><text x="72" y="85">O</text><text x="77" y="18">A</text><text x="164" y="26">P</text></g></svg>';
  const coords=Object.hasOwn(layouts,name)?layouts[name]:null;
  if(!coords)return '';
  const w=Math.max(...coords.map(v=>v[0]))+1,h=Math.max(...coords.map(v=>v[1]))+1;
  let svg='<svg class="lr-fig" viewBox="-31 -31 '+(w*30+62)+' '+(h*30+62)+'" role="img" aria-label="方格图，实线表示已有方格">';
  for(let i=-1;i<w+1;i++)for(let j=-1;j<h+1;j++)svg+='<rect x="'+i*30+'" y="'+j*30+'" width="30" height="30" fill="none" stroke="#b9c9c7" stroke-dasharray="2 2" stroke-width=".7"/>';
  for(const [i,[x,y]] of coords.entries()){
    svg+='<rect width="30" height="30" x="'+x*30+'" y="'+y*30+'" stroke="currentColor" stroke-width="1.5" fill="#dfefec"/>';
    if(name==='letters')svg+='<text x="'+(x*30+15)+'" y="'+(y*30+20)+'" font-size="14" text-anchor="middle">'+('ABCDEF'[i])+'</text>';
  }
  return svg+'</svg>';
}
const bank=()=>[...book().questions,...originals];
const weight=q=>Number(q.minutes)||5;
const total=items=>items.reduce((a,q)=>a+weight(q),0);
const seenBy=sid=>new Set(tasks(sid).flatMap(t=>t.items.map(q=>q.id)));
function candidates(sid,opts={},used=[]){
  const s=getStudent(sid)||{},seen=seenBy(sid),block=(profile(sid).limit||'').split(/[，,、；;\n]/).map(clean).filter(Boolean);
  const rank=gradeLevel(s.grade),target=opts.skill||'';
  const filter=q=>{
    const level=gradeLevel(q.grade);
    const content=[q.stem,q.focus,q.skill,q.method,q.school,q.ref,q.exam,q.year,q.range,q.answer].join(' ');
    return !used.some(x=>x.id===q.id) && (!opts.source||opts.source===q.source) &&
      (!target||target===q.skill) && (!opts.search||content.toLowerCase().includes(opts.search.toLowerCase())) &&
      (!opts.year||q.year?.startsWith(opts.year)) && (!opts.exam||q.exam===opts.exam) &&
      (!opts.grade||q.grade===opts.grade) && (!opts.school||q.school?.includes(opts.school)) &&
      (opts.status==='pending'?!q.verified:opts.status==='all'||q.verified) &&
      (opts.showSeen||!seen.has(q.id)) && (opts.broader||rank<0||level<=rank) &&
      !block.some(x=>content.includes(x));
  };
  const score=q=> (q.source==='真题'?30:0)+(q.grade===s.grade?5:0)+(q.school&&q.school===s.school?10:0)+
    (opts.focus && q.focus.includes(opts.focus)?50:0)+(opts.examGoal==='中考'&&q.exam==='中考'?20:0)-
    (seen.has(q.id)?100:0);
  return bank().filter(filter).sort((a,b)=>score(b)-score(a));
}
function practiceFocus(goal){
  if(/找全|遗漏|漏掉|检查顺序/.test(goal))return '找全';
  if(/错位|错开|正对|对齐/.test(goal))return '错位';
  if(/辅助线|主动连接|没画半径/.test(goal))return '辅助线';
  if(/去括号|变号/.test(goal))return '去括号';
  if(/去分母/.test(goal))return '去分母';
  if(/顶点|配方/.test(goal))return '配方';
  return '';
}
function pick(sid,opts,minutes,goal=''){
  const items=[];
  const focus=infer(opts.skill||goal);
  const pool=candidates(sid,{...opts,focus:practiceFocus(goal)});
  if(!opts.skill && focus)pool.sort((a,b)=>Number(b.skill===focus)-Number(a.skill===focus));
  for(const q of pool) if(weight(q)+total(items)<=minutes && items.length<30)items.push(q);
  return items;
}
function origin(q){
  return [q.source,q.school,q.year,q.exam,q.ref,q.changed].filter(Boolean).join(' · ');
}
