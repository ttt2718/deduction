import {rng} from '../core.js'
import {TRIALS,layouts,decode,encode,entropy,best,automaton,calculation} from './lab-models.js'
export {generate,variants} from './lab-models.js'

const range=n=>Array.from({length:n},(_,i)=>i)
const all=p=>range(p.models.length)
const binary=(n,width)=>range(width).map(i=>n>>i&1).join('')
const spinMode=p=>p.type==='lattice'||p.type==='ising'
const mid=(a,b)=>Math.round((a+b)/2)
const fmt=x=>+(x.toFixed(2))
const pct=w=>w>0.99999?'>99.999%':w<0.00001?'<0.001%':w<.95&&w>.94994?'<95%':fmt(100*w)+'%'
const rule=(p,i)=>'#'+(i+1)+' '+p.texts[i]
export function identify(p,x){
  if(layouts[p.type]) return decode(p.type,x).map((v,i)=>layouts[p.type][i][0]+'='+v).join(' · ')
  const s=decode(p.type,x).join('')
  return spinMode(p)?s.match(/.../g).join('/').replaceAll('1','↑').replaceAll('0','↓'):s
}
function fmtY(p,y,pred=false){
  if(p.noisy) return pred?y+'%':y+'/'+TRIALS
  if(p.type==='ca'&&p.level<4)return binary(y,7)
  return String(y)
}
export function initial(p){
  const axes=layouts[p.type]
  return {x:axes?encode(p.type,axes.map(([,a,b])=>mid(a,b))):spinMode(p)?341:p.type==='ca'?8:0,chosen:-1,obs:[],ref:-1,focus:false}
}
// Repeat identities are local to (seed, probe). Undo cannot resample the same
// replicate by changing the order of observations.
function observe(p,x,number){
  const v=p.table[p.secret][x]
  if(!p.noisy)return v
  const rand=rng('shot:'+p.seed+':'+p.level+':'+x+':'+number)
  let y=0
  for(let i=0;i<TRIALS;i++) y+=Number(rand()*100<v)
  return y
}
export function sample(p,s){
  if(s.obs.length>=p.budget) return s
  const repeat=s.obs.filter(o=>o[0]===s.x).length
  if(repeat&&!p.noisy)return s
  const y=observe(p,s.x,repeat)
  return {...s,obs:[...s.obs,[s.x,y,s.chosen]]}
}
function conflict(p,obs,i){
  return obs.findIndex(([x,y])=>p.table[i][x]!==y)
}
export function posterior(p,obs){
  if(!p.noisy){
    const weights=p.table.map((_,i)=>+(conflict(p,obs,i)<0))
    const n=weights.reduce((a,b)=>a+b,0)
    return weights.map(w=>w/n)
  }
  // The binomial coefficient is common to every hypothesis for a fixed row.
  const logL=p.table.map(row=>obs.reduce((l,[x,y])=>{
    const u=row[x]/100
    return l+y*Math.log(u)+(TRIALS-y)*Math.log1p(-u)
  },0))
  const shift=Math.max(...logL)
  const w=logL.map(v=>Math.exp(v-shift))
  const norm=w.reduce((a,b)=>a+b,0)
  return w.map(v=>v/norm)
}
const pmfs=new Map()
function pmf(chance){
  if(!pmfs.has(chance)){
    const a=chance/100
    const values=[(1-a)**TRIALS]
    for(let i=1;i<=TRIALS;i++) values.push(values[i-1]*a/(1-a)*(TRIALS-i+1)/i)
    pmfs.set(chance,{values,H:entropy(values)})
  }
  return pmfs.get(chance)
}
export function gain(p,w,x){
  if(!p.noisy){
    const masses=new Map()
    for(let i=0;i<w.length;i++){
      const v=p.table[i][x]
      masses.set(v,(masses.get(v)||0)+w[i])
    }
    return entropy([...masses.values()])
  }
  // Mutual information I(model; observation | probe) = H(Y) - E[H(Y|M)].
  const mix=Array(TRIALS+1).fill(0)
  let cond=0
  for(let i=0;i<w.length;i++){
    const {values,H}=pmf(p.table[i][x])
    cond+=w[i]*H
    for(let k=0;k<=TRIALS;k++)mix[k]+=w[i]*values[k]
  }
  return Math.max(0,entropy(mix)-cond)
}
function maxIndex(values){return values.indexOf(Math.max(...values))}
const live=w=>range(w.length).filter(i=>w[i]>0)
export function recommend(p,w){
  if(!p.noisy)return best(p.table,live(w))?.x
  return maxIndex(range(p.table[0].length).map(x=>gain(p,w,x)))
}
function valid(p,s){
  if(!s||(s.ref!==undefined&&(!Number.isInteger(s.ref)||s.ref<-1||s.ref>=p.models.length))||
    (s.focus!==undefined&&typeof s.focus!=='boolean')||!Number.isInteger(s.chosen)||s.chosen<-1||s.chosen>=p.models.length||
    !Number.isInteger(s.x)||s.x<0||s.x>=p.table[0].length||
    !Array.isArray(s.obs)||s.obs.length>p.budget)return false
  const counts=new Map()
  for(const entry of s.obs){
    if(!Array.isArray(entry)||entry.length!==3)return false
    const [x,y,i]=entry, rep=counts.get(x)||0
    if(!Number.isInteger(x)||x<0||x>=p.table[0].length||!Number.isInteger(i)||i<-1||i>=p.models.length||
      !p.noisy&&rep||y!==observe(p,x,rep))return false
    counts.set(x,rep+1)
  }
  return true
}
export function check(p,s){
  if(!valid(p,s))return {ok:false,message:'记录与实验种子不符。请重置实验。'}
  if(s.chosen===-1)return {ok:false,complete:false,message:'请在候选表中选择一个模型作为假说。'}
  const w=posterior(p,s.obs), i=s.chosen, enough=s.obs.length===p.budget
  if(!p.noisy&&w[i]===0){
    const k=conflict(p,s.obs,i), [x,y]=s.obs[k]
    return {ok:false,message:'与第 '+(k+1)+' 次观测冲突。输入 '+identify(p,x)+' 时，该模型预测 '+fmtY(p,p.table[i][x],true)+'，实测 '+fmtY(p,y)+'。'}
  }
  if(p.noisy?w[i]<.95:live(w).length>1){
    const detail=p.noisy?'当前假说后验为 '+pct(w[i])+'，需达到 95%。':'还有 '+live(w).length+' 个候选能解释全部记录。'
    return {ok:false,complete:enough,message:detail+(enough?'预算用尽，可以撤销、重置或换一个有充分依据的假说。':'请补充能区分候选的观测。')}
  }
  const saved=p.budget-s.obs.length
  const bits=Math.log2(w.length)-entropy(w)
  return {ok:true,message:(p.noisy?'后验 '+pct(w[i])+'，'+(p.secret===i?'与真实参数一致。':'达到证据门槛，但此次噪声使结论偏离真实参数。'):'全部观测只支持这个模型。')+'节余 '+saved+' 次，每次平均获得 '+fmt(bits/s.obs.length)+' bit 信息。'}
}
function why(p,s,w,i){
  if(p.noisy){
    const top=maxIndex(w)
    return rule(p,i)+' 的后验为 '+pct(w[i])+'。'+(top===i?'该模型当前支持度最高。':'目前最高的 #'+(top+1)+' 为 '+pct(w[top])+'。')+'\n\n对每组记录，把 p^k(1−p)^(24−k) 乘到该模型权重上，再统一归一化。p 为模型命中率，k 为实测命中数。单组偏差不足以排除一个带噪模型。'
  }
  const k=conflict(p,s.obs,i)
  if(k<0){
    const j=live(w).find(j=>j!==i)
    if(j===undefined)return '所有其他候选均与已有记录冲突，这一假设成立。'
    const x=p.table[i].findIndex((y,x)=>p.table[j][x]!==y)
    return '它和 #'+(j+1)+' 都能解释全部记录。\n用 '+identify(p,x)+' 可以检验。#'+(i+1)+' 预测 '+fmtY(p,p.table[i][x])+'，#'+(j+1)+' 预测 '+fmtY(p,p.table[j][x])+'。'
  }
  const [x,y]=s.obs[k]
  return rule(p,i)+' 与记录 '+(k+1)+' 冲突。\n'+identify(p,x)+' 时，'+calculation(p,i,x)+'，它预测 '+fmtY(p,p.table[i][x])+'，实测 '+fmtY(p,y)+'。'
}
function proof(p,s){
  const w=posterior(p,s.obs)
  if(p.noisy){
    const after=all(p).sort((a,b)=>w[b]-w[a]).map(i=>rule(p,i)+'　'+pct(w[i]))
    const rows=s.obs.map(([x,k],n)=>'第 '+(n+1)+' 组 '+identify(p,x)+'，命中 '+k+'/24，真实概率 '+p.table[p.secret][x]+'%。')
    return '真实参数　'+rule(p,p.secret)+'\n\n'+p.theory+'\n每组按 p^k(1−p)^(24−k) 更新权重。组内组合系数对所有候选相同，归一化时抵消。'+(w[maxIndex(w)]>=.95?'已有候选达到 95% 证据门槛。':'本组数据尚无足够证据。')+'高后验仍有可能出错。\n\n'+rows.join('\n')+'\n\n按后验排序\n'+after.join('\n')
  }
  const actual=live(w).length===1
  let evidence=s.obs.slice()
  if(!actual){
    let ids=all(p)
    evidence=[]
    while(ids.length>1){
      const {x,groups}=best(p.table,ids), y=p.table[p.secret][x]
      ids=groups.get(y);evidence.push([x,y])
    }
  }
  // Remove redundant measurements, retaining an inclusion-minimal certificate.
  for(let i=evidence.length-1;i>=0;i--){
    const trial=evidence.filter((_,k)=>k!==i)
    if(live(posterior(p,trial)).length===1)evidence=trial
  }
  let ids=all(p)
  const rows=evidence.map(([x,y],k)=>{
    const wrong=ids.filter(i=>p.table[i][x]!==y)
    ids=ids.filter(i=>p.table[i][x]===y)
    return (k+1)+'. '+identify(p,x)+' → '+fmtY(p,y)+'。'+calculation(p,p.secret,x)+'。排除 '+wrong.map(i=>'#'+(i+1)).join('、')+'，剩 '+ids.length+' 项。'
  })
  return '唯一匹配　'+rule(p,p.secret)+'\n\n'+p.theory+'\n'+p.sensor+'\n\n'+(actual?'从你的观测中删掉冗余项，保留以下证据。':'目前观测不充分。以下为从初态重新设计的模拟实验，包含尚未收集的读数。')+'\n'+rows.join('\n')+'\n\n候选集已知且完备。每个被排除项至少有一个不同的预测，唯一留下的模型能解释全部证据。'
}
const strategies={
  linear:'试试先把一个通道调到零，或在偏置相同的模型中选择能放大增益差的输入。',
  threshold:'挑一个输入，让一部分候选落在截止区，另一部分进入正响应区。',
  period:'比较不同候选的亮起和熄灭时刻，在两个边沿之间取样。',
  logic:'比较最外层操作，再选输入打开内层的通路。与门遇到 0，或门遇到 1，都会屏蔽另一端。',
  state:'同一个脉冲放在开头与末尾，经过递推的次数不同。注意投影到最终读数后是否仍有差异。',
  ca:'观察各候选二进制规则中不同的位置，尝试让差异出现在可见格的局部邻域。',
  particle:'电荷乘积为零时第一项消失，间距为 3 时第二项消失。想区分指数时要避开 r = 1。',
  lattice:'试试横条纹和竖条纹。将所有自旋反向，X 和 Y 不变而 S 反号。',
  ising:'可让 N 或 D 为零来隔离耦合项。翻中心自旋只改变能量差的符号。',
  noise:'同一设置下可以重复取样。多次观察的联合似然，比一次命中率更能说明问题。'
}
export function hint(p,s,l,focus=''){
  if(!valid(p,s))return '记录无效，请重置实验。'
  if(l===5)return proof(p,s)
  const w=posterior(p,s.obs),ids=live(w)
  if(focus!==''&&all(p).includes(+focus))return why(p,s,w,+focus)
  const ready=p.noisy?Math.max(...w)>=.95:ids.length===1
  if(ready)return l<=2?'已有足够观测。对照记录检查当前假说，再提交。':why(p,s,w,s.chosen<0?maxIndex(w):s.chosen)
  if(!p.noisy&&s.chosen>=0&&!w[s.chosen]){
    if(l===1)return '当前假说和某次测量不相容。'
    if(l===2)return '检查第 '+(conflict(p,s.obs,s.chosen)+1)+' 条记录。'
    if(l===3)return '把这条记录代入当前假说，再按仪器的读数规则处理。注意区分原始物理量和读数。'
    return why(p,s,w,s.chosen)
  }
  if(l===1)return p.noisy?'优先考虑预期命中率分歧很大的输入。单组的偶然波动不一定能否定假说。':'找一个能让候选给出不同读数的输入。注意仪器究竟能读出哪一部分信息。'
  const pair=ids.slice().sort((a,b)=>w[b]-w[a]).slice(0,2)
  if(l===2)return '先比较 '+pair.map(i=>'#'+(i+1)).join(' 和 ')+' 的不同参数。'+p.sensor
  if(l===3)return strategies[p.type]+'\n\n'+(p.noisy?'用不同模型预测 0 到 24 次命中的概率分布。混合分布熵减去各模型分布熵的加权平均，得到期望信息增益。':'对每个可选输入，把预测相同的候选归为一组。优先让最大的一组尽可能小，这样最坏情况下也能取得进展。')
  const x=recommend(p,w)
  const prefix=s.obs.length>=p.budget?'当前预算已用完。撤销或复位后重新规划。':''
  return prefix+'以当前记录估算，试 '+identify(p,x)+'，预期信息增益 '+fmt(gain(p,w,x))+' bit。\n'+(p.noisy?'该输入在当前后验下的期望信息增益最大。':'按不同读数分组，最多剩下 '+best(p.table,ids).width+' 个候选。')
}
export {valid as validate}

// The scope never looks up the hidden generator. Green = samples already taken.
// The optional dashed trace is wholly determined by the player's chosen model.
function scope(p,s){
  const axes=layouts[p.type], values=decode(p.type,s.x), row=p.table[s.chosen], ref=p.table[s.ref]
  const axis=axes?.[0], seconds=values.slice(1)
  const candidates=axis?range(axis[2]-axis[1]+1).map(k=>encode(p.type,[k+axis[1],...seconds])):s.obs.map(o=>o[0]).concat(s.x)
  const count=axis?candidates.length:Math.max(5,candidates.length)
  const points=s.obs.map(([input,y],k)=>[axis?candidates.indexOf(input):k,p.noisy?100*y/TRIALS:y]).filter(pt=>pt[0]>=0)
  const curve=row?candidates.map((x,i)=>[i,row[x]]):[]
  const contrast=ref?candidates.map((x,i)=>[i,ref[x]]):[]
  const items=[...curve,...points,...contrast].map(v=>v[1]), low=Math.min(0,...items), high=Math.max(p.noisy?100:1,...items)
  const X=i=>42+i*265/(count-1), Y=y=>92-75*(y-low)/(high-low)
  const cursor=axis?candidates.indexOf(s.x):candidates.length-1
  const ticks=axis?range(count).filter(i=>i===0||i===count-1||i%Math.ceil(count/6)===0):range(count)
  const fmtTick=y=>p.noisy?fmt(y)+'%':fmt(y)
  const chartLabel=axis?axis[0]+(axes[1]?' · '+axes[1][0]+'='+seconds[0]:''):'取样顺序'
  const caption=p.type==='ca'&&p.level<4?'纵轴为读数编码，左格为最低位':p.noisy?'纵轴为命中率':'纵轴为读数'
  return `<div class="lab-scope">
    <div class="lab-line"><span><i></i> 实测</span>${row?`<span class="lab-forecast">┄ 假说 #${s.chosen+1}</span>`:''}${ref?`<span class="lab-contrast">┄ 对照 #${s.ref+1}</span>`:''}<span>${chartLabel}</span></div>
    <svg viewBox="0 0 325 116" role="img" aria-label="${caption}，横轴为${chartLabel}">
      ${range(5).map(i=>`<path d="M42 ${17+i*18.75}H307"/>`).join('')}
      ${ticks.map(i=>`<path d="M${X(i)} 17V92"/><text x="${X(i)}" y="110" text-anchor="middle">${axis?axis[1]+i:i+1}</text>`).join('')}
      <text x="34" y="21" text-anchor="end">${fmtTick(high)}</text>
      <text x="34" y="96" text-anchor="end">${fmtTick(low)}</text>
      <path d="M42 ${Y(0)}H307" class="lab-zero"/><path class="lab-cursor" d="M${X(cursor)} 10V99"/>
      ${ref?`<polyline class="lab-ref-line" points="${contrast.map(([x,y])=>X(x)+','+Y(y)).join(' ')}"/><circle cx="${X(cursor)}" cy="${Y(ref[s.x])}" r="4.5" class="lab-ref-point"/>`:''}
      ${row?`<polyline points="${curve.map(([x,y])=>X(x)+','+Y(y)).join(' ')}"/><circle cx="${X(cursor)}" cy="${Y(row[s.x])}" r="4" class="lab-guess"/>`:''}
      ${points.map(([x,y])=>`<circle cx="${X(x)}" cy="${Y(y)}" r="4.4"/>`).join('')}
      ${!ref&&!row&&!points.length?`<text x="175" y="59" text-anchor="middle" class="lab-empty">${s.obs.length?'当前切片暂无观测':'等待首次取样'}</text>`:''}
    </svg>
    ${p.noisy||p.type==='ca'&&p.level<4?`<small>${caption}</small>`:''}
  </div>`
}
// This visualization uses only the public inputs and the selected hypothesis.
// It never exposes a hidden state, even when the observable is quantized.
function preview(p,s){
  const model=p.models[s.chosen], vals=decode(p.type,s.x)
  if(p.type==='particle'){
    const [r,q]=vals, d=14+12*r
    return `<svg class="lab-particles" role="img" aria-label="电荷乘积 ${q}，距离 ${r}" viewBox="0 0 290 46">
      <path d="M${145-d} 23h${2*d}" stroke="var(--muted)" stroke-dasharray="3 4"/>
      <circle cx="${145-d}" cy="23" r="15" fill="var(--accent)"/>
      <circle cx="${145+d}" cy="23" r="15" fill="${q<0?'var(--danger)':q===0?'var(--muted)':'var(--accent)'}"/>
      <text x="${145-d}" y="28">+1</text><text x="${145+d}" y="28">${q>0?'+':''}${q}</text>
    </svg>`
  }
  if(!model)return ''
  if(p.type==='state'){
    const [a,b,c]=model
    const trace=[0]
    for(const pulse of vals)trace.push((a*trace.at(-1)+b*pulse+c)%7)
    return `<div class="lab-trace">假说 #${s.chosen+1} 的内部状态<br><b>${trace.join(' → ')}</b></div>`
  }
  if(p.type==='ca'){
    const traces=[automaton(s.x,model[0])]
    if(p.level>=5)traces.push(automaton(traces[0],model[0]))
    return `<div class="lab-trace">假说 #${s.chosen+1} 的演化预测${traces.map(t=>`<div class="lab-strip">${decode('ca',t).map(v=>`<i class="${v?'live':''}">${v}</i>`).join('')}</div>`).join('')}</div>`
  }
  return ''
}
function apparatus(p,s){
  const axes=layouts[p.type], vals=decode(p.type,s.x), spin=spinMode(p), ca=p.type==='ca'
  if(axes)return axes.map(([name,a,b],i)=>`<div class="lab-control">
    <label for="lab-in${i}">${name} = <b>${vals[i]}</b></label>
    <button data-step="-1" data-axis="${i}" aria-label="减小 ${name}" ${vals[i]===a?'disabled':''}>−</button>
    <input type="range" min="${a}" max="${b}" step="1" id="lab-in${i}" data-axis="${i}" value="${vals[i]}">
    <button data-step="1" data-axis="${i}" aria-label="增大 ${name}" ${vals[i]===b?'disabled':''}>+</button>
  </div>`).join('')
  const grid=`<div class="lab-bits ${spin?'lab-spins':ca?'lab-ca':''}">${vals.map((v,i)=>`<button aria-label="翻转${spin?'自旋':ca?'元胞':'输入'} ${i+1}" aria-pressed="${!!v}" data-bit="${i}" class="${(p.type==='ising'&&i===4)||(ca&&p.level>=4&&i===3)?'lab-center':''}">${!spin&&!ca?`<small>${p.type==='logic'?'ABCDE'[i]:'u'+(i+1)}</small>`:''}${spin?(v?'↑':'↓'):v}</button>`).join('')}</div>`
  if(!spin)return grid
  const spins=vals.map(x=>x*2-1), sum=ids=>ids.reduce((n,i)=>n+spins[i],0)
  const pairs=(ids,j)=>ids.reduce((n,i)=>n+spins[i]*spins[i+j],0)
  const stats=p.type==='ising'?[['s',spins[4]],['N',sum([1,3,5,7])],['D',sum([0,2,6,8])]]:[['X',pairs([0,1,3,4,6,7],1)],['Y',pairs(range(6),3)],['S',sum(range(9))]]
  return `<div class="lab-spinbox">${grid}<div><small>点击翻转</small>${stats.map(([k,v])=>`<div>${k} = <b>${v}</b></div>`).join('')}</div></div>`
}
function notebook(p,s,w,assist){
  const recorded=s.obs.map(([x,y,i],k)=>{
    const forecast=i>=0?fmtY(p,p.table[i][x],true):'—'
    const wrong=i>=0&&!p.noisy&&y!==p.table[i][x]
    return `<button class="lab-record" data-record="${x}" aria-label="恢复第${k+1}次输入">
      <span>${k+1}</span><span>${identify(p,x)}</span>
      <span class="${wrong?'lab-wrong':''}">${i>=0?'<small>#'+(i+1)+' </small>':''}${forecast}</span><b>${fmtY(p,y)}</b></button>`
  }).reverse().join('')
  const bits=Math.log2(w.length)-entropy(w)
  return `<section class="panel lab-book">
    <div class="lab-line"><h3>实验记录</h3><button class="chip" data-lab="reset" ${s.obs.length?'':'disabled'}>重置实验</button></div>
    ${recorded?`<div class="lab-record"><span>#</span><span>输入</span><span>预测</span><span>实测</span></div>${recorded}
      <div class="lab-foot">点击记录恢复输入。${assist?'本轮信息增量 '+fmt(bits)+' bit，平均 '+fmt(bits/s.obs.length)+' bit / 次。':''}</div>`:'<div class="lab-foot">首次取样后，预测与实测会并排记录在这里。</div>'}
  </section>`
}
function hypotheses(p,s,w,assist,ctx){
  const n=p.models.length, show=assist&&s.obs.length>0
  const status=show?(p.noisy?'后验权重':'相容 '+live(w).length+' / '+n):n+' 项'
  const list=all(p)
  if(show&&s.focus) list.sort((a,b)=>w[b]-w[a])
  const pin=s.ref>=0
  return `<section class="panel lab-models">
    <div class="lab-line"><h3>候选假说</h3><span class="muted small">${status}</span></div>
    <div class="lab-foot">点击候选查看当前输入下的预测值。${p.noisy?'选择后验 ≥ 95% 的模型提交。':'收集足以唯一确定模型的记录，再提交。'}</div>
    <div class="lab-actions">
      <div class="lab-line"><button class="chip" data-lab="back">仪器 ↑</button>
        ${show?`<button class="chip ${s.focus?'active':''}" aria-pressed="${!!s.focus}" data-lab="sort">${p.noisy?'后验':'相容'}优先</button>`:''}
        ${pin?`<button class="chip" data-lab="pin">对照 #${s.ref+1} ×</button>`:`<button class="chip" data-lab="pin" ${s.chosen<0?'disabled':''}>设为对照</button>`}
      </div>
      ${s.chosen>=0?`<div class="lab-line lab-selected"><strong>假说 #${s.chosen+1}${show&&p.noisy?' · '+pct(w[s.chosen]):''}</strong>${ctx.noHints?'':'<button class="chip" data-lab="why">检验假说</button>'}</div>`:''}
    </div>
    <div class="lab-options">${list.map(i=>{
      const name=p.texts[i]
      const on=s.chosen===i, excluded=show&&!p.noisy&&!w[i]
      const second=i===s.ref?'对照':show&&p.noisy?pct(w[i]):excluded?'冲突':''
      return `<button aria-pressed="${on}" class="${excluded?'lab-excluded':''}" data-model="${i}">
        <span>${i+1}</span><strong>${name}</strong><span>${on?'→ '+fmtY(p,p.table[i][s.x],true):second}</span></button>`
    }).join('')}</div>
  </section>`
}
export function mount(el,p,s,ctx){
  if(!valid(p,s))throw Error('实验状态无效')
  const w=posterior(p,s.obs), assist=ctx.auto&&!ctx.noHints
  const vals=decode(p.type,s.x), row=p.table[s.chosen], ref=p.table[s.ref], last=s.obs.at(-1)
  const used=!p.noisy&&s.obs.some(o=>o[0]===s.x), left=p.budget-s.obs.length
  el.innerHTML=`<div class="lab-main">
    <section class="panel lab-desk">
      <div class="lab-line"><h3>实验台</h3><span class="lab-remain">预算 <b>${left} / ${p.budget}</b></span></div>
      <div class="lab-theory">${p.theory} <b>${p.sensor}</b></div>
      ${scope(p,s)}
      <div class="lab-pad">${apparatus(p,s)}${preview(p,s)}</div>
      <div class="lab-line lab-dial" aria-live="polite"><span>上次读数 <b>${last?fmtY(p,last[1]):'—'}</b></span><span>${row?'#'+(s.chosen+1)+' 预测 <b>'+fmtY(p,row[s.x],true)+'</b>':'未选假说'}</span>${ref?`<span>对照 #${s.ref+1} <b>${fmtY(p,ref[s.x],true)}</b></span>`:''}</div>
      <button class="btn primary" data-lab="sample" ${used||!left?'disabled':''}>${!left?'已用尽预算':used?'此输入已记录':row?'取样验证':'取样'}${!used&&left&&p.noisy?' · 24 次试验':''}</button>
      <div class="lab-line lab-summary">${assist?`<span>预计增益 ${fmt(gain(p,w,s.x))} bit</span>`:'<span>每次取样消耗 1 点</span>'}<button data-lab="models">选择假说 ↓</button></div>
    </section>
    ${notebook(p,s,w,assist)}
  </div>${hypotheses(p,s,w,assist,ctx)}`
  const update=x=>{if(x!==s.x)ctx.set({...s,x})}
  const move=(k,v)=>update(encode(p.type,vals.map((x,i)=>i===k?v:x)))
  const find=q=>el.querySelector(q)
  const on=(attr,fn)=>el.querySelectorAll('[data-'+attr+']').forEach(b=>b.onclick=()=>fn(+b.dataset[attr],b))
  on('step',(inc,b)=>move(+b.dataset.axis,vals[+b.dataset.axis]+inc))
  el.querySelectorAll('input[type=range]').forEach(input=>{
    input.oninput=()=>{input.parentElement.querySelector('b').textContent=input.value}
    input.onchange=()=>move(+input.dataset.axis,+input.value)
  })
  on('bit',k=>update(s.x^(1<<k)))
  on('record',x=>{update(x);document.querySelector('.m-lab .lab-desk')?.scrollIntoView({block:'start'})})
  on('model',i=>ctx.set({...s,chosen:i===s.chosen?-1:i,ref:i===s.ref?-1:s.ref??-1}))
  const handlers={
    sort:()=>ctx.set({...s,focus:!s.focus}),
    pin:()=>{
      if(s.ref>=0)ctx.set({...s,ref:-1})
      else if(s.chosen>=0){
        ctx.set({...s,ref:s.chosen,chosen:-1})
        ctx.toast('已固定对照，请再选一个假说比较预测')
      }
    },
    sample:()=>{const next=sample(p,s);if(next!==s)ctx.set(next)},
    back:()=>find('.lab-desk').scrollIntoView({block:'start'}),
    models:()=>find('.lab-models').scrollIntoView({block:'start'}),
    reset:()=>ctx.set(initial(p)),
    why:()=>ctx.why(String(s.chosen))
  }
  el.querySelectorAll('[data-lab]').forEach(b=>b.onclick=handlers[b.dataset.lab])
}
