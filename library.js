import {code,keys,data,ranks,adaptive} from './catalog.js'
import {btn,esc,clock,icon} from './ui.js'
export function gameRow(g,type,index){
  const id=code(g),resume=type==='在玩',history=type==='历史'
  const info=resume?clock(g.elapsed)+' · 继续推理':history?
    new Date(g.at).toLocaleDateString('zh-CN')+' · '+clock(g.elapsed)+' · '+(g.hints?'提示 '+g.hints+' 次':'无提示'):
    type==='错题'?(g.due<=Date.now()?'待复习':new Date(g.due).toLocaleDateString('zh-CN')+' 复习')+' · 巩固 '+g.step+' 次':esc(g.seed)
  return `<div class="listitem"><img src="assets/${g.key}.webp" alt=""><div><strong>${esc(g.name||data[g.key][0])}</strong><div class="small muted">${data[g.key][0]} · ${ranks[g.level]} · ${info}</div></div><div class="listactions">${btn((resume?'resume:':'play:')+id,resume?'继续':'重玩','compact')}${resume?btn('delete:'+id,'删除','text compact'):history?btn('review:'+index,'复盘','text compact'):type==='收藏'?btn('unstar:'+id,'移除','text compact'):''}</div></div>`
}
export const inProgress=d=>Object.values(d.sessions).sort((a,b)=>b.at-a.at).map(g=>({...g.spec,name:g.p?.name,elapsed:g.elapsed}))
export function library(d,tab,limit){
  const lists={'在玩':inProgress(d),'错题':Object.values(d.misses).sort((a,b)=>a.due-b.due),'收藏':Object.values(d.stars).reverse(),'历史':d.history}
  const empty={'在玩':'开始任意挑战，进度会保存在这里。','错题':'答错或使用提示的题目，会在这里安排复习。','收藏':'在题目右上方轻点星标，留到以后再玩。','历史':'完成第一道题后，可以在这里回看解法。'}
  const entries=lists[tab]
  return `<div class="pagehead"><h1>我的题册</h1>${btn('code','输入题码','text','hash')}</div>
  <div class="tabs">${Object.entries(lists).map(([k,v])=>`<button class="${k===tab?'active':''}" data-act="tab:${k}">${k} ${v.length}</button>`).join('')}</div>
  ${tab==='错题'&&entries.length?'<p class="small muted">优先显示到期题。独立解出后，下次复习间隔逐步延长至 60 天。</p>':''}
  <div class="panel listbox">${entries.slice(0,limit).map((g,i)=>gameRow(g,tab,i)).join('')||`<div class="empty">${icon('book',42)}<p>${empty[tab]}</p>${btn('home','去挑战','primary')}</div>`}</div>
  ${entries.length>limit?btn('moreList','显示更多'):''}`
}
function radar(d){
  const points=(i,v=1,r=98)=>[175+Math.sin(i*Math.PI/3)*r*v,146-Math.cos(i*Math.PI/3)*r*v]
  const poly=v=>keys.map((_,i)=>points(i,typeof v==='number'?v:v[i]).join(',')).join(' ')
  const scores=keys.map(k=>{
    const games=d.history.filter(g=>g.key===k).slice(0,10)
    if(!games.length)return 0
    return games.reduce((a,g)=>a+g.level/7*(g.hints?.65:1)*(g.errors?.8:1),0)/games.length
  })
  return `<svg class="radar" viewBox="0 0 350 296" role="img" aria-label="能力雷达图">${[1,.8,.6,.4,.2].map(v=>`<polygon points="${poly(v)}" stroke="var(--line)" fill="none"/>`).join('')}
  ${keys.map((k,i)=>`<line x1="175" y1="146" x2="${points(i)[0]}" y2="${points(i)[1]}" stroke="var(--line)"/><text fill="currentColor" font-size="14" text-anchor="middle" x="${points(i,1,138)[0]}" y="${points(i,1,125)[1]+5}">${data[k][3]} ${Math.round(100*scores[i])}</text>`).join('')}
  <polygon points="${poly(scores)}" fill="var(--accent)" fill-opacity=".17" stroke="var(--accent)" stroke-width="2.5"/>
  ${scores.map((v,i)=>`<circle cx="${points(i,v)[0]}" cy="${points(i,v)[1]}" r="4" fill="var(--accent)"/>`).join('')}</svg>`
}
export function stats(d){
  const h=d.history,clean=h.filter(g=>!g.hints&&!g.errors),days=Object.keys(d.days).length
  const achievements=[['初见端倪','完成第一题',h.length],['独立证明','无提示且一次通过',clean.length],['六面通才','完成全部六类题型',new Set(h.map(g=>g.key)).size===6],['晨昏不辍','完成 7 次每日挑战',days>=7],['极限突破','独立解出极限题',clean.some(g=>g.level===7)],['温故知新','独立完成一次错题复习',Object.values(d.misses).some(g=>g.step>0)]]
  return `<div class="pagehead"><h1>推理成长</h1>${btn('tab:历史','历史战绩','text','timer')}</div>
  <section class="panel summary">${[['已解题目',h.length],['独立通过',clean.length],['每日挑战',days],['推理时长',clock(h.reduce((s,g)=>s+g.elapsed,0))]].map(([k,v])=>`<div><strong>${v}</strong>${k}</div>`).join('')}</section>
  <div class="split"><section class="panel stack"><h2>能力分布</h2>${radar(d)}<p class="small muted">各取最近 10 题，按平均难度折算成百分制。使用提示计 65%，曾答错再乘 80%。没有记录的维度暂记为 0。</p></section>
  <section class="panel stack"><h2>专项训练</h2>${keys.map(k=>`<button class="practice" data-act="pick:${k}"><img src="assets/${k}.webp" alt="">${data[k][0]}<span class="muted small">推荐 · ${ranks[adaptive(d,k)]}</span></button>`).join('')}</section></div>
  <section class="panel stack"><h2>成就</h2><div class="badges">${achievements.map(([name,detail,yes])=>`<div class="row ${yes?'achieved':'muted'}">${icon('trophy',26)}<div><strong>${name}</strong><div class="small">${detail}</div></div></div>`).join('')}</div></section>`
}
