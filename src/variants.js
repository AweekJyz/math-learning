// Fixed problem families, with answers derived from the same integer parameters.
// One variation at a time. These never count as local exam evidence or fill an exam-only search.
const triples=[[3,4,5],[5,12,13],[8,15,17],[7,24,25],[20,21,29],[12,35,37]];
const families={
  '正方体展开图':(i,probe)=>{
    if(i>=6)return;
    const k=i%3+1,below=i>=3,side=below?'下':'上',other=below?'上':'下',offset=k===1?3:k-1;
    const diagram='net'+i;
    if(probe)return {focus:'判断错位能否折叠',diagram,minutes:3,
      stem:'从左到右将横排四格编号为 1 至 4。甲在第 '+offset+' 格'+other+'方补一格，乙在第 '+(k+1)+' 格'+side+'方补一格。分别判断能否围成正方体，并解释理由。',
      answer:'甲能，乙不能。横排是四个侧面，甲补的面与原有凸格相对，乙补的面与凸格重叠。',
      hint:'沿横排围成一圈，再看哪一端缺盖子。',error:'把上下位置对齐当作必要条件。'};
    return {focus:'找全并检验遗漏',diagram,minutes:5,
      stem:'在图外补一个与原图共边的方格，使它折成一个正方体。请标出所有可补的位置，再举一个不可补的位置并说明理由。每次只补一格。',
      answer:'横排四格的'+other+'方都可补，共 4 处。比如在第 '+(k+1)+' 格'+side+'方补会与已有的面重叠。沿横排继续接则有两个侧面重合。',
      hint:'先确定四个侧面，缺的面应该封住哪一端？',error:'只标出凸格正对的位置，没有继续查找。'};
  },
  '一元一次方程':(i,probe)=>{
    const x=i+2,k=2+i%3,b=x+3,r=5+3*k;
    if(probe)return {focus:'去括号变号',minutes:3,
      stem:'有同学把 5 − '+k+'(x − '+b+') = '+r+' 写成了 5 − '+k+'x − '+(k*b)+' = '+r+'。指出第一处错误并求解。',
      answer:'括号里的常数项应乘以 −'+k+'，展开得 5 − '+k+'x + '+(k*b)+' = '+r+'，所以 x = '+x+'。',hint:'把负号看作系数的一部分。',error:'只把括号的第一项变号。'};
    return {focus:'逆向构造并检验',minutes:4,
      stem:'已知 x = '+x+' 是方程 5 − '+k+'(x − a) = '+r+' 的解。求 a，并把它代回方程检验。',
      answer:'代入得 5 − '+k+'('+x+' − a) = '+r+'，故 '+x+' − a = −3，a = '+b+'。检验左边为 5 + '+(3*k)+' = '+r+'，与右边相等。',
      hint:'已知的是方程的解，先用它替换哪一个字母？',error:'移项时忽略负号。'};
  },
  '二次函数':(i,probe)=>{
    const a=i%3+1,h=i+2,k=h+1,c=a*h*h+k;
    return {focus:probe?'配方与最值':'限制定义域',minutes:5,method:'配方',
      stem:'求 y = '+(a===1?'':a)+'x² − '+(2*a*h)+'x + '+c+(probe?' 的最小值':' 在 0 ≤ x ≤ '+(h-1)+' 上的最小值')+'，并说明理由。',
      answer:'配方得 y = '+(a===1?'':a)+'(x − '+h+')² + '+k+'。'+(probe?'x = '+h+' 时取最小值 '+k+'。':'区间位于对称轴左侧，x = '+(h-1)+' 时取最小值 '+(a+k)+'。'),
      hint:'顶点横坐标落在允许的范围里吗？',error:probe?'配方时忘记外面的系数。':'直接采用区间以外的顶点。'};
  },
  '圆的切线证明':(i,probe)=>{
    let [a,b,c]=triples[i%6];if(i>=6)[a,b]=[b,a];
    return {focus:probe?'切线判定条件':'连半径证明垂直',method:'勾股定理逆定理',minutes:5,points:6,
      stem:'点 T 在以 O 为圆心、半径为 '+a+' 的圆上。圆外一点 P 满足 OP = '+c+'，PT = '+b+'。'+(probe?'若要判定 PT 是圆的切线，应先证明哪两条线垂直？请完成证明。':'只根据这些条件，能判断直线 PT 与圆的位置关系吗？说明理由。'),
      answer:'连接 OT。OT² + PT² = '+(a*a)+' + '+(b*b)+' = '+(c*c)+' = OP²，由勾股定理逆定理得 OT ⟂ PT。T 在圆上，故 PT 与圆相切。',
      hint:'图中有三段已知长度，哪一段还没画出来？',error:'先使用相切性质，再去证明相切。'};
  },
  '椭圆标准式':(i,probe)=>{
    const [b,c,a]=triples[i%6],vertical=i%2===0,A=a*a,B=b*b,X=vertical?B:A,Y=vertical?A:B;
    return {focus:probe?'化标准式':'反向构造与焦点方向',minutes:5,
      stem:probe?'将 '+Y+'x² + '+X+'y² = '+(X*Y)+' 化为椭圆标准方程，并写出焦点坐标。':
        '椭圆中心在原点，长轴在 '+(vertical?'y':'x')+' 轴上，短轴长为 '+2*b+'，焦距为 '+2*c+'。求标准方程和离心率。',
      answer:'标准方程为 x²/'+X+' + y²/'+Y+' = 1。a = '+a+'，b = '+b+'，c = '+c+'，焦点为 '+(vertical?'(0, ±'+c+')':'(±'+c+', 0)')+'，离心率为 '+c+'/'+a+'。',
      hint:'a² 一定是更大的分母。',error:'把焦距当成 c，或把 x² 下的分母固定看成 a²。'};
  },
  '数轴与线段':(i,probe)=>{
    const a=i+2,b=a+6,d=i%4+1;
    return {focus:'分类讨论',minutes:probe?3:5,
      stem:'A、B 在数轴上对应的数分别为 −'+a+' 和 '+b+'。'+(probe?'点 P 满足 PB = '+d+'，求 PA 的所有可能值。':'点 P 从 A 向右每秒运动 2 个单位，M 为 AP 中点，P 可以经过 B。几秒后 MB = '+d+'？'),
      answer:(probe?'P':'M')+' 可以在 B 两侧，对应的数为 '+(b-d)+' 或 '+(b+d)+'。'+(probe?'PA = '+(b-d+a)+' 或 '+(b+d+a)+'。':'M 每秒向右 1 个单位，因此时间为 '+(b-d+a)+' 秒或 '+(b+d+a)+' 秒。'),
      hint:'到 B 等距的点有几个？',error:'只考虑在 B 左边的情形。'};
  },
  '一次函数':(i,probe)=>{
    const a=i+1,b=a+2;
    return {focus:'由条件确定解析式',minutes:4,
      stem:'已知一次函数的图像经过点 (0, '+b+') 和 (2, '+(b+2*a)+')。'+(probe?'求一次函数解析式。':'求图像上纵坐标比横坐标的 '+(a+1)+' 倍大 1 的点。'),
      answer:'由两点得 k = '+a+'，故 y = '+(a===1?'':a)+'x + '+b+'。'+(probe?'':'令 y = '+(a+1)+'x + 1，得到 x = '+(b-1)+'，点为 ('+(b-1)+', '+(a*(b-1)+b)+')。'),
      hint:'一个点已经给出了截距。',error:'纵坐标之差没有除以横坐标之差。'};
  },
  '整式加减':(i,probe)=>{
    const a=i+2,b=i+3;
    return {focus:'去括号与合并同类项',minutes:4,
      stem:'化简 '+a+'(2x − y) − '+b+'(x − 2y)'+(probe?'。':'，并求 x = −1，y = 2 时的值。'),
      answer:'合并同类项得 '+(2*a-b===1?'':2*a-b)+'x + '+(2*b-a)+'y。'+(probe?'':'代入得 '+(5*b-4*a)+'。'),
      hint:'分别看 x 和 y 的系数。',error:'第二个括号内的负号漏乘。'};
  },
  '相似三角形':(i,probe)=>{
    const a=i+2,b=a+1;
    return {focus:'对应边与面积比',minutes:5,
      stem:'在 △ABC 中，D、E 分别在 AB、AC 上，DE ∥ BC。已知 AD : DB = '+a+' : 1，△ADE 的面积为 '+(a*a*2)+'，求'+(probe?'△ABC':'四边形 DBCE')+'的面积。',
      answer:'相似比 AD : AB = '+a+' : '+b+'，故大三角形面积为 '+(b*b*2)+'。'+(probe?'':'减去 △ADE 的面积得 '+(2*b*b-2*a*a)+'。'),
      hint:'分母是整条 AB 的长度。',error:'直接把边长比当成面积比。'};
  },
  '等差数列':(i,probe)=>{
    const m=i+4,b=i+6,n=2*m-1;
    return {focus:'对称项与中项',minutes:4,
      stem:'等差数列中，第 2 项与第 '+(2*m-2)+' 项之和为 '+(b*2)+'。求'+(probe?'第 '+m+' 项。':'前 '+n+' 项的和。'),
      answer:'两项下标平均数为 '+m+'，所以第 '+m+' 项为 '+b+'。'+(probe?'':'以中项为平均数，前 '+n+' 项和为 '+(n*b)+'。'),
      hint:'配对时看两项下标的和。',error:'把对称两项的和当成中项。'};
  }
};
function variant(skill,i,probe){
  if(!Object.hasOwn(families,skill)||i>=(skill==='椭圆标准式'?6:12))return null;
  const data=families[skill](i,probe);
  if(!data)return null;
  const id='auto-'+Object.keys(families).indexOf(skill)+'-'+i+'-'+Number(probe);
  return {source:'原创变式',grade:originals.find(q=>q.skill===skill).grade,points:5,verified:true,id,skill,...data};
}
function offerVariant(phase='',index=0){
  const f=ui.filters,ev=eventById(ui.picker),d=getDraft(),topic=f.skill||ev?.skill;
  if(!topic||!Object.hasOwn(families,topic))throw Error('请先选择有原创变式的知识点。');
  if(f.source&&f.source!=='原创')throw Error('当前来源不包含原创题，请先调整来源筛选。');
  const probe=phase?phase==='probe':!!ev&&['check','stuck'].includes(ev.result);
  const used=new Set([...seenBy(ui.sid),...d.items.map(x=>x.id)]);
  const p=profile(ui.sid),limit=(p.limit||'').split(/[，,、；;\n]/).map(clean).filter(Boolean);
  let q;
  for(let n=0;n<12;n++){
    const i=(index+n)%12,v=variant(topic,i,probe);
    if(v&&!used.has(v.id)&&!limit.some(x=>[v.method,v.stem,v.answer,v.skill,v.focus].join(' ').includes(x))){q=v;index=i;break;}
  }
  if(!q)throw Error('这个方向已无符合条件的未布置变式，请试试另一方向或手动录题。');
  if(!f.broader&&gradeLevel(student().grade)>=0&&gradeLevel(q.grade)>gradeLevel(student().grade))throw Error('该知识点高于当前学生年级。');
  const goal=probe?'先用一道小题确认卡在哪里，再决定要不要讲解。':'保留关键方法，更换条件或问法，观察能否自己想起来。';
  const ref=modal('原创变式 · 教师核对',line(chip(topic),chip(q.focus,'solo'),chip(q.minutes+' 分钟'))+
    actions(btn('基础追问','variant','probe',probe?'on small':'small'),btn('换问法再测','variant','transfer',probe?'small':'on small'))+
    muted(goal)+'<h4>'+e(q.stem)+'</h4>'+diagram(q.diagram)+
    '<div class="lr-call"><strong>解答</strong><p>'+e(q.answer)+'</p></div>'+muted('可能的错误 · '+q.error)+muted('可给的提示 · '+q.hint)+
    muted('按本地题型规则生成，只参考所选知识点与个人限制，不冒充学校真题。请确认范围和解法。'),
    ()=>updateDraft(v=>{if(!v.items.some(x=>x.id===q.id))v.items.push(q)},'已选入变式'),'核对并选入',[],btn('换一道','moreVariant','','link'));
  ref.variant={phase:probe?'probe':'transfer',index};
}
for(let i=0;i<6;i++)layouts['net'+i]=[[0,1],[1,1],[2,1],[3,1],[i%3,i>=3?2:0]];
