import {pathToFileURL} from 'node:url'
import * as c from '../modes/circuit.js'
import assert from 'node:assert/strict'

function gates(gs,bits){
  return gs.map(([g,a,b])=>Number([bits[a]&&bits[b],bits[a]||bits[b],bits[a]!==bits[b],!bits[a]][g]))
}
const pack=xs=>xs.reduceRight((n,x)=>n*2+Number(x),0)
// Independent state representation, transitions and path counting. Distinct
// action labels imply distinct paths even if they eventually converge.
export function verifyCircuit(p,full){
  assert.equal(new Set(p.lamp.map(([op,a,b])=>op+' '+(op===3?a:[a,b].sort().join(',')))).size,p.lamp.length)
  assert(c.validate(p,c.initial(p)))
  assert(!c.validate(p,{moves:[p.n]}))
  assert(!c.validate(p,{moves:Array(p.limit+1).fill(0)}))
  assert(!c.check(p,{}).ok)
  const bits=Array.from({length:p.n+p.reg.length},(_,i)=>Math.floor(p.start/2**i)%2)
  const goals=xs=>pack([...gates(p.lamp,xs),...xs.slice(p.n)])
  const layer0=new Map([[bits.join(''),{bits,ways:1,route:[]}]])
  let layer=layer0
  for(let i=0;i<=p.limit;i++){
    const hits=[...layer.values()].filter(x=>goals(x.bits)===p.goal)
    if(i===p.limit){
      assert.equal(hits.length,1)
      assert.equal(hits[0].ways,1)
      const s={moves:hits[0].route}
      assert(c.check(p,s).ok)
      if(full)assert.deepEqual(s.moves,c.solution(p))
      assert(!c.check(p,c.initial(p)).ok)
      if(full){
        assert(c.hint(p,s,5).includes(s.moves.map(i=>'ABC'[i]).join(' → ')))
        assert(c.hint(p,s,1).includes('满足'))
        for(let k=0;k<s.moves.length;k++){
          const partial={moves:s.moves.slice(0,k)}, a=s.moves[k]
          assert(c.hint(p,partial,4).startsWith('先按 '+'ABC'[a]))
          assert(c.hint(p,partial,4,String(a)).includes('假设可行'))
          assert(c.hint(p,partial,1))
          assert(c.hint(p,partial,2))
          assert(c.hint(p,partial,3))
          assert(c.hint(p,{moves:[...partial.moves,(a+1)%p.n]},4).includes('偏离'))
        }
      }
      return
    }
    assert.equal(hits.length,0)
    const next=new Map()
    for(const {bits,ways,route} of layer.values()){
      for(let a=0;a<p.n;a++){
        const flip=bits.slice()
        flip[a]=1-flip[a]
        const out=flip.slice(0,p.n).concat(gates(p.reg,flip)), key=out.join('')
        if(full){
          assert.equal(c.tick(p,pack(bits),a),pack(out))
          assert.equal(c.read(p,pack(out)),goals(out))
        }
        if(next.has(key)) next.get(key).ways+=ways
        else next.set(key,{bits:out,ways,route:[...route,a]})
      }
    }
    layer=next
  }
}
export function testCircuit(count){
  const report=Array.from({length:7},()=>({n:0,total:0,min:Infinity,max:0}))
  const t=Date.now()
  for(let i=0;i<count;i++){
    const L=i%7+1,seed='c-test-'+i,p=c.generate(seed,L)
    verifyCircuit(p,i<140||i%100===0)
    const h=report[L-1]
    h.n++;h.total+=p.limit;h.min=Math.min(h.min,p.limit);h.max=Math.max(h.max,p.limit)
    if(i%10===0) assert.deepEqual(JSON.parse(JSON.stringify(p)),c.generate(seed,L))
  }
  for(let L=1;L<=7;L++) verifyCircuit(c.generate('0',L),true)
  console.log('Circuit',count,'in',Date.now()-t,'ms',report)
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url) testCircuit(Number(process.argv[2]||10000))
