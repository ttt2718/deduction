import * as G from '../modes/grid.js'
import assert from 'node:assert/strict'
const range=n=>Array.from({length:n},(_,i)=>i)
function simple([i,j,op],a) {
  const x=a[i], y=a[j]
  if (x===-1||y===-1) return undefined
  switch(op) {
  case 0:return x===y
  case 1:return x!==y
  case 2:return x<y
  case 3:return y-x===1
  default:return [y-x,x-y].includes(op-3)
  }
}
function clause({a,b,g},arr) {
  const t=simple(a,arr)
  if(!g)return t!==false
  const u=simple(b,arr)
  if(t===undefined||u===undefined)return true
  if(g===1)return t||u
  if(g===2)return u!==t
  if(g===3)return t===false||u
  return !t||!u
}
// Separately assign positions one at a time, check only fully decided predicates.
// No production bitsets, propagation engine, known-world shortcut or time budget.
function independentlyCount(p) {
  const {items,n,clues}=p
  const ids=range(items.length)
  const incidence=ids.map(i=>clues.filter(c=>c.a.slice(0,2).includes(i)||c.b?.slice(0,2).includes(i)))
  const pos=ids.map(i=>i>=n?-1:i), assigned=p.cols.map(()=>range(n).map(()=>false))
  const order=ids.slice(n).sort((a,b)=>incidence[b].length-incidence[a].length)
  let found=0
  function search() {
    let k=-1,best=n+1, domain
    for (const i of order) if(pos[i]===-1) {
      const group=Math.floor(i/n), vals=[]
      for(let j=0;j<n;j++) if(!assigned[group][j]) {
        pos[i]=j
        let ok=true
        for(const c of incidence[i])if(!clause(c,pos)){ok=false;break}
        if(ok)vals.push(j)
      }
      pos[i]=-1
      if(!vals.length)return
      if(vals.length<best) {k=i;domain=vals;best=domain.length;if(best===1)break}
    }
    if(k===-1){assert.deepEqual(pos,p.world);found++;return}
    const group=Math.floor(k/n)
    for(const j of domain) {
      assigned[group][j]=true;pos[k]=j
      search()
      assigned[group][j]=false;pos[k]=-1
      if(found>1)break
    }
  }
  search()
  return found
}
function grid(N) {
  const start=performance.now(), timings=[], dist=range(7).map(()=>({n:0,branches:0,compound:0,steps:0,fallback:0}))
  let checked=0
  for(let i=0;i<N;i++) {
    const seed='MtX.'+i,level=1+i%7,v=i%11<3 ? G.variants[i%11][0]:''
    const t=performance.now()
    const p=G.generate(seed,level,v)
    timings.push(performance.now()-t)
    const d=dist[level-1]
    d.n++;d.branches+=p.metrics.maxDepth;d.compound+=p.metrics.compound||0;d.steps+=p.metrics.steps;d.fallback+=Number(!!p.metrics.fallback)
    for(const c of p.clues)assert.ok(clause(c,p.world))
    assert.ok(!G.solve(p,p.clues,p.world).solution)
    assert.deepEqual(G.solve(p).solution,p.world)
    if(i%31===0)assert.deepEqual(G.generate(seed,level,v),p)
    assert.equal(independentlyCount(p),1,seed);checked++
    if(v==="space")assert.ok(p.clues.some(c=>c.a[2]>=3))
    if(v==="logic")assert.ok(p.clues.some(c=>c.g))
    if(i%31===0)for(let j=0;j<p.clues.length;j++)assert.ok(G.solve(p,p.clues.filter((_,k)=>k!==j),p.world).solution,seed)
    if(G.hint)verifyGridGame(p,i)
    if(i%500===499)console.log('grid',i+1,Math.round(performance.now()-start),'ms')
  }
  timings.sort((a,b)=>a-b)
  console.log('grid count',N,'independent',checked,'p50 p95 max ms',timings[N>>1],timings[Math.floor(N*.95)],timings.at(-1),dist)
}
if(process.argv[3]!=='truth')grid(Number(process.argv[2]||10000))
function verifyGridGame(p,i) {
  const s=G.initial(p)
  assert.equal(G.check(p,s).complete,false)
  const {world:w,n}=p
  for(let j=n;j<w.length;j++)s.marks[w[j]+'.'+j]=1
  assert.equal(G.check(p,s).ok,true)
  if(i%13===0) {
    const all=G.derive(p,s)
    for(let x=0;x<w.length;x++)for(let y=0;y<w.length;y++)assert.equal(all.read(x,y),w[x]===w[y]?1:-1)
    const empty=G.initial(p)
    for(let j=1;j<=5;j++)assert.ok(G.hint(p,empty,j).length>2)
    const a=n+1,b=w[a],mark=b+'.'+a
    empty.marks[mark]=-1
    assert.ok(G.hint(p,empty,4).includes('原标记有误'))
    assert.ok(G.hint(p,empty,4,mark).endsWith('必须同位。'))
    empty.marks[mark]=1
    assert.ok(G.hint(p,empty,4,((b+1)%n)+'.'+a).endsWith('不能同位。'))
  }
}

import * as T from '../modes/truth.js'
function formula(f,people,j) {
  const [o,x,y]=f,evalArg=a=>formula(a,people,j)
  if(o==='r'||o==='u')return people[x]
  if(o==='h')return people[j]
  if(o==='j')return x===j
  if(o==='q')return people.filter((v,i)=>v&&(x&(2**i))).length===y
  const a=evalArg(x)
  if(o==='n')return !a
  const b=evalArg(y)
  return {e:[1,0,0,1],x:[0,1,1,0],a:[0,0,0,1],o:[0,1,1,1],i:[1,1,0,1]}[o][Number(a)*2+Number(b)]===1
}
function verifyTruth(p,seed) {
  const roles=[],necessary=new Set()
  let found=0
  function assign(i,k) {
    if(k<0||p.n-i<k)return
    if(i<p.n) {
      roles[i]=false;assign(i+1,k)
      roles[i]=true;assign(i+1,k-1)
      return
    }
    for(let j=p.joint?0:-1;j<(p.joint?p.n:0);j++){
      let miss=-1
      for(let a=0;a<p.clues.length;a++) {
        const {speaker,f}=p.clues[a]
        if(roles[speaker]!==formula(f,roles,j)) {
          if(miss!==-1){miss=-2;break}
          miss=a
        }
      }
      if(miss>=0)necessary.add(miss)
      if(miss===-1) {
        found++
        assert.equal(j,T.actor(p.world))
        roles.forEach((v,i)=>assert.equal(v,T.role(p.world,i)))
      }
    }
  }
  assign(0,p.count)
  assert.equal(found,1,seed)
  assert.equal(necessary.size,p.clues.length,seed)
  for(const c of p.clues)assert.ok(!T.sentence(p,c.f,c.speaker).includes('undefined'))
  if(p.variant==='loop')assert.ok(p.clues.some(c=>T.sentence(p,c.f,c.speaker).includes('本句')))
}
function truth(N) {
  const start=performance.now(),timings=[],dist=range(7).map(()=>({n:0,statements:0,connectives:0,quotes:0}))
  for(let i=0;i<N;i++) {
    const seed='MtX.'+i,level=i%7+1,variant=i%11<3?T.variants[i%11][0]:''
    const t=performance.now()
    let p
    try { p=T.generate(seed,level,variant) }catch(e){console.error(seed,level,variant);throw e}
    timings.push(performance.now()-t)
    verifyTruth(p,seed)
    const d=dist[level-1]
    d.n++;d.statements+=p.metrics.statements;d.connectives+=p.metrics.connectives;d.quotes+=p.metrics.quoted
    if(i%31===0)assert.deepEqual(T.generate(seed,level,variant),p)
    const s=T.initial(p)
    assert.ok(T.validate(p,s))
    assert.equal(T.check(p,s).complete,false)
    s.roles=p.names.map((_,i)=>T.role(p.world,i)?1:-1)
    s.pick=T.actor(p.world)
    assert.ok(T.check(p,s).ok)
    if(T.hint&&i%13===0)verifyTruthHints(p)
    if(i%500===499)console.log('truth',i+1,Math.round(performance.now()-start),'ms')
  }
  timings.sort((a,b)=>a-b)
  console.log('truth count',N,'p50 p95 max ms',timings[N>>1],timings[Math.floor(N*.95)],timings.at(-1),dist)
}
if(process.argv[3]!=='grid')truth(Number(process.argv[2]||10000))

function verifyTruthHints(p) {
  const s=T.initial(p)
  for(let k=1;k<=5;k++)assert.ok(T.hint(p,s,k).length>4)
  const lesson=T.hint(p,s,4)
  if(p.joint&&lesson.endsWith(p.job+'。')) {
    const i=p.names.findIndex(n=>lesson.includes('所以'+n))
    assert.ok(i>=0)
    assert.ok(lesson.endsWith(p.names[i]+(i===T.actor(p.world)?'是':'不是')+p.job+'。'))
  }
  const i=p.n-1,yes=T.role(p.world,i)
  s.roles[i]=yes?-1:1
  const correction=T.hint(p,s,4)
  assert.ok(correction.includes('原标记与证词或人数条件冲突'))
  assert.ok(correction.endsWith(p.names[i]+(yes?'是':'不是')+'真话者。'))
  s.roles[i]=0
  if(p.joint) {
    assert.ok(T.hint(p,s,4,'j'+T.actor(p.world)).endsWith('是'+p.job+'。'))
    assert.ok(T.hint(p,s,4,'j'+((T.actor(p.world)+1)%p.n)).endsWith('不是'+p.job+'。'))
  }
  assert.equal(T.validate(p,{...s,pick:p.n}),false)
  const full={roles:p.names.map((_,i)=>T.role(p.world,i)?1:-1),pick:T.actor(p.world),ban:[]}
  for(const c of p.clues)assert.equal(T.local(c.f,full),full.roles[c.speaker])
}
