// Independent lexicographic permutation enumerator and explicit relation tests.
// Usage: node tests/cases.js [both|order|case] [number] [offset]
import assert from 'node:assert/strict'
import * as order from '../modes/order.js'
const kind=process.argv[2]||'both', count=Number(process.argv[3]||10000), start=Number(process.argv[4]||0)
function orderTest(p,w,a) {
 const x=w[a.i],y=w[a.j],one=p.cells[x],two=p.cells[y],k=a.k
 let d=Math.abs(x-y),ok
 if(p.v==='circle' && d*2>p.n)d=p.n-d
 if(p.v==='plane')d=Math.abs(one.x-two.x)+Math.abs(one.y-two.y)
 switch(a.op) {
  case 'at':ok=x===k; break
  case 'tag':ok=one.sym===k;break
  case 'same':ok=one.sym===two.sym;break
  case 'gap':ok=d===k;break
  case 'close':ok=d<=k;break
  case 'near':ok=d===1;break
  case 'turn':ok=(x+k)%p.n===y;break
  case 'lt':ok=y>x;break
  case 'delta':ok=y===x+k;break
  case 'parity':ok=x%2===y%2;break
  case 'row':ok=one.y===two.y;break
  case 'col':ok=one.x===two.x;break
  case 'above':ok=two.y>one.y;break
  case 'west':ok=two.x>one.x;break
  case 'diag':ok=one.y+one.x===two.y+two.x||one.y-one.x===two.y-two.x;break
  default:throw Error(a.op)
 }
 return a.neg?!ok:ok
}
function verifyOrder(p){
  const n=p.people.length,w=Array.from({length:n},(_,i)=>i)
  assert.equal(new Set(p.people).size,n)
  assert.equal(new Set(p.cells.map(c=>c.title)).size,n)
  if(p.v==='plane')assert.equal(new Set(p.cells.map(c=>c.x+10*c.y)).size,n)
  const required=new Set
  let solutions=0
  outer: while(true){
    let pending=-1
    for(let j=0;j<p.clues.length;j++){
      const c=p.clues[j],a=orderTest(p,w,c.a),b=c.b&&orderTest(p,w,c.b)
      const ok=c.op==='xor'?a+b===1:c.op==='or'?a+b>=1:c.op==='if'?!(a&&!b):c.op==='iff'?a+b!==1:a
      if(ok)continue
      if(pending!==-1){pending=-2;break}
      pending=j
    }
    if(pending===-1){assert.deepEqual(w,p.answer);solutions++}
    if(pending>=0)required.add(pending)
    let a=n-2
    while(a>=0&&w[a]>w[a+1])a--
    if(a<0)break outer
    let b=n-1
    while(w[b]<w[a])b--
    const t=w[a];w[a]=w[b];w[b]=t
    for(let i=a+1,j=n-1;i<j;i++,j--){const t=w[i];w[i]=w[j];w[j]=t}
  }
  assert.equal(solutions,1)
  assert.equal(required.size,p.clues.length)
  const s=order.initial(p)
  assert.equal(order.check(p,s).complete,false)
  s.pos=p.answer.slice()
  assert(order.check(p,s).ok)
  s.ex[0]=1<<p.answer[0]
  assert(!order.check(p,s).ok)
  s.ex[0]=0
  const t=s.pos[0];s.pos[0]=s.pos[1];s.pos[1]=t
  assert(!order.check(p,s).ok)
  for(const c of p.clues)assert(!/undefined|NaN/.test(order.clueText(p,c)))
}
async function run(label,api,verify){
 const t=performance.now()
 const entries={}
 let repeated=0,hinted=0
 for(let i=start;i<start+count;i++){
  const l=i%7+1,seed='q'+i,variant=i%3?api.variants[(label==='case'?Math.floor(i/3):i)%api.variants.length][0]:''
  try{
    const p=api.generate(seed,l,variant)
    verify(p)
    const rec=entries[l]??={n:0,metrics:{}}
    rec.n++
    for(const [a,b] of Object.entries(p.metrics))if(typeof b==='number')rec.metrics[a]=(rec.metrics[a]||0)+b
    if((i-start)%17===0){
      repeated++
      assert.deepEqual(api.generate(seed,l,variant),p)
    }
    if((i-start)%19===0){
      hinted++
      const s=api.initial(p)
      const h=[1,2,3,4,5].map(k=>api.hint(p,s,k))
      for(const line of h){assert(line.length>6);assert(!/undefined|NaN/.test(line))}
      if(label==='case'){
        const a=p.answer
        for(const value of [p.people[a.person].name,p.times[a.time],p.tools[a.tool].name,p.residue[a.trace]+'色粉末'])assert(h[4].includes(value))
        for(let j=0;j<p.clues.length;j++)assert(api.hint(p,s,4,'card,'+j).includes(p.core.includes(j)?'不可省略':'可以略去'))
      }
      if(label==='order'){
        for(let k=0;k<p.n;k++)assert(h[4].includes(p.cells[p.answer[k]].title+'　'+p.people[k]))
        const j=(p.answer[0]+1)%p.n
        assert(api.hint(p,s,4,'0,'+j).includes('不成立'))
      }
    }
  }catch(e){console.error(label,{seed,l,variant});throw e}
  if((i-start+1)%500===0)console.log(label,i-start+1,'elapsed',((performance.now()-t)/1000).toFixed(1))
 }
 console.log(JSON.stringify({label,count,start,repeated,hinted,entries,seconds:(performance.now()-t)/1000}))
}
if(kind!=='case')await run('order',order,verifyOrder)
const caseApi=kind!=='order'?await import('../modes/case.js'):null
if(caseApi)await run('case',caseApi,verifyCase)
function verifyCase(p){
  const {times,tools,people,residue,target,clues,layer}=p
  const f=(person,time,tool,trace,a)=>{
    let yes
    switch(a.f){
      case 'before':yes=time<=a.limit-1;break
      case 'skill':yes=people[person].access.indexOf(a.key)>=0;break
      case 'layer':yes=a.list.indexOf(layer[time])!==-1;break
      case 'target':yes=a.list.indexOf(target[time])!==-1;break
      case 'room':yes=a.list.indexOf(people[person].path[a.when])!==-1;break
      case 'time':yes=a.list.indexOf(time)>=0;break
      case 'tool':yes=a.list.indexOf(tool)>=0;break
      case 'trace':yes=a.list.indexOf(trace)>=0;break
      case 'person':yes=a.list.indexOf(person)>=0;break
      default:throw Error('unknown case atom')
    }
    return a.neg?!yes:yes
  }
  const links=route=>route.every((r,t)=>r>=0&&r<5&&(!t||!r||!route[t-1]||r===route[t-1]))
  assert(links(target))
  assert.equal(new Set(people.map(a=>a.name)).size,people.length)
  assert.equal(new Set(tools.map(a=>a.name)).size,tools.length)
  assert.equal(new Set(times).size,times.length)
  assert.equal(new Set(residue).size,residue.length)
  for(const [i,a] of people.entries()){
    assert(links(a.path));assert.equal(a.path.length,times.length)
    assert.equal(clues.filter(c=>c.speaker===i).length,1)
    assert(a.motive&&a.role)
  }
  for(const l of new Set(layer))assert.equal(new Set(tools.map(x=>x.marks[l])).size,tools.length)
  let solutions=0
  const required=new Set()
  for(let i=0;i<people.length;i++)for(let t=0;t<times.length;t++){
    if(people[i].path[t]!==target[t])continue
    if(p.v==='archive'&&!(t<times.length-1&&people[i].path[t+1]===0))continue
    for(let k=0;k<tools.length;k++)for(let e=0;e<residue.length;e++){
      if(people[i].access.indexOf(k)===-1||tools[k].marks[layer[t]]!==e)continue
      const violates=[],lies=[]
      for(const [j,c] of clues.entries()){
        const a=f(i,t,k,e,c.a),b=c.b?f(i,t,k,e,c.b):null
        const ok=!c.b?a:c.op==='xor'?a+b===1:c.op==='or'?a+b>=1:c.op==='if'?!(a&&!b):c.op==='iff'?a+b!==1:null
        assert.notEqual(ok,null)
        if(!ok&&c.speaker>=0)lies.push(c.speaker)
        if(ok?c.speaker===i:c.speaker!==i)violates.push(j)
      }
      assert(violates.every(j=>p.core.includes(j)))
      if(!violates.length){
        solutions++
        assert.deepEqual({person:i,time:t,tool:k,trace:e},p.answer)
        assert.deepEqual(lies,[i])
      }
      if(violates.length===1)required.add(violates[0])
    }
  }
  assert.equal(solutions,1)
  assert.deepEqual(required,new Set(p.core))
  const init=caseApi.initial(p), state={...init,...p.answer,chain:p.core}
  assert(caseApi.validate(p,init)&&caseApi.validate(p,state))
  assert(!caseApi.validate(p,{...init,chain:[-1]}))
  assert.equal(caseApi.check(p,init).complete,false)
  assert(caseApi.check(p,state).ok)
  assert(!caseApi.check(p,{...state,chain:p.core.slice(1)}).ok)
  assert(!caseApi.check(p,{...state,trace:(p.answer.trace+1)%residue.length}).ok)
  if(p.clues.length>p.core.length)assert(!caseApi.check(p,{...state,chain:p.clues.map((_,i)=>i)}).ok)
  for(const c of p.clues)assert(!/undefined|NaN/.test(caseApi.clueText(p,c)))
}
