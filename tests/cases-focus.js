// Validate every selectable option in one puzzle per variant and level.
import assert from 'node:assert/strict'
import * as order from '../modes/order.js'
import * as cases from '../modes/case.js'
const report={puzzles:0,locations:0,findings:0,evidence:0,invalidStates:0}
for(const mode of [order,cases])for(const [v] of mode.variants)for(let l=1;l<=7;l++){
  const p=mode.generate('FOCUS-'+v+l,l,v)
  const s=mode.initial(p)
  report.puzzles++
  const reject=x=>{assert.equal(mode.validate(p,x),false);report.invalidStates++}
  reject(null);reject({});reject(1);reject([]);reject({...s,[mode===order?'tool':'mode']:'<b>'})
  if(mode===order){
    reject({...s,pos:s.pos.map(()=>0)})
    reject({...s,done:[0,0]})
    reject({...s,ex:s.ex.map(()=>1<<p.n)})
    reject({...s,pick:p.n})
    const answer={...s,pos:p.answer.slice()}
    assert(mode.validate(p,answer))
    assert(mode.check(p,answer).ok)
    for(let i=0;i<p.n;i++)for(let j=0;j<p.n;j++){
      const text=mode.hint(p,s,4,i+','+j)
      assert(text.includes('→ 0 种')&&!/undefined|NaN/.test(text))
      assert.equal(text.includes('是唯一可能'),j===p.answer[i])
      assert.equal(text.includes('」不成立。'),j!==p.answer[i])
      const copy=structuredClone(s)
      if(p.answer[i]===j)copy.ex[i]=1<<j
      else copy.pos[i]=j
      assert(mode.validate(p,copy))
      assert(mode.hint(p,copy,1).includes(p.people[i]))
      report.locations++
    }
  }else{
    reject({...s,time:p.times.length})
    reject({...s,chain:[0,0]})
    reject({...s,tab:3})
    reject({...s,person:0,excluded:[1,0,0,0]})
    const fields={person:p.people,time:p.times,tool:p.tools,trace:p.residue}
    for(const [field,values] of Object.entries(fields))for(let i=0;i<values.length;i++){
      const text=mode.hint(p,s,4,field+','+i)
      assert(!/undefined|NaN/.test(text))
      assert(text.includes('→ 0 种')||text.includes('有 0 组可行组合'))
      assert.equal(text.split('\n')[0].includes('不是'),p.answer[field]===i)
      report.findings++
    }
    for(let j=0;j<p.clues.length;j++){
      const text=mode.hint(p,s,4,'card,'+j)
      assert.equal(text.includes('不可省略'),p.core.includes(j))
      assert.equal(text.includes('可以略去'),!p.core.includes(j))
      const picks=p.core.includes(j)?p.core.filter(x=>x!==j):p.core.concat(j)
      assert(!mode.check(p,{...s,...p.answer,chain:picks}).ok)
      report.evidence++
    }
  }
  assert.deepEqual(s,mode.initial(p))
}
console.log(report)
