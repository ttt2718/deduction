import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import * as lab from '../modes/lab.js'
import {decode,encode,layouts,best} from '../modes/lab-models.js'
import {testCircuit} from './circuit.js'

// Independent reference uses explicit spin pairs, base-2 strings and ordinary
// booleans. It needs no access to the production model implementation.
function reference(t,L,row,i){
  const [a,b,c,d,m]=row
  const xs=Array.from(i.toString(2).padStart(9,'0')).reverse().map(Number)
  const spins=xs.map(x=>x===0?-1:1)
  let v
  if(t==='linear'||t==='threshold'){
    v=c+a*((i%9)-4)+b*(Math.floor(i/9)-2)
    if(t==='threshold') v=v<0?0:v*v
  } else if(t==='noise'){
    v=50+c+a*((i%7)-3)+b*(Math.floor(i/7)-2)
    return v<5?5:v>95?95:v
  } else if(t==='particle'){
    const r=1+i%8,q=Math.floor(i/8)-2
    v=Math.floor(120*q*a/Math.pow(r,b)+.5)+(r-3)*c
  } else if(t==='period') return +((i+b)-Math.floor((i+b)/a)*a<c)
  else if(t==='logic'){
    const f=(g,x,y)=>g===0?x&&y:g===1?x||y:x!==y
    const [A,B,C,D,E]=xs.map((x,k)=>Boolean(x)!==Boolean(Math.floor(m/2**k)%2))
    return +f(d,f(a,A,B),f(c,C,f(b,D,E)))
  } else if(t==='state'){
    let q=0
    for(const p of xs.slice(0,5))q=(a*q+c+p*b)%7
    return L<4?q:L<6?q%3:q%2
  } else if(t==='ca'){
    let arr=xs.slice(0,7)
    const rule=a.toString(2).padStart(8,'0').split('').reverse()
    for(let k=0;k<(L>=5?2:1);k++){
      const s=[arr[6],...arr,arr[0]].join('')
      arr=arr.map((_,j)=>+rule[parseInt(s.slice(j,j+3),2)])
    }
    return L>=4?arr[3]:parseInt(arr.reverse().join(''),2)
  } else if(t==='lattice'){
    v=0
    for(const k of [0,1,3,4,6,7]) v-=a*spins[k]*spins[k+1]
    for(const k of [0,1,2,3,4,5]) v-=b*spins[k]*spins[k+3]
    for(const x of spins)v-=c*x
  } else if(t==='ising'){
    const around=s=>-c*s-a*s*(spins[1]+spins[3]+spins[5]+spins[7])-b*s*(spins[0]+spins[2]+spins[6]+spins[8])
    v=around(-spins[4])-around(spins[4])
  } else throw Error(t)
  return L>=6?+(v>0):L>=4?(v>0?1:v<0?-1:0):v
}
function verifyFunctions(p){
  for(let x=0;x<p.table[0].length;x++){
    if(layouts[p.type])assert.equal(encode(p.type,decode(p.type,x)),x)
    p.models.forEach((row,k)=>{
      const y=reference(p.type,p.level,row,x)
      assert(y===p.table[k][x],JSON.stringify([p.type,p.level,row,x,y,p.table[k][x]]))
    })
  }
}
function verifyTree(p,ids,remaining){
  if(ids.length===1)return 0
  assert(remaining>0)
  const {x}=best(p.table,ids), branches={}
  for(const i of ids) (branches[p.table[i][x]]??=[]).push(i)
  assert(Object.keys(branches).length>=2)
  return 1+Math.max(...Object.values(branches).map(group=>verifyTree(p,group,remaining-1)))
}
function validateNoise(p,s,w){
  const counts=p.table.map(row=>s.obs.reduce((v,[x,y])=>{
    const a=row[x]*.01
    return v*a**y*(1-a)**(24-y)
  },1))
  const n=counts.reduce((a,b)=>a+b,0)
  assert(n>0)
  counts.forEach((c,i)=>assert(Math.abs(w[i]-c/n)<1e-10))
}
function campaign(p,detailed){
  let s=lab.initial(p), w=lab.posterior(p,[])
  if(detailed)verifyFunctions(p)
  assert(!lab.check(p,s).ok)
  assert(lab.validate(p,s))
  assert(!lab.validate(p,{...s,x:-1}))
  assert(!lab.validate(p,{...s,ref:p.models.length}))
  assert(!lab.validate(p,{...s,chosen:1.5}))
  assert(!lab.validate(p,{...s,obs:[[0,'n',-1]]}))
  if(!p.noisy){
    assert.equal(new Set(p.table.map(row=>row.join(','))).size,p.models.length)
    assert.equal(verifyTree(p,p.models.map((_,i)=>i),p.budget),p.metrics.treeDepth)
  }
  do {
    const x=lab.recommend(p,w)
    assert(Number.isInteger(x))
    assert(lab.gain(p,w,x)>=-1e-9)
    if(detailed){
      assert(lab.hint(p,s,4).includes(lab.identify(p,x)))
      for(let l=1;l<=3;l++)assert(lab.hint(p,s,l))
    }
    const before={...s,x}
    s=lab.sample(p,before)
    if(detailed)assert.deepEqual(s,lab.sample(p,before))
    w=lab.posterior(p,s.obs)
    if(p.noisy&&detailed) validateNoise(p,s,w)
    assert(Math.abs(w.reduce((a,b)=>a+b,0)-1)<1e-9)
  } while(Math.max(...w)<.95&&s.obs.length<p.budget)
  const i=w.indexOf(Math.max(...w))
  s.chosen=i
  const result=lab.check(p,s)
  if(p.noisy)assert.equal(result.ok,w[i]>=.95)
  else {assert(result.ok);assert.equal(p.secret,i)}
  const review=lab.hint(p,s,5)
  assert(review.includes(p.texts[p.secret]))
  assert(lab.validate(p,JSON.parse(JSON.stringify(s))))
  if(!p.noisy){
    const exclusions=[...review.matchAll(/#(\d+)/g)].map(match=>+match[1]-1)
    assert.equal(exclusions.length,p.models.length)
    assert.equal(new Set(exclusions).size,p.models.length)
    assert.equal(exclusions[0],p.secret)
    assert.equal(lab.sample(p,s),s)
  }
  if(detailed){
    for(let k=0;k<w.length;k++){
      assert.equal(lab.check(p,{...s,chosen:k}).ok,w[k]>=.95)
      if(!p.noisy&&k!==p.secret) assert(lab.hint(p,s,4,''+k).includes('冲突'))
    }
    const altered=structuredClone(s)
    altered.obs[0][1]++
    assert(!lab.check(p,altered).ok)
  }
  return {steps:s.obs.length,ok:result.ok,correct:p.secret===i}
}
export function testLab(n=10000,noisyCount=1000){
  const t=Date.now(),types=lab.variants.filter(([k])=>k!=='noise')
  const levels=Array.from({length:7},()=>({n:0,depth:0,sum:0,min:Infinity,max:0}))
  const noise={n:0,passed:0,correctPasses:0,steps:0}
  for(let i=0;i<n+noisyCount;i++){
    const type=i<n?types[i%types.length][0]:'noise', L=i%7+1
    const seed='lab-test-'+i
    const p=lab.generate(seed,L,type)
    const detailed=i<315||i%50===0||i>=n&&i<n+140
    if(i%10===0) assert.deepEqual(p,lab.generate(seed,L,type))
    const v=campaign(p,detailed)
    if(type==='noise'){
      noise.n++;noise.passed+=v.ok;noise.correctPasses+=Number(v.correct&&v.ok);noise.steps+=v.steps
    }else{
      const h=levels[L-1]
      h.n++;h.sum+=v.steps;h.min=Math.min(h.min,v.steps);h.max=Math.max(h.max,v.steps)
      h.depth+=p.metrics.treeDepth
    }
  }
  console.log('Lab',n,'+',noisyCount,'in',Date.now()-t,'ms',levels,noise)
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  testLab(+process.argv[2]||10000,+process.argv[3]||1000)
  if(process.argv[4]!=='skip-circuit') testCircuit(+process.argv[2]||10000)
}
