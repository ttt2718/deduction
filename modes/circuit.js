// Bits [0,n) are mechanical switches. Bits [n,n+m) are clocked registers.
// There are no algebraic loops. Each tick samples all D inputs simultaneously.
import {rng} from '../core.js'

const OPS=['AND','OR','XOR','NOT']
const bit=(word,i)=>word>>i&1
function signal([op,a,b],z){
  const x=bit(z,a), y=bit(z,b)
  return op===0?x&y:op===1?x|y:op===2?x^y:1-x
}
function bus(gates,z) {
  let v=0
  for(let i=0;i<gates.length;i++) v|=signal(gates[i],z)<<i
  return v
}
export function tick(p,z,a){
  const changed=z^(1<<a)
  return (changed&((1<<p.n)-1))|(bus(p.reg,changed)<<p.n)
}
export function read(p,z){
  return ((z>>p.n)<<p.lamp.length)|bus(p.lamp,z)
}
function explore(p,start) {
  // BFS counts distinguishable shortest switch sequences, saturating at two.
  const size=1<<(p.n+p.reg.length), queue=new Uint16Array(size)
  const d=new Int16Array(size).fill(-1), ways=new Uint8Array(size), prev=new Uint16Array(size), by=new Uint8Array(size)
  const goals=new Map()
  let head=0,tail=1
  queue[0]=start
  d[start]=0
  ways[start]=1
  while(head<tail){
    const z=queue[head++], depth=d[z], key=read(p,z)
    const hit=goals.get(key)
    if(!hit) goals.set(key,{z,depth,count:ways[z]})
    else if(hit.depth===depth) hit.count=2
    for(let a=0;a<p.n;a++){
      const v=tick(p,z,a)
      if(d[v]<0){
        d[v]=depth+1
        ways[v]=ways[z]
        by[v]=a
        prev[v]=z
        queue[tail++]=v
      }else if(d[v]===depth+1) ways[v]=2
    }
  }
  function route(goal) {
    if(!goals.has(goal)) return null
    const path=[]
    for(let z=goals.get(goal).z;z!==start;z=prev[z]) path.push(by[z])
    return path.reverse()
  }
  return {goals,route,visited:tail}
}
const label=i=>'ABCDEF'[i]
const range=n=>Array.from({length:n},(_,i)=>i)
const lower=[0,1,2,3,4,5,7,10],upper=[0,1,2,3,4,6,9,14]
function hardware(r,L) {
  const n=L===2?2:3,m=[0,0,1,2,3,4,5,6][L]
  const w=n+m
  const gate=(a,choices,force=false)=>{
    const b=r.pick(choices.filter(i=>i!==a))
    return [r.pick(force?[2,2,0,1]:[0,1,2,2,2,3]),a,b]
  }
  const reg=range(m).map(i=>gate(i===0?(n+m-1):n+i-1,range(n).concat(i>1&&r()<.33?[n+r.int(m)]:[]),i===0||i===m-1))
  const lamp=r.shuffle(range(n)).map(i=>gate(i,range(w),L===1&&i===0))
  if(L>3) lamp.push(gate(r.int(n),range(w)))
  return {n,reg,lamp,start:r.int(1<<w)}
}
export function generate(seed,L){
  const r=rng('switch:'+seed+':'+L)
  for(let attempt=0;attempt<120;attempt++){
    const a=hardware(r,L)
    // Inputs to binary gates commute. Don't spend two lamp positions on
    // the very same signal merely because the wire order is different.
    const unique=new Set(a.lamp.map(([op,x,y])=>op+':'+(op===3?x:[Math.min(x,y),Math.max(x,y)].join(','))))
    if(unique.size!==a.lamp.length)continue
    const b=explore(a,a.start)
    const targets=[...b.goals].filter(([goal,q])=>q.count===1&&q.depth>=lower[L]&&q.depth<=upper[L]&&(L<3||new Set(b.route(goal)).size>=2))
    if(!targets.length) continue
    const [goal,{depth:limit}]=r.pick(targets)
    const names=['','极性测试','采样脉冲','双稳开关','相位锁','延迟回路','级联反馈','时序迷宫']
    const rules='每步翻转一个开关。所有传感灯和记忆位同时达到目标才可提交。步数有限，允许重复按同一开关。'+(a.reg.length?'\n\n时序很重要。先翻转开关，再用新开关与旧记忆计算所有 D 输入，记忆位 M 同时写入。最后用新开关与新记忆读传感灯。面板显示静态值，按下后的采样值会随开关变化。':'')+'\n\nAND 两个都为 1，OR 至少一个为 1，XOR 恰好一个为 1，NOT 取反。亮为 1，暗为 0。'
    return {...a,goal,limit,level:L,name:names[L],rules,metrics:{switches:a.n,registers:a.reg.length,sequence:limit,simultaneous:a.lamp.length+a.reg.length,feedback:a.reg.some(g=>g[1]>=a.n),gates:new Set([...a.reg,...a.lamp].map(g=>g[0])).size}}
  }
  if(String(seed)!=='0') return generate('0',L)
  throw Error('Circuit sentinel failure')
}
export const initial=()=>({moves:[]})
export const current=(p,s)=>s.moves.reduce((z,a)=>tick(p,z,a),p.start)
function mismatches(p,z){
  const diff=p.goal^read(p,z)
  return range(p.lamp.length+p.reg.length).filter(i=>bit(diff,i)).map(i=>i<p.lamp.length?'L'+(i+1):'M'+(i-p.lamp.length+1))
}
const pin=(p,i)=>i<p.n?label(i):'M'+(i-p.n+1)
const formula=(p,[op,a,b])=>op===3?'NOT '+pin(p,a):pin(p,a)+' '+OPS[op]+' '+pin(p,b)
const digits=(v,n)=>range(n).map(i=>bit(v,i)).join('')
const format=(p,z)=>'开关 '+digits(z,p.n)+(p.reg.length?' · 记忆 '+digits(z>>p.n,p.reg.length):'')+' · 灯 '+digits(read(p,z),p.lamp.length)
function evaluate(p,z){
  return range(p.n).map(i=>{
    const path=explore(p,tick(p,z,i)).route(p.goal)
    return path?path.length+1:Infinity
  })
}
const cost=d=>!isFinite(d)?'不可达':d+' 步'
export function check(p,s){
  if(s.moves.length>p.limit||s.moves.some(a=>!Number.isInteger(a)||a<0||a>=p.n)) return {ok:false,message:'步数或开关编号无效，请重置。'}
  const bad=mismatches(p,current(p,s))
  if(!bad.length) return {ok:true,message:'全部 '+(p.lamp.length+p.reg.length)+' 个目标同步达成，恰好走完唯一最短路径。'}
  return {ok:false,complete:s.moves.length===p.limit,message:bad.join('、')+' 仍未对齐。'+(s.moves.length===p.limit?'步数已用尽，可以撤销几步再试。':'请在剩下的 '+(p.limit-s.moves.length)+' 步内对齐。')}
}
export function hint(p,s,l,focus=''){
  const z=current(p,s), left=p.limit-s.moves.length, bad=mismatches(p,z)
  const start=explore(p,p.start), route=start.route(p.goal)
  if(l===5){
    let v=p.start
    const steps=route.map((a,i)=>{
      const costs=evaluate(p,v)
      v=tick(p,v,a)
      return (i+1)+'. 按 '+label(a)+' → '+format(p,v)+'\n各分支最少总步数（含此步） '+costs.map((c,b)=>label(b)+' '+cost(c)).join('，')
    })
    return '唯一解　'+route.map(label).join(' → ')+'\n\n从起点起按翻转次数分层。第 0 层只有初态，每层对每个状态尝试全部开关，下一层只收录首次到达的状态，合并相同状态时累加路径数。首次命中目标在第 '+p.limit+' 层且只有一条路径。\n\n各列按编号从小到大排列。\n初态　'+format(p,p.start)+'\n\n'+steps.join('\n\n')
  }
  if(!bad.length) return '所有目标已满足，可以提交。'
  const path=explore(p,z).route(p.goal)
  const fail=!path||path.length>left
  if(l===1) return fail?'当前分支已无法在余下步数内完成。检查最近的翻转。':'先看 '+bad.slice(0,2).join(' 和 ')+'，还剩 '+left+' 步。'
  if(focus!==''&&range(p.n).includes(Number(focus))){
    const a=+focus, v=tick(p,z,a), d=explore(p,v).route(p.goal)
    return '假设按 '+label(a)+'，将得到\n'+format(p,v)+'。\n'+(left===0?'当前步数已用尽。':!d?'此状态起无法触达目标。':('从这里还需至少 '+d.length+' 步，预算还剩 '+(left-1)+' 步。'+(d.length>=left?'该假设可排除。':'该假设可行。')))
  }
  if(fail){
    const i=s.moves.findIndex((v,k)=>v!==route[k])
    if(l===2) return '当前分支'+(path?'需要 '+path.length+' 步，只余 '+left+' 步。':'已经无法到达目标。')+'回顾第 '+(i+1)+' 步。'
    if(l===3) return '撤销到第 '+i+' 步完成后，分别试算不同开关。每翻转一次都要同步更新整排记忆，再和目标比较。'
    const prev=current(p,{moves:s.moves.slice(0,i)})
    return '第 '+(i+1)+' 步偏离。按 '+label(s.moves[i])+' 后'+(isFinite(evaluate(p,prev)[s.moves[i]])?'至少还要 '+(evaluate(p,prev)[s.moves[i]]-1)+' 步':'无法到达')+'。建议撤销 '+(s.moves.length-i)+' 步，在此处改按 '+label(route[i])+'。'
  }
  const a=path[0], v=tick(p,z,a)
  const gate=bad[0].startsWith('M')?p.reg[+bad[0].slice(1)-1]:p.lamp[+bad[0].slice(1)-1]
  if(l===2) return bad[0]+' 由 '+formula(p,gate)+' 决定。'+(bad[0].startsWith('M')?'要读翻转后的开关和写入前的记忆。':'灯读取写入后的最终状态。')
  if(l===3) return '以目标反推允许的输入组合，再从当前状态试算每个分支。'+(p.reg.length?'先算所有 D，统一写入后再计算灯。':'逐一比较翻转各开关后的所有灯。')+'不要只按当前匹配的数量排序。'
  const costs=evaluate(p,z)
  return '先按 '+label(a)+' → '+format(p,v)+'。\n从各开关出发，到达目标至少需要（含本步）\n'+costs.map((c,b)=>label(b)+' '+cost(c)).join('，')+'。仅有 '+left+' 步。'
}
function gateSvg(p,z,g,i,reg,old){
  const [op,a,b]=g, unary=op===3
  const value=reg?bit(z,p.n+i):signal(g,z)
  const prev=reg?bit(old,p.n+i):signal(g,old)
  const target=bit(p.goal,i+(reg?p.lamp.length:0))
  const out=(reg?'M':'L')+(i+1), good=value===target
  const input=(j,y,end)=>{
    const high=bit(z,j)
    return `<g class="${high?'lit':''}"><text x="6" y="${y+4}">${pin(p,j)}</text><circle cx="30" cy="${y}" r="3.5"/><path class="trace" d="M34 ${y} H47 Q53 ${y} 57 ${end} H76"/></g>`
  }
  const shapes=[
    '<path d="M72 6 H117 A16 16 0 0 1 117 38 H72Z"/>',
    '<path d="M65 6 Q80 22 65 38 H101 Q121 38 134 22 Q121 6 101 6Z"/>',
    '<path d="M67 6 Q82 22 67 38 H101 Q121 38 134 22 Q121 6 101 6Z"/><path d="M61 6 Q76 22 61 38" fill="none"/>',
    '<path d="M69 1 L126 22 L69 43Z"/><circle cx="130" cy="22" r="4"/>'
  ]
  return `<g transform="translate(0 ${i*49})">
  ${input(a,unary?22:12,unary?22:15)}${unary?'':input(b,32,29)}
  <g class="gate">${shapes[op]}</g><text x="${unary?86:100}" y="26" text-anchor="middle">${OPS[op]}</text>
  <g class="${signal(g,z)?'lit':''}"><path class="trace" d="M134 22H${reg?151:185}"/>${reg?'<rect x="151" y="11" width="29" height="22" rx="4" class="latch"/><text x="165" y="26" text-anchor="middle">D</text>':''}</g>
  <text x="203" y="27" text-anchor="middle">${out}</text>
  <g class="${value?'lit':''}"><circle cx="230" cy="22" r="6" class="${prev!==value?'spark':''}"/><text x="245" y="27">${value}</text></g>
  <text x="271" y="27" class="divider">→</text><rect x="291" y="10" width="23" height="24" rx="6" class="${good?'match':'seek'}"/>
  <text x="302.5" y="27" class="${good?'yes':'no'}" text-anchor="middle">${target}</text></g>`
}
function bank(p,z,old,reg){
  const gates=reg?p.reg:p.lamp
  if(!gates.length) return ''
  return `<div class="cir-bank"><div class="cir-label"><strong>${reg?'延迟记忆':'传感灯'}</strong><span>当前　 目标</span></div>
  <svg class="cir-board" viewBox="0 0 320 ${gates.length*49}" role="img" aria-label="${gates.map((g,i)=>(reg?'M':'L')+(i+1)+' 输入 '+formula(p,g)+' 当前 '+(reg?bit(z,p.n+i):signal(g,z))+' 目标 '+bit(p.goal,i+(reg?p.lamp.length:0))).join('，')}">${gates.map((g,i)=>gateSvg(p,z,g,i,reg,old)).join('')}</svg></div>`
}
export function mount(el,p,s,ctx){
  const z=current(p,s), old=s.moves.length?current(p,{moves:s.moves.slice(0,-1)}):z
  const left=p.limit-s.moves.length, bad=mismatches(p,z), total=p.reg.length+p.lamp.length
  el.innerHTML=`<section class="panel cir-console">
    <div class="cir-label"><span>剩余步数　<b>${left} / ${p.limit}</b></span><span aria-live="polite">同步　<b>${total-bad.length} / ${total}</b></span></div>
    <div class="cir-controls">${range(p.n).map(i=>`<button data-flip="${i}" aria-label="翻转开关 ${label(i)}" aria-pressed="${!!bit(z,i)}" ${left?'':'disabled'}><strong>${label(i)}</strong><span></span>${bit(z,i)}</button>`).join('')}</div>
    <div class="cir-label"><div class="cir-trail">${s.moves.map(a=>label(a)).join(' · ')||'点击开关开始'}</div><button class="chip" id="cir-reset" ${s.moves.length?'':'disabled'}>复位</button></div>
    ${!left?`<p class="cir-state ${bad.length?'miss':''}">${bad.length?'步数已用尽，可撤销后切换路线。':'目标全部对齐，请提交。'}</p>`:''}
  </section>
  <section class="panel cir-body"><div class="cir-banks">${bank(p,z,old,false)}${bank(p,z,old,true)}</div>
  <div class="cir-guide">${p.reg.length?'每步先翻转，再同时采样 D 写入 M，最后读取灯。图中 D 为当前静态输入，并非下一步的预测值。':'每步翻转一个开关，点亮或熄灭传感灯。'} 绿色目标已对齐。</div>
  ${!ctx.noHints?`<div class="cir-think"><span>试算下一步</span>${range(p.n).map(i=>`<button class="chip" data-why="${i}" ${left?'':'disabled'}>${label(i)} ?</button>`).join('')}</div>`:''}
  </section>`
  el.querySelectorAll('[data-flip]').forEach(b=>b.onclick=()=>ctx.set({moves:[...s.moves,+b.dataset.flip]}))
  el.querySelectorAll('[data-why]').forEach(b=>b.onclick=()=>ctx.why(b.dataset.why))
  el.querySelector('#cir-reset').onclick=()=>ctx.set(initial(p))
}
export function validate(p,s){
  return !!s&&Array.isArray(s.moves)&&s.moves.length<=p.limit&&s.moves.every(i=>Number.isInteger(i)&&i>=0&&i<p.n)
}
export const solution=p=>explore(p,p.start).route(p.goal)
