import {engines,keys,code,parseCode,day,daily,adaptive,record} from '../catalog.js'
import {fresh,migrate,decode,encode} from '../storage.js'
import assert from 'node:assert/strict'
const t=Date.parse('2026-12-26T16:00:00Z')
assert.equal(day(t),'2026-12-27')
assert.equal(day(t-1),'2026-12-26')
assert.deepEqual(daily(t),daily(t+86399999))
assert.equal(new Set(Array.from({length:6},(_,i)=>daily(t+86400000*i).key)).size,6)
let counter=0
const file=fresh()
for(const key of keys)for(const [variant] of [[''],...engines[key].variants||[]]){
  const e=engines[key]
  for(let level=1;level<=7;level++){
    const spec={key,variant,level,seed:'SANITY-'+counter++}
    const id=code(spec)
    assert.deepEqual(parseCode(id),spec)
    assert.deepEqual(parseCode('https://example.test/deduction/#p='+id),spec)
    const p=e.generate(spec.seed,level,variant)
    const s=e.initial(p)
    assert(e.validate(p,s))
    assert(!e.check(p,s).ok)
    for(let l=1;l<=5;l++){
      const h=e.hint(p,s,l)
      assert(h.length>3&&!/undefined|NaN/.test(h),id+' '+l+' '+h)
    }
    const game={spec,p,s,undo:[s],redo:[],base:{s,undo:[],redo:[s]},note:"<script>not markup</script> 二次试探",at:t,elapsed:45,hints:1,errors:0}
    const migrated=migrate({version:1,current:game,history:[]})
    const copy=decode(encode(migrated))
    assert.equal(copy.version,2)
    assert.deepEqual(copy.sessions[id].s,s)
    assert(!copy.sessions[id].p)
    assert.equal(copy.sessions[id].note,game.note)
    file.stars[id]=spec
    record(file,{...spec,errors:1,elapsed:51,hints:1},t)
    assert.equal(file.misses[id].due,t+86400000)
    record(file,{...spec,errors:0,elapsed:20,hints:0},t+86400000)
    assert.equal(file.misses[id].due,t+4*86400000)
  }
}
assert.deepEqual(decode(encode(file)),file)
for(const x of ['','grid.0._.a','bad.7._.a','truth.8._.A','case.2.x.Y','lab.2._.','lab.2._.'+'a'.repeat(33),'lab.3._.<script>','__proto__.1._.x','grid.1._.a.b'])assert.equal(parseCode(x),null,x)
for(const x of ['{}','not json','{"version":3}',JSON.stringify({version:2,history:[],sessions:{oops:{}}}),'{"__proto__":1}','{"version":1,"settings":{"lastLevel":8},"history":[]}'])assert.throws(()=>decode(x))
assert.throws(()=>migrate({version:40}))
const adaptiveTest=fresh()
for(const seed of ['a','b'])record(adaptiveTest,{key:'grid',seed,level:3,hints:0,errors:0})
assert.equal(adaptive(adaptiveTest,'grid'),4)
record(adaptiveTest,{key:'grid',seed:'c',level:4,hints:0,errors:2})
assert.equal(adaptive(adaptiveTest,'grid'),3)
console.log('Passed',counter,'level/variant profiles, migration, hint, adaptive, schedule, parser and invalid input checks')
