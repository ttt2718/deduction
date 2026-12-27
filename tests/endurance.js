import {keys,engines,record} from '../catalog.js'
import {fresh,encode,decode} from '../storage.js'
import assert from 'node:assert/strict'
const start=performance.now()
const profile=fresh(),rounds=Number(process.argv[2]||700)
for(let r=0;r<rounds;r++){
 for(const key of keys){
   const m=engines[key], seed='LONG'+r,level=1+r%7,variant=''
   const p=m.generate(seed,level,variant),s=m.initial(p)
   const state=structuredClone({p,s})
   assert(m.validate(p,state.s))
   assert(!m.check(p,state.s).ok)
   assert(m.hint(p,state.s,1+r%5).length>3)
   record(profile,{key,level,seed,variant,elapsed:120,hints:0,errors:0,state:s,name:p.name})
 }
 if((r+1)%100===0){
   const text=encode(profile),copy=decode(text)
   assert.equal(copy.history.length,profile.history.length)
   global.gc?.()
   console.log(JSON.stringify({round:r+1,stored:profile.history.length,bytes:Buffer.byteLength(text),heapAfterGC:process.memoryUsage().heapUsed,rss:process.memoryUsage().rss,ms:Math.round(performance.now()-start)}))
 }
}
