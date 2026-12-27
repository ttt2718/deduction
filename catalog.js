import * as grid from './modes/grid.js'
import * as truth from './modes/truth.js'
import * as lab from './modes/lab.js'
import * as order from './modes/order.js'
import * as mystery from './modes/case.js'
import * as circuit from './modes/circuit.js'
export const engines={grid,truth,lab,order,case:mystery,circuit}
export const keys=Object.keys(engines)
export const ranks=['','入门','简单','中等','困难','专家','大师','极限']
export const data={
  grid:['逻辑网格','交叉线索，匹配属性','把人物和属性一一配对。先标出不可能的组合，再沿着关联矩阵逐步缩小范围。','关联'],
  truth:['真假话推理','辨析证词，识别身份','每个人始终说真话或始终说假话。尝试给一句话指定真值，检查整组证词是否自洽。','演绎'],
  lab:['黑箱实验室','设计实验，反推规律','用有限的观测辨别隐藏模型。先读候选规律，寻找能让它们给出不同预测的输入。','实验'],
  order:['空间排序','排列位置，还原顺序','在位置、时序与相对关系中寻找突破口。利用拖动、交换和排除来重建布局。','空间'],
  case:['侦探推理','追踪证物，还原案件','比对行动轨迹、物品和证词，重建事件。你还要用一组足够有力的证据证明结论。','溯因'],
  circuit:['逻辑机关','操控开关，点亮目标','观察信号经过每扇逻辑门后的变化，理解机关的记忆与反馈，在步数用尽前完成目标。','规划']
}
export const day= (t=Date.now())=>new Date(t+28800000).toISOString().slice(0,10)
export function daily(t=Date.now()){
  const date=day(t), n=Date.parse(date)/86400000
  return {key:keys[(n+2)%6],level:[3,2,3,4,3,5,4][(n+4)%7],seed:'D'+date.replaceAll('-',''),variant:'',daily:date}
}
export function randomSeed(){
  return Array.from(crypto.getRandomValues(new Uint8Array(9)),n=>'23456789ABCDEFGHJKLMNPQRSTUVWXYZ'[n%32]).join('')
}
export const code=({key,level,variant,seed})=>[key,level,variant||'_',seed].join('.')
export function parseCode(s){
  const a=s.trim().split('#p=').pop().split('.')
  const [key,lv,v,seed]=a, variant=v==='_'?'':v
  if(a.length!==4||!keys.includes(key)||!/^[1-7]$/.test(lv)||!/^[a-zA-Z0-9_-]{1,32}$/.test(seed)||!v||
      (variant&&!engines[key].variants?.some(item=>item[0]===variant)))return null
  return {key,level:+lv,variant,seed}
}
export function adaptive(d,key){
  let level=2
  const games=d.history.filter(g=>g.key===key).slice(0,6)
  if(games.length){
    const latest=games[0]
    level=latest.level
    if(latest.hints>=4||latest.errors>1)level--
    else if(games.length>=2&&games.slice(0,2).every(g=>g.level>=level&&!g.errors&&!g.hints)&&games[1].seed!==latest.seed)level++
  }
  return Math.max(1,Math.min(7,level))
}
export function record(d,g,now=Date.now()){
  const id=code(g), old=d.misses[id]
  const clean=!g.errors&&!g.hints
  if(old||!clean){
    const step=clean?Math.min(5,(old?.step||0)+1):0
    d.misses[id]={...g,step,due:now+[1,3,7,14,30,60][step]*864e5}
  }
  d.history.unshift({...g,at:now})
  d.history.length=Math.min(d.history.length,5000)
  if(g.daily)d.days[g.daily]=true
}
