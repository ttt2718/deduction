// Difficulty audit. A simulated player may use one statement at a time, fixed counts,
// plus previously established unary facts. Keep only supported roles and actors.
// Throw away correlations between people after each step, unlike the exact solver.
import * as T from '../modes/truth.js'
import * as G from '../modes/grid.js'
import assert from 'node:assert/strict'

function supported(clue,list) {
  let trueMask=0,falseMask=0,actorMask=0
  for(const w of list)if(T.accepts(clue,w)) {
    trueMask|=w&~15
    falseMask|=~w&~15
    actorMask|=1<<(w&15)
  }
  return list.filter(w=>!(w&~15&~trueMask)&&!(~w&~15&~falseMask)&&(actorMask&(1<<(w&15))))
}
function propagate(p,pool) {
  let left=pool, rounds=0, openings=0
  for(;;) {
    const before=left.length
    if(!rounds)openings=p.clues.filter(c=>supported(c,left).length<before).length
    for(const c of p.clues) {
      left=supported(c,left)
      if(!left.length)break
    }
    if(before===left.length||!left.length)break
    rounds++
  }
  return {left,rounds,openings}
}
function branch(p,left) {
  for(let i=0;i<p.n;i++)for(const v of [false,true]){
    const subset=left.filter(w=>T.role(w,i)===v)
    if(!subset.length||subset.length===left.length)continue
    if(!propagate(p,subset).left.length)return left.filter(w=>T.role(w,i)!==v)
  }
  return left
}
const sample=Number(process.argv[2]||80)
for(let level=1;level<=7;level++) {
  let direct=0,oneStep=0,rounds=0,openings=0,gridDirect=0,gridDepth=0
  for(let i=0;i<sample;i++) {
    const p=T.generate('cog-'+i,level)
    const trace=propagate(p,T.worlds(p))
    let list=trace.left
    assert.ok(list.includes(p.world))
    if(list.length===1)direct++
    else {
      const kept=branch(p,list)
      if(kept!==list)oneStep++
      assert.ok(kept.includes(p.world))
    }
    rounds+=trace.rounds
    openings+=trace.openings
    const g=G.generate('cog-'+i,level)
    if(g.metrics.maxDepth===0)gridDirect++
    gridDepth+=g.metrics.maxDepth
  }
  console.log({level,sample,truthDirect:direct,truthOneAssumptionHelps:oneStep,truthRounds:rounds/sample,truthOpenings:openings/sample,gridDirect,gridDepth:gridDepth/sample})
}
