import {rng} from '../core.js'
import {seq,num,refs,trim,trace,names,trackMotion} from './dossier.js'
export const variants=[['gallery','展柜失窃'],['archive','档案泄露'],['mobile','移动展车']]
const settings={
  gallery:{
    titles:['深海馆的空展柜','封存时刻','新展前夜','失物编号'],
    things:['蓝晶标本','远洋徽章','观测手稿','古币样本','彗星吊坠','青釉杯'],
    tools:['镊夹','折尺','磁环','套筒','吸盘','探针'],
    action:'独自从中厅的展柜取走了',verb:'取走藏品',
    rule:'取走藏品只需一个时段，行动时必须身处中厅。'
  },
  archive:{
    titles:['未登记的副本','静默阅览室','异常的存取记录','密卷回声'],
    things:['航图底稿','未公开的星表','探测器蓝图','极地勘测图','修复配方','馆藏目录'],
    tools:['纸带机','影印仪','微缩镜','扫描笔','刻录机','投影台'],
    action:'独自在中厅非法复制了',verb:'启动复制',
    rule:'复制占用连续两个时段，两段都必须在中厅。填报开始时刻，痕迹由启动时的涂层决定，最后一个时段不能启动。'
  },
  mobile:{
    titles:['消失在巡展途中','流转的保管箱','巡游终点','流动展厅'],
    things:['月岩切片','黄铜星盘','航海日记','极光底片','青铜鸟','火山灰样本'],
    tools:['滑扣','升降杆','绞盘','旋柄','转盘','机械爪'],
    action:'独自从巡展车上取走了',verb:'取走展品',
    rule:'取走展品只需一个时段，行动时必须与展车同处一个房间。展车每个时段所在的房间列在路线表中。'
  }
}
const jobs=[
  ['策展人','想掩盖前期登记错误'],['鉴定师','想抢先发表鉴定结论'],['经纪人','受人委托搜集稀有资料'],
  ['修复师','想私下试验新工艺'],['研究员','想抢在同行前完成研究'],['摄影师','想拿到独家素材'],
  ['馆员','想掩盖早先的保管失误'],['编目员','想核实一条被质疑的记录'],['收藏家','想为私人收藏制作复刻品'],
  ['记者','想取得独家报道线索'],['设计师','想把原型用在私人项目中'],['实习生','急于提交未经批准的研究']
]
const rooms=['中厅','北廊','东室','南廊','西室'], layers=['甲','乙','丙','丁']
const colors=['青','紫','赤','银','金','蓝']
const fields=['person','time','tool','trace'],labels=['行动者','行动时刻','工具','关键物证']
const at=(p,f,k)=>f==='person'?p.people[k].name:f==='time'?p.times[k]:f==='tool'?p.tools[k].name:f==='trace'?p.residue[k]+'色粉末':f==='layer'?layers[k]+'层':rooms[k]
const dims=p=>[p.people.length,p.times.length,p.tools.length,p.residue.length]
const active=(p,i,t)=>p.people[i].path[t]===p.target[t]&&(p.v!=='archive'||p.people[i].path[t+1]===0)
function worlds(p){
  const results=[]
  p.people.forEach((a,i)=>p.times.forEach((_,t)=>{
    if(active(p,i,t))for(const k of a.access)results.push({person:i,time:t,tool:k,trace:p.tools[k].marks[p.layer[t]]})
  }))
  return results
}
function path(p,r){
  for(let attempt=0;attempt<30;attempt++){
    const route=[]
    for(let t=0;t<p.times.length;t++){
      const prev=route[t-1]||0
      const choices=prev===0?[0,1,2,3,4]:[0,prev]
      if(p.v==='archive')choices.push(0,0,0)
      if(p.v==='mobile'&&choices.includes(p.target[t]))choices.push(p.target[t])
      route.push(r.pick(choices))
    }
    const visits=route.filter((x,t)=>x===p.target[t]&&(p.v!=='archive'||route[t+1]===0)).length
    if(visits>0 && new Set(route).size>1)return route
  }
  return p.target.slice()
}
function build(seed,l,variant,r){
  const v=variants.find(a=>a[0]===variant)?.[0]||r.pick(variants)[0], scene=settings[v]
  const n=[0,3,4,4,5,5,6,7][l],m=[0,3,4,5,5,6,7,8][l]+(v==='archive'?1:0),k=[0,3,3,4,4,4,5,6][l],d=l<=2?2:l<6?3:4
  const h=15+r.int(6),step=r.pick([10,15,20]),crew=r.shuffle(jobs),roster=r.shuffle(names)
  const times=seq(m).map(i=>{const t=h*60+i*step;return Math.floor(t/60)+':'+String(t%60).padStart(2,'0')})
  const layer=r.shuffle(times.map((_,t)=>t%d))
  const target=times.map((_,t)=>v==='mobile'&&t%2===0?1+r.int(4):0)
  // Each tool leaves a deterministic powder under each coating. A single
  // coating never confuses two tools. Column order is shuffled per world.
  const mix=r.shuffle(seq(k)),shift=r.shuffle(seq(k)).slice(0,d)
  const tools=r.shuffle(scene.tools).slice(0,k).map((name,i)=>({name,marks:shift.map(u=>mix[(i+u)%k])}))
  const p={name:r.pick(scene.titles),thing:r.pick(scene.things),v,level:l,tools,layer,target,times,residue:r.shuffle(colors).slice(0,k)}
  p.people=seq(n).map(i=>({name:roster[i],role:crew[i][0],motive:crew[i][1],path:path(p,r),
    access:r.shuffle(seq(k)).slice(0,Math.ceil(k*(l>=5?.8:.64))).sort((a,b)=>a-b)}))
  // Preserve physical connectivity even when a time column had no visits.
  for(let t=0;t<m-(v==='archive'?1:0);t++){
    if(!p.people.some((_,i)=>active(p,i,t))){
      const person=p.people[r.int(n)]
      person.path[t]=target[t]
      if(v==='archive')person.path[t+1]=0
      if(target[t])for(const j of [t-1,t+1])if(j>=0&&j<m)person.path[j]=0
    }
  }
  for(let j=0;j<k;j++)if(!p.people.some(a=>a.access.includes(j)))r.pick(p.people).access.push(j)
  p.rules='只有一人行动，且未借用他人的工具。'+scene.rule+' 所有工具都与目标同处一室，只能由有权限的人操作。每次行动会留下且只留下一种显色粉末，按涂层查表。\n\n地图、轨迹、权限及显色表可靠。卷宗中的设备记录都为真，行动者的证言为假，其余人只说真话。每人一条证言。一个复合陈述只判断整体真假。动机仅用于理解案情。\n\n选定人、时、工具、粉末，再勾选足够且没有多余项的证据链。基础表格默认可用。'
  return p
}
function atom(p,w,a){
  let value
  switch(a.f){
    case 'room':value=p.people[w.person].path[a.when];break
    case 'target':value=p.target[w.time];break
    case 'layer':value=p.layer[w.time];break
    case 'before':return (w.time<a.limit)!==a.neg
    case 'skill':return p.people[w.person].access.includes(a.key)!==a.neg
    default:value=w[a.f]
  }
  return a.list.includes(value)!==a.neg
}
const join=(o,x,y)=>o==='xor'?x!==y:o==='or'?x||y:o==='iff'?x===y:o==='if'?!x||y:x
function statement(p,w,c){
  const x=atom(p,w,c.a)
  return c.b?join(c.op,x,atom(p,w,c.b)):x
}
function passes(p,w,c){
  return statement(p,w,c)===(w.person!==c.speaker)
}
function text(p,a){
  if(a.f==='before')return '行动时刻'+(a.neg?'不早于':'早于')+p.times[a.limit]
  if(a.f==='skill')return '行动者'+(a.neg?'没有':'拥有')+p.tools[a.key].name+'的使用权'
  const what=a.f==='room'?'行动者在 '+p.times[a.when]+' 所处的房间':a.f==='target'?'行动时的展车位置':a.f==='layer'?'行动时的涂层':labels[fields.indexOf(a.f)]
  const values=a.list.map(i=>at(p,a.f,i))
  if(values.length===1)return what+(a.neg?'不是':'是')+values[0]
  return what+(a.neg?'不属于':'属于')+'「'+values.join('、')+'」'
}
export function clueText(p,c){
  if(!c.b&&c.speaker!==-1&&c.a.f==='person'&&c.a.neg&&c.a.list.length===1&&c.speaker===c.a.list[0])return '我不是行动者。'
  const x=text(p,c.a)
  if(!c.b)return x+'。'
  const y=text(p,c.b)
  return '① '+x+'　② '+y+'。'+({xor:'恰好一项成立。',or:'至少一项成立。',iff:'两项同真或同假。',if:'若①为真，则②为真。'})[c.op]
}
function chooseAtom(p,r){
  const f=r.pick([...fields,...fields,'before','layer','room','skill',...(p.v==='mobile'?['target']:[])])
  const neg=r()<.3
  if(f==='before')return {f,neg,limit:1+r.int(p.times.length-(p.v==='archive'?2:1))}
  if(f==='skill')return {f,neg,key:r.int(p.tools.length)}
  let n=f==='room'||f==='target'?5:f==='layer'?p.tools[0].marks.length:dims(p)[fields.indexOf(f)]
  const a={f,neg,list:r.shuffle(seq(n)).slice(0,p.level>1&&n>3&&r()<.62?Math.floor(n/2):1)}
  if(f==='room')a.when=r.int(p.times.length)
  return a
}
function proposal(p,r,speaker){
  const a=chooseAtom(p,r), c={speaker,a}
  if(r()<[0,0,.04,.16,.31,.5,.68,.84][p.level]){
    const b=chooseAtom(p,r)
    if(b.f===a.f)return
    c.b=b;c.op=r.pick(['or','xor',...(p.level>3?['iff','if']:[])])
  }
  if(!passes(p,p.answer,c)){
    if(c.b)return
    a.neg=!a.neg
  }
  return c
}
function quality(p,rows,clues){
  const domains=fields.map(f=>new Set(rows.map(w=>w[f])))
  let openings=0,rounds=0
  for(let cycle=0;cycle<30;cycle++){
    let changed=false
    const old=domains.map(d=>d.size)
    const candidates=rows.filter(w=>fields.every((f,i)=>domains[i].has(w[f])))
    for(const c of clues){
      const left=candidates.filter(w=>passes(p,w,c))
      if(cycle===0&&fields.some(f=>left.every(w=>w[f]===left[0][f])))openings++
      fields.forEach((f,i)=>{
        const supported=new Set(left.map(w=>w[f]))
        for(const x of domains[i])if(!supported.has(x)){domains[i].delete(x);changed=true}
      })
    }
    if(!changed||old.every((x,i)=>domains[i].size===x))break
    rounds++
  }
  const frontier=domains.reduce((s,d)=>s+d.size-1,0)
  const compound=clues.filter(c=>c.b).length, witnesses=clues.filter(c=>c.speaker!==-1).length
  return {chain:clues.length,frontier,rounds,compound,witnesses,openings,
    load:clues.length*2+compound*2+frontier+witnesses+rounds-openings}
}
function select(p,r,rows){
  let live=rows
  const pool=[],tests=[],speakers=r.shuffle(seq(p.people.length))
  // Draw truthful and false testimony from the same finite world. Speaker
  // identity is checked inside each alternative world, not held constant.
  speakers.splice(speakers.indexOf(p.answer.person),1)
  speakers.splice(r.int(2),0,p.answer.person)
  while(live.length>1){
    let c,next
    for(let t=0;t<50;t++){
      const speaker=(t<24&&speakers.length&&(pool.length<2||r()<.55))?speakers[0]:-1
      const sample=proposal(p,r,speaker)
      if(!sample)continue
      const sub=live.filter(w=>passes(p,w,sample))
      if(sub.length===live.length)continue
      if(t<14&&live.length>=6&&(sub.length/live.length>(p.level<=2?.68:.84)||sub.length/live.length<(p.level>=4?.37:.15)))continue
      if(sample.b&&[sample.a,sample.b].some(a=>!rows.some(w=>atom(p,w,a)!==atom(p,p.answer,a))))continue
      c=sample;next=sub
      break
    }
    if(!c){
      const alt=live.find(w=>w!==p.answer)
      const f=fields.find(x=>alt[x]!==p.answer[x])
      c={speaker:-1,a:{f,list:[p.answer[f]],neg:false}}
      next=live.filter(w=>passes(p,w,c))
    }
    if(c.speaker!==-1)speakers.shift()
    pool.push(c)
    const immutable=c
    tests.push(w=>passes(p,w,immutable))
    live=next
  }
  const ids=trim(rows,seq(pool.length).reverse(),tests,w=>w===p.answer)
  const clues=ids.map(i=>pool[i]), metrics=quality(p,rows,clues)
  return {clues,metrics}
}
function neutral(p,r,rows){
  // A true but non-discriminating sensor record, derived from the public
  // trajectory/chemistry. Kept separate from the irredundant deduction core.
  const t=r.int(p.times.length-(p.v==='archive'?1:0))
  const f=r.pick(['person','layer','tool',...(p.v==='mobile'?['target']:[])])
  const list=[...new Set(rows.filter(w=>w.time===t).map(w=>f==='layer'?p.layer[t]:f==='target'?p.target[t]:w[f]))]
  return {speaker:-1,op:'if',a:{f:'time',neg:false,list:[t]},b:{f,neg:false,list}}
}
export function generate(seed,level,variant=''){
  const r=rng('case:'+level+':'+variant+':'+seed)
  const p=build(seed,level,variant,r), rows=worlds(p)
  p.answer=r.pick(rows)
  let best,score=-Infinity
  for(let i=0;i<8;i++){
    const trial=select(p,r,rows),m=trial.metrics, liar=trial.clues.some(c=>c.speaker===p.answer.person)
    const value=(liar?50:0)+Math.min(2,m.witnesses)*10+(level<=2?-m.load:m.load)
    if(value>score){best=trial;score=value}
    if(liar&&m.witnesses>=2&&m.chain>=Math.min(level+1,6)&&(level<4||m.compound>=level-3))break
  }
  const filler=[]
  // Each person speaks once. This prevents the cast list itself from
  // excluding suspects. A bare denial has zero information under this rule.
  for(let i=0;i<p.people.length;i++)if(!best.clues.some(c=>c.speaker===i)){
    filler.push({speaker:i,a:{f:'person',neg:true,list:[i]}})
  }
  const extra=filler.length+(level<3?1:level<6?2:3)
  for(let t=0;t<40&&filler.length<extra;t++){
    const card=neutral(p,r,rows)
    if(!filler.some(c=>clueText(p,c)===clueText(p,card))&&card.b.list.length<=3)filler.push(card)
  }
  p.clues=r.shuffle([...best.clues,...filler])
  p.core=seq(p.clues.length).filter(i=>!filler.includes(p.clues[i]))
  p.metrics=best.metrics
  return p
}
const tabs=['现场','卷宗','结案']
const testsFor=p=>p.clues.map(c=>w=>passes(p,w,c))
const match=(u,v)=>fields.every(f=>u[f]===v[f])
const describe=(p,w)=>fields.map(f=>at(p,f,w[f])).join(' · ')
const survivors=(rows,ids,tests)=>rows.filter(w=>ids.every(i=>tests[i](w)))
export function initial(p){
  return {person:-1,time:-1,tool:-1,trace:-1,chain:[],tab:0,cursor:0,excluded:fields.map(()=>0),mode:'pick'}
}
export function validate(p,s){
  const valid=(x,n)=>Number.isInteger(x)&&x>=0&&x<n
  const d=dims(p)
  return !!s&&fields.every((f,i)=>s[f]===-1||valid(s[f],d[i]))&&
    Array.isArray(s.chain)&&s.chain.every(j=>valid(j,p.clues.length))&&new Set(s.chain).size===s.chain.length&&
    valid(s.cursor,p.times.length)&&valid(s.tab,tabs.length)&&['pick','erase','why'].includes(s.mode)&&
    Array.isArray(s.excluded)&&s.excluded.length===fields.length&&s.excluded.every((x,i)=>valid(x,1<<d[i])&&(s[fields[i]]<0||!(x>>s[fields[i]]&1)))
}
function inconsistent(p,s){
  if(s.person!==-1&&s.time!==-1&&!active(p,s.person,s.time))return '轨迹表显示所选人物不满足该时刻的在场条件。'
  if(s.tool!==-1&&s.person!==-1&&!p.people[s.person].access.includes(s.tool))return '权限表显示所选人物无权使用该工具。'
  if(s.time!==-1&&s.tool!==-1&&s.trace!==-1&&p.tools[s.tool].marks[p.layer[s.time]]!==s.trace)return '所选工具在该时刻的涂层上不会产生这种粉末。'
  return ''
}
function describeViolation(p,c,w){
  if(c.speaker===-1)return '这条设备记录必须为真，但你的推断使其为假。'
  return p.people[c.speaker].name+(w.person===c.speaker?'被指认为行动者，证言应为假，你的推断却使其为真。':'若是无辜者则证言应为真，你的推断却使其为假。')
}
export function check(p,s){
  if(fields.some(f=>s[f]===-1)||!s.chain.length)return {ok:false,complete:false,message:'在「结案」中选定四项推断，并在「卷宗」中勾选证据。'}
  const issue=inconsistent(p,s)
  if(issue)return {ok:false,message:issue}
  const bad=p.clues.findIndex(c=>!passes(p,s,c))
  if(bad!==-1)return {ok:false,message:'#'+num(bad)+' 与结论冲突。'+describeViolation(p,p.clues[bad],s)}
  const tests=testsFor(p), rows=worlds(p)
  const left=survivors(rows,s.chain,tests)
  if(left.length!==1)return {ok:false,message:'这条证据链还容许 '+left.length+' 种情形。请补充能排除其他可能的记录。'}
  const reduced=trim(rows,s.chain,tests,w=>match(w,s))
  if(reduced.length!==s.chain.length)return {ok:false,message:'结论可证，但证据有多余项。试着撤下一条，看看结论是否仍然唯一。'}
  return {ok:true,message:'证据链成立。'+p.people[s.person].name+'在 '+p.times[s.time]+' 使用了'+p.tools[s.tool].name+'，留下了'+at(p,'trace',s.trace)+'。'}
}
function keyItem(p,id,tests,rows){
  const rest=p.core.filter(j=>j!==id)
  const alt=survivors(rows,rest,tests).find(w=>!match(w,p.answer))
  if(!alt)return '#'+num(id)+' 可以略去。单凭现场记录，所有 '+rows.length+' 种可行组合就已满足这条记录，无法缩小范围。'
  return '试着从一条完整证据链中拿掉 #'+num(id)+'。\n例如「'+describe(p,alt)+'」也符合其余所有记录。\n\n'+clueText(p,p.clues[id])+'\n'+describeViolation(p,p.clues[id],alt)+'所以这条证据不可省略。'
}
function detail(p,c,w){
  const state=x=>x?'真':'假', a=atom(p,w,c.a)
  return (c.speaker!==-1?p.people[c.speaker].name+'的证言':'设备记录')+'为'+state(statement(p,w,c))+(c.b?'（①'+state(a)+'，②'+state(atom(p,w,c.b))+'）':'')
}
export function hint(p,s,level,focus=''){
  const {people,times,answer:w,core}=p,scene=settings[p.v]
  const rows=worlds(p),tests=testsFor(p)
  if(level===5){
    const agent=people[w.person], room=rooms[p.target[w.time]]
    const path=trace(rows,core,tests,(u,v)=>v.length?fields.filter(f=>u.some(x=>x[f]!==w[f])&&v.every(x=>x[f]===w[f])).map(f=>at(p,f,w[f])).join('、'):'')
    return '案件重建\n'+describe(p,w)+'\n\n'+agent.role+agent.name+agent.motive+'，在 '+times[w.time]+' 身处'+room+'，使用有权限的'+p.tools[w.tool].name+scene.verb+'。'+(p.v==='archive'?'接下来的 '+times[w.time+1]+' 仍留在中厅。':'')+'当时为'+layers[p.layer[w.time]]+'层，所以留下'+at(p,'trace',w.trace)+'。\n\n必要证据　'+refs(core)+'\n先按在场条件和工具权限列出人、时、工具组合，再由显色表逐项补上物证。每组只有行动者的证言要取假，所有其他记录须取真。按以下次序筛选\n'+path.join('\n')+'\n\n逐项核对\n'+p.clues.map((c,i)=>'#'+num(i)+' '+detail(p,c,w)+(core.includes(i)?'':' · 不影响结论')).join('\n')
  }
  if(focus.startsWith('card,'))return keyItem(p,+focus.split(',')[1],tests,rows)
  let field,key
  if(focus){const [f,k]=focus.split(',');field=f;key=+k}
  else{
    field=fields.find((f,i)=>s[f]!==-1&&s[f]!==w[f]||s.excluded[i]>>w[f]&1)
    if(field)key=s[field]!==-1?s[field]:w[field]
    else field=fields.find(f=>s[f]===-1)
  }
  if(!field){
    const lacking=core.find(i=>!s.chain.includes(i)),extra=s.chain.find(i=>!core.includes(i)),id=lacking??extra
    if(id===undefined)return '这条证据链已经充分，没有多余项。可以提交。'
    if(level===1)return '检查勾选的证据是否足够，是否存在无关项。'
    if(level===2)return '重点看 #'+num(id)+' 和你的取舍。'
    if(level===3)return '保留其他记录，试着把 #'+num(id)+' 拿掉。如果能构造出不同结论，这条证据就不能省。'
    return keyItem(p,id,tests,rows)
  }
  const label=labels[fields.indexOf(field)]
  const rejected=key!==undefined&&w[field]!==key
  const target=rejected?key:w[field]
  const sub=rows.filter(u=>rejected?u[field]===key:u[field]!==target)
  const ids=trim(sub,core,tests,()=>false)
  const issue=inconsistent(p,s)
  if(level===1)return '建议先核对「'+label+'」。'+(issue?'你的选择与现场表格不相容。':'把路线、工具权限和显色表放在一起看。')
  if(level===2)return (ids.length?'同时检查 '+refs(ids)+'，再对照现场信息。':'仅凭现场表格就能排除部分候选。')+'留意「'+label+'」的选项。'
  if(level===3)return (issue||'分别假定每位可能的行动者。')+' 每种情况下，把行动者的整条证言取假，其他人的整条证言取真。'+(ids.length?'看看 '+refs(ids)+' 是否还能同时成立。':'先查在场条件与权限，再按涂层查粉末。')
  const path=trace(sub,ids,tests,(u,v,j)=>{
    if(!v.length){
      const c=p.clues[j]
      if(c.speaker===-1)return '余下所有组合都使设备记录为假'
      const who=people[c.speaker].name
      const branches=[...new Set(u.map(x=>x.person===c.speaker?'是行动者却说真话':'是无辜者却说假话'))]
      return who+branches.join('，或')+'，构成矛盾'
    }
    return fields.filter(f=>u.some(x=>x[f]!==u[0][f])&&v.every(x=>x[f]===v[0][f])).map(f=>at(p,f,v[0][f])).join('、')
  })
  const assumption=label+(rejected?'是':'不是')+at(p,field,target)
  return '假定'+assumption+'。\n只按在场条件、工具权限和显色表，有 '+sub.length+' 组可行组合。'+(ids.length?'逐条保留相容的组合\n'+path.join('\n'):'')+'\n\n没有组合满足假设，故「'+assumption+'」不成立。'+(ids.length?'\n\n'+ids.map(i=>'#'+num(i)+' '+(p.clues[i].speaker===-1?'设备记录':p.people[p.clues[i].speaker].name)+' · '+clueText(p,p.clues[i])).join('\n'):'')
}
const tints={'青':'#279391','紫':'#9565bd','赤':'#d65252','银':'#969da4','金':'#d39c24','蓝':'#4b80c3'}
const glyph=color=>'<i class="c-dot" style="background:'+tints[color]+'"></i>'
const badge='<svg viewBox="0 0 24 24" height="18" width="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="16" height="17" rx="3"/><path d="M8 2v5m8-5v5M8 11h8m-8 4h5"/></svg>'
function mapPanel(p,cursor) {
  const {times,people,target}=p, isMobile=p.v==='mobile'
  const arrows=[-1,1].map(step=>`<button class="c-arrow" aria-label="${step===1?'下一时段':'上一时段'}" data-cursor="${cursor+step}" ${!times[cursor+step]?'disabled':''}><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${step>0?'M9 5l7 7-7 7':'M15 5l-7 7 7 7'}"/></svg></button>`)
  return `<section class="panel c-location">
    <div class="c-heading"><h3>现场地图</h3><div class="c-scrub">${arrows[0]}<strong class="mono">${times[cursor]}</strong>${arrows[1]}</div></div>
    <div class="c-map">
    ${rooms.map((title,r)=>{
      const group=people.filter(person=>person.path[cursor]===r).map(a=>a.name)
      return `<div class="c-room c-r${r} ${target[cursor]===r?'c-focus':''}"><b>${title}</b><div>${group.length?group.map(x=>'<span data-track="'+x+'">'+x+'</span>').join(''):'—'}</div></div>`
    }).join('')}
    </div>
    <div class="c-caption"><span><i></i> ${isMobile?'展车':p.v==='archive'?'复制台':'展柜'}所在房间</span><span>当前涂层 · ${layers[p.layer[cursor]]}</span></div>
    <div class="c-strip" aria-label="切换现场时刻">${times.map((t,j)=>`<button data-cursor="${j}" aria-pressed="${cursor===j}">${t}</button>`).join('')}</div>
  </section>`
}
function routePanel(p,cursor){
  const {people,times}=p
  const row=(name,content)=>`<tr><th>${name}</th>${content.map((v,t)=>`<td class="${t===cursor?'c-here':''}"><button data-cursor="${t}" aria-label="${name} ${times[t]} ${v}">${v}</button></td>`).join('')}</tr>`
  return `<section class="panel c-routes">
    <div class="c-heading"><h3>行动轨迹</h3><span>点时段看地图</span></div>
    <div class="c-scroll"><table><thead>${row('时刻',times)}</thead><tbody>
       ${row('涂层',p.layer.map(i=>layers[i]))}
       ${p.v==='mobile'?row('展车',p.target.map(i=>rooms[i])):''}
       ${people.map(person=>row(person.name,person.path.map(i=>rooms[i]))).join('')}
    </tbody></table></div>
  </section>`
}
function chromePanel(p,cursor){
  const d=p.tools[0].marks.length
  return `<section class="panel c-chrome">
    <div class="c-heading"><h3>显色检验</h3><span>工具 × 涂层</span></div>
    <p class="c-note">每次行动只留下一种粉末。查找工具与当时涂层的交点，确定粉末颜色。</p>
    <table><thead><tr><th>工具</th>${layers.slice(0,d).map(l=>'<th>'+l+'</th>').join('')}</tr></thead>
    <tbody>${p.tools.map(tool=>`<tr><th>${tool.name}</th>${tool.marks.map((e,j)=>`<td class="${p.layer[cursor]===j?'c-here':''}">${glyph(p.residue[e])}${p.residue[e]}</td>`).join('')}</tr>`).join('')}</tbody></table>
  </section>`
}
function peoplePanel(p){
  return `<section class="panel c-roster">
    <div class="c-heading"><h3>人员与权限</h3><span>点姓名查动机</span></div>
    <p class="c-note">每人只能使用列出的工具。动机只能帮助理解案情。</p>
    ${p.people.map((a,i)=>`<button data-person="${i}"><span><b>${a.name}</b><small>${a.role}</small></span><span>${a.access.map(k=>p.tools[k].name).join('、')}</span><span class="muted">›</span></button>`).join('')}
  </section>`
}
function summary(p){
  const scene=settings[p.v]
  return `<div class="panel c-synopsis"><div class="c-ribbon">${badge} ${variants.find(a=>a[0]===p.v)[1]}</div><p>有人${scene.action}<b>「${p.thing}」</b>。${scene.rule}</p><p class="c-note">现场表格与设备记录均可靠。只有行动者说谎，其余人都说真话。</p></div>`
}
function recordCard(p,s,id,noHints){
  const c=p.clues[id], selected=s.chain.includes(id)
  return `<div class="c-card ${selected?'c-in':''}">
    <button class="c-evidence" aria-pressed="${selected}" data-select="${id}">
      <span class="c-title"><span class="mono">#${num(id)}</span>${c.speaker===-1?'设备记录':p.people[c.speaker].name+' · 证言'}</span>
      <span class="c-box">${selected?'✓':''}</span>
      <span class="c-statement">${clueText(p,c)}</span>
    </button>
    ${noHints?'':`<button class="c-ask" data-prove="${id}" aria-label="检验证据 ${num(id)} 是否必要"><span>?</span></button>`}
  </div>`
}
function questionPanel(p,s,mode,noHints){
  const d=dims(p)
  const prompts={pick:'为这四项分别选一个答案，再提交完整证据链。',erase:'点选不可能的选项做标记，再点撤销。',why:'点选一项，以反证法检验它能否成立。'}
  const modes=[['pick','推断'],['erase','排除'],['why','反证']]
  return `<section class="panel c-answers">
    <div class="c-tools">${modes.filter(([m])=>!noHints||m!=='why').map(([m,label])=>`<button data-choice="${m}" aria-pressed="${mode===m}">${label}</button>`).join('')}</div>
    <p class="c-note">${prompts[mode]}</p>
    ${fields.map((f,i)=>`<h3 class="c-field">${labels[i]}${i===1&&p.v==='archive'?' · 开始复制':''}${i===3?' · 显色粉末':''}</h3><div class="c-options">
      ${seq(d[i]).map(j=>`<button data-answer="${i},${j}" class="${(s.excluded[i]>>j&1)?'c-out':''}" aria-pressed="${s[f]===j}">${f==='trace'?glyph(p.residue[j])+p.residue[j]+'色':at(p,f,j)}</button>`).join('')}
    </div>`).join('')}
  </section>`
}
export function mount(el,p,s,ctx){
  let {tab,cursor,mode}=s
  if(mode==='why'&&ctx.noHints)mode='pick'
  const commit=patch=>ctx.set({...s,tab,cursor,mode,...patch})
  function draw(){
    const picked=fields.filter(f=>s[f]!==-1).length
    const body=tab===0?`
      <div class="c-scene">
        <div class="stack">${summary(p)}${mapPanel(p,cursor)}${routePanel(p,cursor)}</div>
        <div class="stack">${peoplePanel(p)}${chromePanel(p,cursor)}
          <button class="btn primary" data-tab="1">检查证言与记录　→</button>
        </div>
      </div>`:tab===1?`
       <div class="c-dossier">
         <section class="panel">
           <div class="c-heading"><h3>原始卷宗</h3><span>已选 ${s.chain.length} 条</span></div>
           <p class="c-note">行动者的整条证言为假，其他人及设备的记录为真。勾选刚好能锁定结论的证据，剔除从现场表格就能推出的记录。${ctx.noHints?'':'问号可检验必要性。'}</p>
           <div class="c-list">${p.clues.map((_,id)=>recordCard(p,s,id,ctx.noHints)).join('')}</div>
           <button class="btn primary wide" data-tab="2">整理结论　→</button>
         </section>
         <div class="stack c-support">${routePanel(p,cursor)}${chromePanel(p,cursor)}${peoplePanel(p)}</div>
       </div>`:`
       <div class="c-dossier">
         ${questionPanel(p,s,mode,ctx.noHints)}
         <section class="panel">
           <div class="c-heading"><h3>证据链</h3><button class="chip" data-tab="1">编辑 ${s.chain.length} 条</button></div>
           <p class="c-note">现场资料默认可用。所选证据必须足够排除其他结论，并且每一条都不可省略。</p>
           ${s.chain.length?s.chain.map(i=>`<p class="c-proof"><strong>#${num(i)}　${p.clues[i].speaker===-1?'设备记录':p.people[p.clues[i].speaker].name}</strong>${clueText(p,p.clues[i])}</p>`).join(''):'<button class="btn wide" data-tab="1">去卷宗中选择证据</button>'}
         </section>
       </div>`
    el.innerHTML=`<nav class="c-tabs" aria-label="案件调查">${tabs.map((title,i)=>`<button data-tab="${i}" aria-pressed="${i===tab}">${title}${i===1?' <small>'+s.chain.length+'</small>':i===2?' <small>'+picked+'/4</small>':''}</button>`).join('')}</nav>${body}`
  }
  draw()
  el.onclick=e=>{
    const b=e.target.closest('button')?.dataset
    if(!b)return
    if('tab'in b){
      tab=+b.tab;draw()
      if(el.getBoundingClientRect().top<0)el.scrollIntoView({block:'start'})
    }
    if('cursor'in b){
      const jump=tab===1||e.target.closest('.c-scroll')
      const animate=!jump&&Math.abs(cursor-Number(b.cursor))===1?trackMotion(el):null
      const scroller=el.querySelector('.c-scroll'), scroll=scroller?.scrollLeft||0
      cursor=+b.cursor
      if(jump)tab=0
      draw()
      const pane=el.querySelector('.c-scroll'), col=pane.querySelector('thead .c-here')
      pane.scrollLeft=scroll
      if(col.offsetLeft+col.offsetWidth>scroll+pane.clientWidth)pane.scrollLeft=col.offsetLeft+col.offsetWidth-pane.clientWidth
      else if(col.offsetLeft<scroll+52)pane.scrollLeft=col.offsetLeft-52
      const time=el.querySelector('.c-strip [aria-pressed=true]')
      if(time)time.parentNode.scrollLeft=time.offsetLeft+time.clientWidth/2-time.parentNode.clientWidth/2
      if(jump)el.querySelector('.c-location').scrollIntoView({block:'start'})
      else animate?.()
    }
    if('person'in b){
      const x=p.people[+b.person]
      ctx.show(x.name+' · '+x.role,'可能的动机\n'+x.motive+'。动机不能用作定案证据。\n\n工具权限\n'+x.access.map(i=>p.tools[i].name).join('、')+'\n\n路线\n'+x.path.map((room,t)=>p.times[t]+'　'+rooms[room]).join('\n'))
    }
    if('select'in b){
      const j=+b.select
      commit({chain:s.chain.includes(j)?s.chain.filter(x=>x!==j):s.chain.concat(j)})
    }
    if('prove'in b)ctx.why('card,'+b.prove)
    if('choice'in b){mode=b.choice;draw()}
    if('answer'in b){
      const [i,j]=b.answer.split(',').map(Number)
      const f=fields[i],excluded=s.excluded.slice()
      if(mode==='why')return ctx.why(f+','+j)
      if(mode==='erase'){
        excluded[i]^=1<<j
        commit({excluded,[f]:s[f]===j?-1:s[f]})
      }else{
        excluded[i]&=~(1<<j)
        commit({excluded,[f]:s[f]===j?-1:j})
      }
    }
  }
}
