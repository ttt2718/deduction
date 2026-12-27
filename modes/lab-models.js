// A finite experiment has an input alphabet and an observable. Only observable
// signatures matter. Equal signatures are identified before a secret is drawn.
import {rng} from '../core.js'
const range=n=>Array.from({length:n},(_,i)=>i)
export const TRIALS=24
const bit=(i,n)=>i>>n&1
const spin=(i,n)=>2*bit(i,n)-1
const v=(x)=>x<0?'−'+(-x):String(x)
const term=(a,x,start=false)=>(a<0?'−':start?'':'+')+(x&&Math.abs(a)===1?'':Math.abs(a))+x
const linear=([a,b,c],x='x',u='u')=>term(a,x,true)+term(b,u)+term(c,'')
const xyz=(name,a)=>name.split('').map((x,i)=>x+'='+v(a[i])).join('  ')
const gates=['∧','∨','⊕']
const op=(i,a,b)=>i===0?a&b:i===1?a|b:a^b
const bits=(i,n)=>range(n).map(j=>bit(i,j))
const clamp=(x,lo,hi)=>Math.min(hi,Math.max(lo,x))
const inputs=(items)=>items.reduce((n,[,a,b])=>n*(b-a+1),1)
export const layouts={
  linear:[['x',-4,4],['u',-2,2]],threshold:[['x',-4,4],['u',-2,2]],
  noise:[['x',-3,3],['u',-2,2]],particle:[['r',1,8],['q',-2,2]],period:[['t',0,23]]
}
export function decode(type,i){
  const axes=layouts[type]
  if(!axes) return bits(i,{logic:5,state:5,ca:7}[type]||9)
  return axes.map(([,a,b])=>{
    const w=b-a+1, x=i%w
    i=Math.floor(i/w)
    return x+a
  })
}
export function encode(type,x){
  return layouts[type].reduceRight((carry,[,a,b],i)=>carry*(b-a+1)+x[i]-a,0)
}
export function automaton(i,a){
  let next=0
  for(let j=0;j<7;j++){
    const addr=4*bit(i,(j+6)%7)+2*bit(i,j)+bit(i,(j+1)%7)
    next|=bit(a,addr)<<j
  }
  return next
}
function transform(t,i){
  const raw=decode(t,i)
  if(t==='lattice'){
    let x=0,y=0,z=0
    for(let k=0;k<9;k++){
      const a=spin(i,k)
      if(k%3!==2)x+=a*spin(i,k+1)
      if(k<6)y+=a*spin(i,k+3)
      z+=a
    }
    return [x,y,z]
  }
  if(t==='ising'){
    return [spin(i,4),[1,3,5,7].reduce((s,j)=>s+spin(i,j),0),[0,2,6,8].reduce((s,j)=>s+spin(i,j),0)]
  }
  return raw
}
function response(t,L,[a,b,c,d,mask],w,i){
  const [x,u,v,z]=w
  switch(t){
    case 'linear': return a*x+b*u+c
    case 'threshold': return Math.max(0,a*x+b*u+c)**2
    case 'period': return Number((x+b)%a<c)
    case 'logic': {
      const [A,B,C,D,E]=bits(i^mask,5)
      return op(d,op(a,A,B),op(c,C,op(b,D,E)))
    }
    case 'state': return w.reduce((q,pulse)=>(a*q+b*pulse+c)%7,0)
    case 'ca': return L>=5?automaton(automaton(i,a),a):automaton(i,a)
    case 'particle': return Math.round((120*a*u)/(x**b))+c*(x-3)
    case 'lattice': return -a*x-b*u-c*v
    case 'ising': return 2*x*(a*u+b*v+c)
    case 'noise': return clamp(50+a*x+b*u+c,5,95)
  }
  throw Error('Unknown observable')
}
const info={
  linear:['双通道标定','调节 x 和 u，反演两个增益与零点偏移。','y = ax + bu + c。固定一个通道，再改变另一个通道，留意偏置。'],
  logic:['布尔译码器','独立切换五个输入，识别隐藏逻辑线路。','∧ 是与，∨ 是或，⊕ 是异或，¬ 是取反。先算括号内的值。'],
  state:['记忆回路','编辑五个脉冲，辨认内部状态转移。','每次从 q = 0 复位，按从左至右的顺序输入五个 u。每次更新 q 为 (aq + bu + c) mod 7，最后只读一次。'],
  threshold:['非线性阈值','探索截止区，区分阈值和非线性增益。','y = max(0, ax + bu + c)²。先整流，后平方。'],
  period:['脉冲光源','改变取样时刻，反推周期、相位及脉宽。','当 (t + φ) mod T 小于 w 时亮起，输出 1，否则为 0。T 为周期，φ 为相位偏移，w 为脉宽。'],
  ca:['元胞自动机','编辑七格周期边界的初态，辨认局部规则。','每格及左右邻居按左、中、右组成三位二进制数 k。规则 R 的第 k 位（从最低位 0 起）决定新状态。所有格子同时更新，首尾相连。候选二进制从左到右对应 111 到 000。'],
  particle:['微粒散射台','改变间距 r 和电荷乘积 q，测量径向力。','无量纲模型 F = round(120kq / rⁿ) + b(r − 3)。正为斥力，负为引力，半整数向较大值舍入。'],
  lattice:['二维晶格能谱','翻转 3×3 自旋，分离横、纵耦合与外场。','无周期边界。令 X、Y 分别为每一对水平、竖直近邻自旋乘积之和，各 6 对，S 为 9 个自旋之和。总能量 E = −aX − bY − hS。每个自旋取 ±1。'],
  ising:['Ising 参数反演','翻转自旋，测量中心自旋单独翻转的能量变化。','s 为中心自旋。N 是上下左右四个自旋之和，D 是四个对角自旋之和。ΔE = 2s(JN + KD + h)。J 为近邻耦合，K 为对角耦合，h 为外场。每个自旋取 ±1。'],
  noise:['噪声计数器','调节输入，估计探测器的单次命中率。','每组独立进行 24 次伯努利试验，记录命中次数。命中率 p 以百分数表示，为 50 + ax + bu + c，限制在 5% 到 95%。各候选先验相同，按二项似然更新后验。']
}
export const variants=Object.entries(info).map(([k,[name]])=>[k,name])
const pool=new Map()
function grid(...sets){
  return sets.reduce((rows,values)=>rows.flatMap(row=>values.map(v=>row.concat(v))),[[]])
}
function space(t,L){
  const easy=L<=2,k=[-3,-2,-1,1,2,3],j=[-4,-3,-2,-1,0,1,2,3,4]
  switch(t){
    case 'noise':return grid([-14,-7,7,14],[-16,-8,8,16],[-24,-12,0,12,24])
    case 'logic':return grid([0,1,2],[0,1,2],[0,1,2],[0,1,2],range(easy?1:L<5?4:32))
    case 'state':return grid(range(6).map(x=>x+1),range(6).map(x=>x+1),range(7))
    case 'period':return range(8).flatMap(x=>grid([x+3],range(x+3),range(x+2).map(y=>y+1)))
    case 'ca':return grid(range(256))
    case 'particle':return grid(k,[1,2,3],[-12,-6,-3,3,6,12])
    case 'ising':case 'lattice':return grid(k,j,j)
    default:return grid(k,k,j)
  }
}
function describe(t,m){
  const [a,b,c,d,mask]=m
  switch(t){
    case 'logic': {
      const [A,B,C,D,E]=Array.from('ABCDE',(v,k)=>(bit(mask,k)?'¬':'')+v)
      return '('+A+gates[a]+B+')'+gates[d]+'('+C+gates[c]+'('+D+gates[b]+E+'))'
    }
    case 'state':return '('+linear(m,'q','u')+') mod 7'
    case 'threshold':return 'max(0, '+linear(m)+')²'
    case 'linear':return linear(m)
    case 'period':return xyz('Tφw',m)
    case 'particle':return xyz('knb',m)
    case 'ising':return xyz('JKh',m)
    case 'lattice':return xyz('abh',m)
    case 'ca':return 'R'+a+'  '+a.toString(2).padStart(8,'0')
    case 'noise':return xyz('abc',m)
  }
}
function observe(t,L,v){
  if(t==='noise'||t==='period'||t==='logic') return v
  if(t==='ca') return L>=4?bit(v,3):v
  if(t==='state') return L>3?v%(L>=6?2:3):v
  return L>5?Number(v>0):L>3?Math.sign(v):v
}
function channel(t,L){
  if(t==='noise')return '提交的假说后验须达到 95%。置信不足时不要强行下结论。'
  if(t==='period'||t==='logic')return '仪器读出单个二进制值。'
  if(t==='ca')return '同步更新 '+(L>=5?'两轮':'一轮')+'后，'+(L>=4?'仅读取中心格。':'读取整行。')
  if(t==='state')return L>3?'仅报告最终 q 除以 '+(L>=6?2:3)+' 的余数。':'读取最终状态 q。'
  return L>5?'只报告是否大于零，正为 1，否则为 0。':L>3?'只报告符号，读数为 −1、0 或 1。':'读取精确数值。'
}
function domain(t){
  if(!pool.has(t)){
    const n=layouts[t]?inputs(layouts[t]):2**({state:5,logic:5,ca:7}[t]||9)
    pool.set(t,range(n).map(i=>transform(t,i)))
  }
  return pool.get(t)
}
export const entropy=ps=>ps.reduce((s,p)=>p>0?s-p*Math.log2(p):s,0)
// Select an adaptive experiment by minimax split, then by squared mass.
// The split is never empty: each retained pair has a separating witness.
export function best(table,ids){
  if(ids.length<2) return null
  let width=Infinity,score=Infinity,index=-1,groups
  const n=table[0].length
  for(let x=0;x<n;x++){
    const counts=new Map()
    let w=0,q=0
    for(const i of ids){
      const y=table[i][x], c=(counts.get(y)||0)+1
      counts.set(y,c)
      w=Math.max(w,c)
      q+=2*c-1
      if(w>width||(w===width&&q>=score))break
    }
    if(w<width||w===width&&q<score){
      index=x;width=w;score=q
      if(w===1)break
    }
  }
  groups=new Map()
  for(const i of ids){
    const y=table[i][index]
    if(!groups.has(y)) groups.set(y,[])
    groups.get(y).push(i)
  }
  if(groups.size<2) throw Error('Undistinguished candidates')
  return {x:index,groups,width}
}
export function depth(table,ids){
  if(ids.length<2) return 0
  const {groups}=best(table,ids)
  return 1+Math.max(...[...groups.values()].map(g=>depth(table,g)))
}
export function generate(seed,level,variant=''){
  const r=rng('lab:'+seed+':'+level+':'+variant)
  const t=Object.hasOwn(info,variant)?variant:r.pick(variants)[0]
  const [name,objective,theory]=info[t],modelSpace=space(t,level), xs=domain(t)
  const total=[0,3,5,7,10,13,17,24][level]
  const models=[],texts=[],table=[],seen=new Set()
  // Partial Fisher-Yates; avoid allocating every signature for each puzzle.
  for(let i=0;i<modelSpace.length&&models.length<total;i++){
    const j=i+r.int(modelSpace.length-i)
    ;[modelSpace[i],modelSpace[j]]=[modelSpace[j],modelSpace[i]]
    const m=modelSpace[i]
    const signature=xs.map((w,k)=>observe(t,level,response(t,level,m,w,k)))
    if(new Set(signature).size===1) continue
    const code=signature.join(',')
    if(seen.has(code)) continue
    seen.add(code)
    models.push(m);texts.push(describe(t,m));table.push(signature)
  }
  if(models.length!==total) throw Error('Insufficient identifiable models')
  const noisy=t==='noise',steps=noisy?null:depth(table,range(total))
  const budget=noisy?14-level:steps+[0,4,3,2,2,1,1,0][level]
  const sensor=channel(t,level),secret=r.int(total)
  const rules=objective+'\n\n'+theory+'\n'+sensor+'\n\n选定输入后取样，点击候选可预览其预测并用下一次实验验证。可先固定一个候选作为对照，再选择另一个假说。绿点为实测，金线为当前假说，紫线为对照。'+(noisy?'每组计作一次实验，允许重复输入。95% 是证据标准，不能保证绝对正确。':'必须让所有记录合起来只支持一个候选，再选择它并提交。候选集之外的规律无需考虑。')+'预算耗尽可重置。每次取样消耗 1 点预算。'
  return {type:t,name,level,seed:String(seed),objective,theory,sensor,rules,models,texts,secret,table,budget,noisy,metrics:{candidates:total,inputs:xs.length,treeDepth:steps,controls:layouts[t]?.length||decode(t,0).length,budget}}
}

// Reuse the exact physical forward model in explanations. Including intermediate
// values makes a projection (for instance a sign-only sensor) inspectable.
export function calculation(p,id,x){
  const t=p.type,m=p.models[id], q=transform(t,x)
  const y=response(t,p.level,m,q,x)
  const [a,b,c,d,mask]=m
  const [u,v,w]=q
  switch(t){
    case 'linear': return '三项相加为 '+a*u+' + ('+b*v+') + ('+c+') = '+y
    case 'threshold':return '线性部分为 '+(a*u+b*v+c)+'，整流平方后为 '+y
    case 'period':return '(t + φ) mod T = '+((x+b)%a)+'，脉宽是 '+c
    case 'logic':{
      const [A,B,C,D,E]=bits(x^mask,5)
      return '两侧括号分别为 '+op(a,A,B)+' 和 '+op(c,C,op(b,D,E))+'，再做 '+gates[d]+' 运算'
    }
    case 'state':{
      const trace=[0]
      for(const bit of q)trace.push((a*trace.at(-1)+b*bit+c)%7)
      return '内部状态 '+trace.join(' → ')
    }
    case 'particle':return '两项力分别为 '+Math.round(120*a*v/(u**b))+' 和 '+c*(u-3)+'，合力 '+y
    case 'lattice':return 'X = '+u+'，Y = '+v+'，S = '+w+'，E = '+y
    case 'ising':return 's = '+u+'，N = '+v+'，D = '+w+'，ΔE = '+y
    case 'ca':return '完整末态 '+bits(y,7).join('')
    case 'noise':return '命中率 '+y+'%'
  }
}
