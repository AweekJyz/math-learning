// Cross-check generated problems independently, including 3D folds (six distinct oriented normals).
const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm');
const fs=require('node:fs'),path=require('node:path');
const ctx=vm.createContext({});
vm.runInContext(['bank','variants'].map(n=>fs.readFileSync(path.join(__dirname,'../src',n+'.js'),'utf8')).join('\n')+
  '\nthis.lib={layouts,problem,originals,variant,families,diagram}',ctx);
const {layouts,originals,variant,families,diagram}=ctx.lib;
function normals(points){
  const key=(x,y)=>x+','+y;
  const cells=new Set(points.map(p=>key(...p))),seen=new Map();
  const queue=[{x:points[0][0],y:points[0][1],a:1,b:2,c:3}];
  while(queue.length){
    const {x,y,a,b,c}=queue.pop(),k=key(x,y);
    if(!cells.has(k))continue;
    if(seen.has(k)){
      if(seen.get(k).join()!==[a,b,c].join())return null;
      continue;
    }
    seen.set(k,[a,b,c]);
    queue.push({x:x+1,y,a:-c,b,c:a},{x:x-1,y,a:c,b,c:-a},{x,y:y+1,a,b:-c,c:b},{x,y:y-1,a,b:c,c:-b});
  }
  if(new Set([...seen.values()].map(v=>v[2])).size!==6)return null;
  return points.map(p=>seen.get(key(...p))[2]);
}
function supplements(points){
  const set=new Set(points.map(p=>p.join())),ok=new Set();
  for(const [x,y] of points)for(const [i,j] of [[0,1],[1,0],[0,-1],[-1,0]]){
    const cell=[x+i,y+j];
    if(!set.has(cell.join())&&normals([...points,cell]))ok.add(cell.join());
  }
  return [...ok].sort();
}
test('逐格检验展开图。所有可能的补法、对面、错位与重叠',()=>{
  for(const [layout,cells] of Object.entries(layouts)){
    if(layout==='letters'){
      const [a,b,c,d,e,f]=normals(cells);assert.equal(a,-c);assert.equal(b,-d);assert.equal(e,-f);continue;
    }
    const expected=layout==='cross'?['-1,1','1,-1','1,3','3,1']:layout==='colRight'?[0,1,2,3].map(i=>'-1,'+i):[0,1,2,3].map(i=>i+','+(2*cells[0][1]-cells[4][1]));
    assert.deepEqual(supplements(cells),expected,layout);
  }
});
test('27 道原创题和 10 个知识点的变式有唯一编号、题干、提示和答案',()=>{
  assert.equal(Object.keys(families).length,10);assert.equal(originals.length,27);
  const questions=[...originals];
  for(const skill of Object.keys(families))for(let i=0;i<12;i++)for(const probe of [true,false]){
    const q=variant(skill,i,probe);if(!q)continue;
    assert.equal(q.skill,skill);assert.equal(q.source,'原创变式');questions.push(q);
  }
  assert.equal(questions.length,243);
  assert.equal(new Set(questions.map(q=>q.id)).size,questions.length);
  for(const q of questions){
    for(const k of ['stem','hint','answer','focus','grade']){assert.ok(q[k]);assert.doesNotMatch(q[k],/undefined|NaN|Infinity/);}
    if(q.diagram)assert.ok(diagram(q.diagram).includes('<svg'));
  }
});
test('独立回代每组方程、配方、切线、椭圆、数列和相似题参数',()=>{
  for(let i=0;i<12;i++)for(const probe of [true,false]){
    const pick=s=>variant(s,i,probe);
    const numbers=s=>s.match(/\d+/g).map(Number);
    const eq=pick('一元一次方程');
    if(probe){
      const [u,k,b,r]=numbers(eq.stem),x=Number(eq.answer.match(/x = (\d+)/)[1]);
      assert.equal(u-k*(x-b),r);
    }else{
      const [x,u,k,r]=numbers(eq.stem),a=Number(eq.answer.match(/a = (\d+)/)[1]);
      assert.equal(u-k*(x-a),r);
    }
    const cir=pick('圆的切线证明');
    const [a,c,b]=numbers(cir.stem);assert.equal(a*a+b*b,c*c);
    const ell=pick('椭圆标准式');
    if(ell){
      const [X,Y,,A,B,C]=numbers(ell.answer);assert.equal(A*A-B*B,C*C);
      if(probe){const [a,b,k]=numbers(ell.stem);assert.equal(a*X,k);assert.equal(b*Y,k);}
      else{const [short,dist]=numbers(ell.stem);assert.equal(2*B,short);assert.equal(2*C,dist);}
      assert.equal(Math.max(X,Y),A*A);assert.equal(Math.min(X,Y),B*B);
    }
    const seq=pick('等差数列'),[,m,sum,n]=numbers(seq.stem);
    assert.equal(numbers(seq.answer).at(-1),probe?sum/2:sum*n/2);assert.equal(m+2,probe?2*n:n+1);
    const sim=pick('相似三角形'),[p,r,area]=numbers(sim.stem);
    assert.equal(numbers(sim.answer).at(-1),area*(p+r)**2/p**2-(probe?0:area));
    const quad=pick('二次函数'),[,u,v,w1]=quad.stem.match(/y = (\d*)x² − (\d+)x \+ (\d+)/);
    const val=x=>Number(u||1)*x*x-v*x+Number(w1),end=probe?100:numbers(quad.stem).at(-1);
    assert.equal(numbers(quad.answer).at(-1),Math.min(...Array.from({length:end+1},(_,j)=>val(j))));
  }
});
