import {data,engines,keys,ranks,day,daily,code,parseCode,adaptive,record} from './catalog.js'
import {obtain,prewarm} from './queue.js'
import {load,persist,decode,encode} from './storage.js'
import {library,inProgress,stats} from './library.js'
import {$,esc,tool,icon,btn,clock,logo,show,explain,toast,clickSound} from './ui.js'

const app=$('#app'), modal=$('#modal'), root=document.documentElement
const close=()=>modal.close()
const views=['home','library','stats']
let d,g,selected,screen='home',tab='在玩',limit=30,focused,token=0,offline='正在准备离线资源',pendingImport,latest
let lastTick=Date.now(),dayId=day(), reg, waiting=false
const isDark=()=>root.dataset.theme==='dark'
function colors(){
  document.querySelector('meta[name="theme-color"]').content=isDark()?'#111d28':'#f8f8f5'
}
function save(){
  try{persist(d).catch(saveError)}catch{saveError()}
}
function saveError(){toast('本地保存失败，请在设置中导出存档')}
function tick(){
  const t=Date.now()
  if(g&&!document.hidden)g.elapsed+=Math.max(0,Math.min(5,(t-lastTick)/1000))
  lastTick=t
  if($('#clock')&&g)$('#clock').textContent=clock(g.elapsed)
}
function nav(){
  return `<nav aria-label="主导航">${views.map((v,i)=>`<button data-act="${v}" ${v===screen?'aria-current="page"':''}>${icon(['games','book','stats'][i],19)}${['挑战','题册','成长'][i]}</button>`).join('')}</nav>`
}
function header(){
  const mute=d.settings.mute
  return `<header class="sitehead"><div class="wrap bar"><button class="brand" data-act="home">${logo}Deduction</button>${nav()}<div class="controls">${tool('mute',mute?'mute':'volume',mute?'开启音效':'静音')}${tool('theme',isDark()?'sun':'moon',isDark()?'浅色主题':'深色主题')}${tool('settings','settings','设置')}</div></div></header>`
}
function home(){
  const spec=daily(),id=code(spec),done=d.days[spec.daily]
  const open=inProgress(d).filter(x=>code(x)!==id)
  const due=Object.values(d.misses).filter(s=>s.due<=Date.now()).length
  const dt=new Date(spec.daily)
  return `<section class="hero">
    <div class="heroText"><div class="date">${icon('calendar',17)}${dt.getUTCMonth()+1} 月 ${dt.getUTCDate()} 日<span>·</span>星期${'日一二三四五六'[dt.getUTCDay()]}</div>
    <h1>每日挑战</h1>
    <div class="topic">${data[spec.key][0]}<span></span><i class="strength" aria-hidden="true">${[2,3,5,7].map(l=>`<i class="${spec.level>=l?'on':''}"></i>`).join('')}</i>${ranks[spec.level]}</div>
    ${btn('daily',d.sessions[id]?'继续挑战':done?'再次挑战':'开始挑战','launch',done?'ok':'play')}</div>
    </section>
    ${open.length||due?`<div class="continue">${open.length?`<button data-act="resume:${code(open[0])}">${icon('play',16)}<b>继续游戏</b><span>${esc(open[0].name||data[open[0].key][0])} · ${clock(open[0].elapsed)}</span></button>`:''}${due?btn('tab:错题',due+' 题待复习','text compact','timer'):''}</div>`:''}
    <div class="sectionhead"><h2>自由挑战</h2><div>${btn('code','输入题码','text','hash')}${btn('mix','混合训练','text','shuffle')}</div></div>
    <div class="games">${keys.map(k=>`<button data-act="pick:${k}" class="gamecard ${k}"><img width="120" height="120" src="assets/${k}.webp" alt=""><span><strong>${data[k][0]}</strong><small>${data[k][1]}</small></span></button>`).join('')}</div>
    <div class="status" data-offline>${icon('cloud',16)} ${esc(offline)}</div>`
}
function render(top=false){
  colors()
  document.body.classList.toggle('playing',!!g)
  if(g){gamePage();return}
  app.innerHTML=header()+'<main class="wrap page">'+(screen==='home'?home():screen==='stats'?stats(d):library(d,tab,limit))+'</main>'
  if(top)window.scrollTo(0,0)
}
function go(page){
  if(g){tick();save()}
  g=null;close();token++;screen=page;limit=30;render(true)
}
function toggle(id,label,on,small=''){
  return `<button class="toggle" role="switch" aria-checked="${!!on}" data-act="${id}"><span>${label}${small?'<small>'+small+'</small>':''}</span><i></i></button>`
}
function choose(k){
  const key=k==='mix'?keys[crypto.getRandomValues(new Uint8Array(1))[0]%keys.length]:k
  selected={key,level:d.settings.adaptive?adaptive(d,key):d.settings.lastLevel,variant:'',noHints:d.settings.noHints,mix:k==='mix'}
  picker()
}
function picker(){
  const {key:k,level,variant,noHints,mix}=selected,variants=engines[k].variants||[]
  show(mix?'混合训练':data[k][0],`
    <div class="intro"><img src="assets/${k}.webp" alt=""><div>${mix?'<strong>'+data[k][0]+'</strong>':''}<p>${data[k][2]}</p></div></div>
    <div class="field"><b>难度</b><span class="small muted">推荐 · ${ranks[adaptive(d,k)]}</span></div>
    <div class="ranks">${ranks.slice(1).map((r,i)=>`<button aria-pressed="${i+1===level}" data-act="level:${i+1}">${r}</button>`).join('')}</div>
    ${!mix&&variants.length?`<div class="field"><b>专项训练</b></div><div class="row subs">${[['','随机'],...variants].map(([v,t])=>`<button class="chip${v===variant?' active':''}" data-act="variant:${v}">${esc(t)}</button>`).join('')}</div>`:''}
    ${toggle('noHints','无提示挑战',noHints,'完成前关闭提示和反证讲解')}`,
    btn('start','开始游戏','primary wide','play'))
}
function settings(){
  show('设置',`<div class="settings">
    ${toggle('theme','深色主题',isDark())}${toggle('mute','游戏音效',!d.settings.mute)}
    ${toggle('auto','自动基础排除',d.settings.auto,'关联矩阵自动标记行列冲突')}
    ${toggle('adaptive','自适应难度',d.settings.adaptive,'两次独立解出后升级，连续出错时降低难度')}
    <h3>本机存档</h3><p class="muted small">进度自动保存在当前浏览器。换设备或从 Safari 切换到主屏幕前，建议先备份。</p>
    <div class="row">${btn('export','导出存档','','share')}${btn('import','导入存档')}</div>
    <h3>离线游玩</h3><p class="muted small" data-offline>${esc(offline)}</p>
    <div class="row">${btn('audit','检查完整性')}${btn('update',waiting?'应用更新':'检查更新')}</div>
    <p class="muted small">在 iPhone 上用 Safari 打开游戏，轻点分享，选择「添加到主屏幕」。请在主屏幕打开一次，确认离线准备完成后再断网。</p></div>`)
}
function inputCode(){
  show('输入题码',`<p class="muted">粘贴分享链接或完整题码，在本机生成相同题目。</p><input id="seedInput" class="input" maxlength="256" autocapitalize="off" autocomplete="off" spellcheck="false" placeholder="grid.3._.ABC123"><p class="error" id="seedError"></p>`,btn('decode','打开题目','primary wide'))
  $('#seedInput').focus()
}
function share(){
  const id=code(g.spec)
  show('分享题目',`<p class="muted">只分享题目，不包含你的笔记、进度或答案。</p><input id="shareInput" class="input mono" value="${id}" readonly>`,btn('copy','复制题码')+btn('copyUrl','分享链接','primary','share'))
}
async function copy(link){
  const id=code(g.spec),text=link?location.href.split('#')[0]+'#p='+id:id
  if(link&&navigator.share){
    try{await navigator.share({title:'Deduction · '+data[g.spec.key][0],url:text});return}
    catch(err){if(err.name==='AbortError')return}
  }
  try{await navigator.clipboard.writeText(text);close();toast('已复制')}
  catch{$('#shareInput').value=text;$('#shareInput').select()}
}
async function begin(request,restart=false){
  const {key,level,seed,variant='',daily:date}=request
  const spec={key,level,seed,variant,...date&&{daily:date}}
  const old=seed&&d.sessions[code(spec)]
  if(old&&!restart&&old.p){if(date)old.spec.daily=date;activate(old);return}
  if(!old&&Object.keys(d.sessions).length>=100){
    explain('暂存已满','你已有 100 局未完成的挑战，请先完成或移除其中一局。',btn('tab:在玩','整理题册'));return
  }
  const seq=++token
  show('准备题目','<div class="wait">正在生成并验证题目…</div>')
  try{
    const next=await obtain({...spec,used:[...Object.keys(d.sessions),...d.history.map(code),...Object.keys(d.stars),...Object.keys(d.misses)]})
    if(seq!==token||!modal.open)return
    const game=old&&!restart?{...old,p:next.p}:{
      ...next,s:engines[key].initial(next.p),undo:[],redo:[],base:null,elapsed:0,hints:0,depth:0,errors:0,
      note:'',noHints:!!request.noHints,mix:!!request.mix,at:Date.now()
    }
    if(date)game.spec.daily=date
    activate(game)
  }catch(e){
    if(seq===token)explain('无法打开题目','请重试或换一道题。\n'+String(e.message))
    console.error(e)
  }
}
function activate(game){
  if(g)tick()
  close();g=game;g.at=lastTick=Date.now();d.sessions[code(g.spec)]=g
  screen='home';save();render();window.scrollTo(0,0)
}
function gamePage(){
  const {key,level}=g.spec,star=d.stars[code(g.spec)]
  app.innerHTML=`<header class="sitehead"><div class="wrap bar playbar">
  ${tool('home','back','返回大厅')}<b>${data[key][0]}</b><span class="timer mono" id="clock">${clock(g.elapsed)}</span>
  <div class="controls">${tool('rules','help','玩法说明')}${tool('star','star',star?'取消收藏':'收藏',star?'filled':'')}${tool('menu','more','更多操作')}</div>
  </div></header>
  <main class="wrap board"><div class="gametitle"><h1>${esc(g.p.name)}</h1><span>${g.noHints?'无提示 · ':''}${g.spec.daily?'每日 · ':''}${ranks[level]}</span></div>
  <div id="assuming"></div><div id="arena" class="m-${key}"></div></main>
  <footer id="tools"></footer>`
  refresh()
}
function refresh(){
  const {key}=g.spec
  $('#assuming').innerHTML=g.base?`<div class="branch"><b>假设中</b>${btn('discard','放弃','compact')}${btn('adopt','采纳','compact primary')}</div>`:''
  const bar=(act,i,label,disabled=false,active=false)=>`<button data-act="${act}" ${disabled?'disabled':''} class="${active?'lit':''}">${icon(i,21)}<span>${label}</span></button>`
  $('#tools').innerHTML=`<div class="toolbar">${bar('undo','undo','撤销',!g.undo.length)}${bar('redo','redo','重做',!g.redo.length)}${bar('notes','notes','笔记',false,!!g.note)}${bar('assume','fork',g.base?'返回':'假设',false,g.base)}${bar('hint','bulb','提示',g.noHints)}${btn('submit','提交','primary')}</div>`
  const el=$('#arena'), game=g
  const scrollers=Array.from(el.querySelectorAll('*')).filter(n=>n.scrollLeft||n.scrollTop).map(n=>[n.className,n.scrollLeft,n.scrollTop])
  const ctx={set:s=>{if(game===g)change(s)},show:explain,toast,finish:submit,why:f=>hints(4,f||''),auto:d.settings.auto,assuming:!!g.base,noHints:g.noHints}
  engines[key].mount(el,g.p,g.s,ctx)
  for(const [c,x,y] of scrollers){
    const node=Array.from(el.querySelectorAll('*')).find(n=>n.className===c&&(n.scrollWidth>n.clientWidth||n.scrollHeight>n.clientHeight))
    if(node){node.scrollLeft=x;node.scrollTop=y}
  }
}
function change(state){
  g.undo.push(g.s)
  if(g.undo.length>90)g.undo.shift()
  g.s=state;g.depth=0;g.redo=[];g.at=Date.now();save();refresh()
}
function history(from,to){
  if(!g[from].length)return
  g[to].push(g.s);g.s=g[from].pop();g.depth=0;save();refresh()
}
function branch(keep){
  if(!g.base)return
  const {s,undo,redo}=g.base
  g.base=null;g.undo=undo;g.redo=redo
  if(keep){g.undo.push(s);if(g.undo.length>90)g.undo.shift();g.redo=[]}else g.s=s
  g.depth=0;close();save();refresh()
}
function options(){
  show('本局操作',`<div class="stack">${btn('share','分享题目','', 'share')}${btn('settings','游戏设置','', 'settings')}${btn('again','重新开始','', 'redo')}${btn('another','换一道题','', 'shuffle')}</div>`)
}
function hints(level,focus=''){
  if(g.noHints)return
  focused=focus
  if(level===5){
    explain('查看完整解法','本题会记为使用提示，并进入复习列表。',btn('close','再想想')+btn('proof','查看解法','primary'));return
  }
  reveal(level,focus)
}
function reveal(level,focus=''){
  const txt=engines[g.spec.key].hint(g.p,g.s,level,focus)
  g.hints++;g.depth=Math.max(g.depth,level);save()
  explain(['','观察范围','相关线索','推理方法','关键推演','完整解法'][level]+' · '+level+'/5',txt,
    btn('close','返回推理')+(level<5?btn('deeper:'+(level+1),level===4?'完整解法':'再提示一点','primary'):''))
}
function submit(){
  if(g.base){
    explain('仍在假设中','先决定是否保留这条推理分支，再提交正式答案。',btn('discard','放弃假设')+btn('adopt','采纳假设','primary'));return
  }
  const {key}=g.spec,id=code(g.spec)
  const result=engines[key].check(g.p,g.s)
  tick()
  const info=()=>({...g.spec,name:g.p.name,elapsed:Math.floor(g.elapsed),hints:g.hints,errors:g.errors})
  if(!result.ok){
    const partial=result.complete===false
    if(!partial){g.errors++;d.misses[id]={...info(),step:0,due:Date.now()+864e5};save()}
    explain(partial?'还差一步':'需要再推敲',g.noHints&&!partial?'当前答案未能满足全部条件。无提示挑战中请自行核对。':result.message,btn('close','继续推理','primary'));return
  }
  if(!d.settings.mute)clickSound(true)
  const finished=g;latest=finished
  record(d,{...info(),state:g.s,note:g.note,trail:g.undo.slice(-90)})
  if(d.history[30])delete d.history[30].trail
  delete d.sessions[id];g=null;save();render(true)
  show('推理完成',`<div class="success">${icon('trophy',46)}<h3>${esc(finished.p.name)}</h3><p>${ranks[finished.spec.level]} · ${clock(finished.elapsed)} · ${finished.hints?'提示 '+finished.hints+' 次':'无提示'} · ${finished.errors?'修正 '+finished.errors+' 次':'一次通过'}</p></div><div class="proof">${esc(result.message)}</div>`,btn('review:0','解题复盘')+btn('next','下一题','primary'))
}
function another(game){
  const key=game.mix?keys.filter(k=>k!==game.spec.key)[crypto.getRandomValues(new Uint8Array(1))[0]%5]:game.spec.key
  begin({key,variant:game.spec.variant,level:d.settings.adaptive?adaptive(d,key):game.spec.level,noHints:game.noHints,mix:game.mix})
}
async function review(i){
  const item=d.history[i],seq=++token
  const {p}=await obtain(parseCode(code(item)))
  if(seq!==token)return
  const e=engines[item.key]
  if(item.state&&!e.validate(p,item.state))return explain('无法复盘','战绩与题目版本不一致。')
  explain('解题复盘 · '+p.name,[p.rules,'解题时间 '+clock(item.elapsed)+' · 提示 '+item.hints+' 次 · 修正 '+item.errors+' 次',item.note?'笔记\n'+item.note:'',e.hint(p,item.state||e.initial(p),5)].filter(Boolean).join('\n\n'),btn('close','完成')+(item.trail?.length?btn('replay:'+i,'我的步骤'):'' )+btn('play:'+code(item),'重玩','primary'))
}
async function replay(i){
  const item=d.history[i],seq=++token
  const {p}=await obtain(parseCode(code(item)))
  if(seq!==token)return
  const e=engines[item.key],steps=[...item.trail,item.state]
  if(!steps.every(s=>e.validate(p,s)))return explain('无法回放','步骤与题目版本不一致。仍可通过战绩查看解题证明。')
  show('我的步骤 · '+p.name,'<div id="movie" class="m-'+item.key+'" inert></div>',
    '<div class="seek"><button class="chip" id="prev">上一步</button><input type="range" min="0" max="'+(steps.length-1)+'" aria-label="回放进度" id="seek"><button class="chip" id="next">下一步</button></div><span class="small muted" id="frame"></span>'+btn('review:'+i,'解题证明'))
  const draw=k=>{
    const count=steps.length-1
    $('#seek').value=k;$('#prev').disabled=k===0;$('#next').disabled=k===count
    $('#frame').textContent='第 '+k+' / '+count+' 步'
    e.mount($('#movie'),p,steps[k],{auto:d.settings.auto,noHints:true,assuming:false})
  }
  $('#seek').oninput=ev=>draw(+ev.target.value)
  $('#prev').onclick=()=>draw(+$('#seek').value-1)
  $('#next').onclick=()=>draw(+$('#seek').value+1)
  draw(steps.length-1)
}
function exportSave(){
  tick()
  const url=URL.createObjectURL(new Blob([encode(d)],{type:'application/json'})),a=document.createElement('a')
  a.href=url;a.download='Deduction-'+day()+'.json';a.click()
  setTimeout(()=>URL.revokeObjectURL(url),30000)
}
$('#import').onchange=async e=>{
  const file=e.target.files[0];e.target.value=''
  if(!file)return
  const seq=++token
  try{
    if(file.size>25*1024*1024)throw Error('存档超过 25 MB')
    const raw=decode(await file.text())
    show('检查存档','正在验证题码、进度和撤销记录…')
    for(const game of Object.values(raw.sessions)){
      const {p}=await obtain(parseCode(code(game.spec)))
      if(seq!==token||!modal.open)return
      const mode=engines[game.spec.key]
      for(const s of [game.s,...game.undo,...game.redo,...(game.base?[game.base.s,...game.base.undo,...game.base.redo]:[])]){
        if(!mode.validate(p,s))throw Error('题目进度与题码不匹配')
      }
      game.p=p
    }
    pendingImport=raw
    show('恢复存档',`<p>将用导入的 ${raw.history.length} 条战绩和 ${Object.keys(raw.sessions).length} 局进度替换本机存档，建议先导出当前记录。</p>`,btn('export','先备份')+btn('restore','确认恢复','primary'))
  }catch(e){explain('导入失败','本机存档未改变。请检查文件是否完整，或更新游戏后再试。')}
}
function offlineStatus(text){
  offline=text
  document.querySelectorAll('[data-offline]').forEach(n=>{n.innerHTML=icon('cloud',16)+' '+esc(text)})
}
function audit(){
  if(!reg?.active){offlineStatus('离线资源尚未就绪');if(reg&&!reg.installing)update();return}
  offlineStatus('正在逐项核验离线资源…')
  reg.active.postMessage('audit')
}
async function install(){
  if(!('serviceWorker'in navigator)){offlineStatus('当前环境不支持离线缓存');return}
  try{
    navigator.serviceWorker.onmessage=e=>{
      if(e.data.type==='integrity')offlineStatus(e.data.ok?'已就绪，可离线游玩':'资源不完整，请联网后重新检查')
    }
    reg=await navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'})
    function updateNotice(){
      if(reg.waiting&&navigator.serviceWorker.controller){
        waiting=true
        if($('#modal [data-act=update]'))$('#modal [data-act=update]').textContent='应用更新'
        toast('新版本可用，请在设置中应用更新')
      }
    }
    reg.addEventListener('updatefound',()=>reg.installing?.addEventListener('statechange',updateNotice))
    updateNotice()
    const cutoff=setTimeout(()=>{if(!reg.active)offlineStatus('首次缓存未完成，请联网后检查更新')},25000)
    await navigator.serviceWorker.ready;clearTimeout(cutoff);audit()
  }catch{offlineStatus('离线缓存失败，请联网重试')}
}
async function update(){
  if(reg?.waiting){
    tick();await persist(d)
    navigator.serviceWorker.addEventListener('controllerchange',()=>location.reload(),{once:true})
    reg.waiting.postMessage('activate');return
  }
  try{
    if(!reg)return await install()
    await reg.update();toast(reg.waiting?'新版本已就绪':reg.installing?'正在下载更新':'已检查更新')
  }catch{toast('请联网后再试')}
}
async function action(cmd){
  const [a,x]=cmd.split(':')
  if(views.includes(a))return go(a)
  switch(a){
    case 'close':token++;close();break
    case 'tab':tab=x;go('library');break
    case 'moreList':limit+=30;render();break
    case 'review':return review(+x)
    case 'replay':return replay(+x)
    case 'pick':choose(x);break
    case 'mix':choose('mix');break
    case 'start':d.settings.lastLevel=selected.level;d.settings.noHints=selected.noHints;return begin(selected)
    case 'level':selected.level=Number(x);picker();break
    case 'variant':selected.variant=x;picker();break
    case 'noHints':selected.noHints=!selected.noHints;picker();break
    case 'daily':return begin(daily())
    case 'settings':settings();break
    case 'theme':
      root.dataset.theme=isDark()?'light':'dark'
      try{localStorage.setItem('dd-theme',root.dataset.theme)}catch{}
      render();if(modal.open)settings();break
    case 'mute':case 'auto':case 'adaptive':
      d.settings[a]=!d.settings[a];save();render()
      if(modal.open)settings();else if(a==='mute')toast(d.settings.mute?'已静音':'已开启音效')
      break
    case 'audit':audit();break
    case 'update':return update()
    case 'export':exportSave();break
    case 'import':$('#import').click();break
    case 'restore':{
      const imported=pendingImport
      if(!imported)return
      await persist(imported);d=imported;pendingImport=null;g=null;go('home');toast('存档已恢复');break
    }
    case 'code':inputCode();break
    case 'decode':{
      const parsed=parseCode($('#seedInput').value)
      if(!parsed){$('#seedError').textContent='题码无效，请复制完整内容。';return}
      return begin(parsed)
    }
    case 'play':case 'resume':return begin(parseCode(x))
    case 'delete':explain('移除进度','将删除本题的操作和笔记，保留历史战绩及收藏。',btn('close','取消')+btn('confirmDelete:'+x,'移除','primary'));break
    case 'confirmDelete':delete d.sessions[x];close();save();render();break
    case 'unstar':delete d.stars[x];save();render();break
    case 'next':return another(latest)
    case 'menu':options();break
    case 'rules':explain(data[g.spec.key][0],g.p.rules+'\n\n工具栏中的「假设」会创建临时分支，允许试错后整体放弃或采纳。'+(g.noHints?' 本局已关闭提示。':' 提示按五级递进，最后一级展示解法。'));break
    case 'again':explain('重新开始','清除这局的操作、计时和笔记，保留题目与历史战绩。',btn('close','取消')+btn('restart','重新开始','primary'));break
    case 'restart':return begin({...g.spec,noHints:g.noHints,mix:g.mix},true)
    case 'another':return another(g)
    case 'share':share();break
    case 'copy':case 'copyUrl':return copy(a==='copyUrl')
    case 'star':{
      const id=code(g.spec)
      if(d.stars[id])delete d.stars[id]
      else d.stars[id]={...g.spec,name:g.p.name}
      save();render();toast(d.stars[id]?'已收藏到题册':'已取消收藏');break
    }
    case 'undo':history('undo','redo');break
    case 'redo':history('redo','undo');break
    case 'assume':
      if(g.base)explain('结束假设','放弃可回到进入假设前的状态，采纳会保留当前操作。',btn('discard','放弃')+btn('adopt','采纳','primary'))
      else{g.base={s:g.s,undo:g.undo,redo:g.redo};g.undo=[];g.redo=[];save();refresh();toast('已进入假设分支')}
      break
    case 'discard':case 'adopt':branch(a==='adopt');break
    case 'notes':
      show('推理笔记',`<textarea id="scratch" class="input" maxlength="12000" rows="8" placeholder="记录假设、反例或下一步思路…">${esc(g.note)}</textarea>`,btn('close','完成','primary'))
      $('#scratch').oninput=e=>{g.note=e.target.value;save();$('[data-act="notes"]').classList.toggle('lit',!!g.note)}
      $('#scratch').focus();break
    case 'hint':hints(Math.min(4,g.depth||1));break
    case 'deeper':hints(+x,focused);break
    case 'proof':reveal(5,focused);break
    case 'submit':submit();break
  }
}
document.addEventListener('click',e=>{
  const b=e.target.closest('button')
  if(b&&d&&!d.settings.mute)clickSound()
  if(b?.dataset.act)action(b.dataset.act).catch(err=>{console.error(err);explain('未能完成操作','请返回后重试。当前进度已保留。')})
  else if(e.target===modal){
    const r=modal.getBoundingClientRect()
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom){token++;close()}
  }
})
modal.oncancel=()=>token++
document.addEventListener('keydown',e=>{
  if(e.key==='Enter'&&e.target.id==='seedInput')action('decode')
  if(!modal.open&&g&&(e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='z'&&!['INPUT','TEXTAREA'].includes(e.target.tagName)){
    e.preventDefault();action(e.shiftKey?'redo':'undo')
  }
})
function fromHash(){
  if(!location.hash.startsWith('#p='))return
  const target=parseCode(location.hash)
  historyReplace()
  if(target)begin(target);else toast('分享题码无效')
}
function historyReplace(){window.history.replaceState(null,'',location.pathname+location.search)}
async function boot(){
  d=await load()
  render()
  install();prewarm();fromHash()
  window.addEventListener('hashchange',fromHash)
  window.addEventListener('pagehide',()=>{tick();if(g)save()})
  document.addEventListener('visibilitychange',()=>{lastTick=Date.now();if(g)save()})
  setInterval(()=>{
    tick()
    if(dayId!==day()&&!g){dayId=day();render()}
  },1000)
  setInterval(()=>{if(g&&!document.hidden)save()},12000)
}
boot().catch(e=>{console.error(e);app.textContent='无法读取本机存档，请更新后重新打开。'})
