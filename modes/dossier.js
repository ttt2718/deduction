// Shared finite-world logic. A removal pass is enough: the set of possible
// worlds only grows as clues are dropped, so a necessary clue stays necessary.
export const seq=n=>Array.from({length:n},(_,i)=>i)
export const num=i=>String(i+1).padStart(2,'0')
export const refs=ids=>ids.map(i=>'#'+num(i)).join('、')
export function trim(rows, ids, tests, goal) {
  let core=ids.slice()
  for(const j of ids){
    const rest=core.filter(i=>i!==j)
    if(!rows.some(w=>!goal(w)&&rest.every(i=>tests[i](w)))) core=rest
  }
  return core
}
export function trace(rows, ids, tests, describe) {
  const out=[]
  let left=rows
  const chosen=ids.slice()
  // Present small intermediate branches before complex ones.
  while(chosen.length && left.length){
    let pick, next
    for(const i of chosen){
      const sub=left.filter(tests[i])
      if(!next || sub.length<next.length){pick=i;next=sub}
    }
    chosen.splice(chosen.indexOf(pick),1)
    if(left.length!==next.length) {
      const detail=describe?.(left,next,pick) || ''
      out.push('#'+num(pick)+'　'+left.length+' → '+next.length+' 种'+(detail?' · '+detail:''))
    }
    left=next
  }
  return out
}
export const names='林砚 沈露 许棠 周澈 乔宁 苏禾 顾川 程芷 叶舟 韩枫 姚夕 季野 唐初 宋芽 罗屿 温青 白松 方岚 姜斐 宁月 周予 尹蓝'.split(' ')
