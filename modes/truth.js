import {rng} from '../core.js'

export const variants=[['roles','身份互证'],['loop','自指与循环'],['joint','行为与证词']]
const themes=[
  ['灯塔值夜','林岚 乔木 苗雪 向阳 秦昼 周澈 冬青 沈溪 阿霖 艾可 陈英 简晴','点灯人','点亮了灯塔'],
  ['密封信件','罗伊 安妮 伊万 杰克 艾拉 黛西 科尔 诺拉 卢克 汤姆 简妮 乔治','寄信人','寄出了信件'],
  ['极地考察','方舟 俞白 舒航 雁青 杜森 何岸 谷雨 阿乐 丁峰 韩方 潘岭 许牧','领队','带队登上冰盖'],
  ['夜航日志','小夏 简言 夏禾 伊森 凯文 洛伊 宁安 江浩 阿苏 唐宁 木子 祁月','记录员','写下了日志']
]
// Bits 4..13 store roles. Bits 0..3 hold actor index + 1, zero means no action puzzle.
export const role=(w,i)=>Boolean(w&(16<<i))
export const actor=w=>(w&15)-1
const counts=Array.from({length:1024},(_,v)=>v.toString(2).split('1').length-1)
const indices=n=>Array.from({length:n},(_,i)=>i)
const spaceCache=new Map()
export function worlds({n,count,joint}) {
  const id=n*100+count*2+Number(joint)
  if(spaceCache.has(id))return spaceCache.get(id)
  const a=[]
  for(let v=1;v<1<<n;v++)if(counts[v]===count) {
    if(joint) for(let i=1;i<=n;i++)a.push((v<<4)|i)
    else a.push(v<<4)
  }
  spaceCache.set(id,Object.freeze(a))
  return a
}
// Role and statement truth coincide in every model. Quoted speech is simultaneous,
// never an instruction to evaluate recursively. A liar may utter multiple false statements.
export function value(f,w) {
  const a=f[1],b=f[2]
  switch(f[0]) {
  case 'r':case 'u':return role(w,a)
  case 'j':return actor(w)===a
  case 'h':return role(w,actor(w))
  case 'q':return counts[(w>>4)&a]===b
  case 'n':return !value(a,w)
  case 'e':return value(a,w)===value(b,w)
  case 'x':return value(a,w)!==value(b,w)
  case 'a':return value(a,w)&&value(b,w)
  case 'o':return value(a,w)||value(b,w)
  case 'i':return !value(a,w)||value(b,w)
  default:throw Error('无效命题')
  }
}
export const accepts=(c,w)=>value(c.f,w)===role(w,c.speaker)

function candidate(p,r,speaker,requestSelf) {
  const {n,joint,level}=p
  const other=()=>((speaker+1+r.int(n-1))%n)
  function leaf() {
    const j=r()
    if(joint&&j<.38) return j<.06&&level>=3?['h']:['j',r.int(n)]
    if(level>=3&&j>.85) {
      const mask=r.shuffle(indices(n)).slice(0,3).reduce((v,i)=>v|(1<<i),0)
      return ['q',mask,1+r.int(2)]
    }
    return ['r',other()]
  }
  const op=()=>r.pick(level<3?['e','x']:['x','e','i','a','o','i'])
  const need=role(p.world,speaker)
  const sign=(f,v)=>value(f,p.world)===v?f:['n',f]
  if(requestSelf) {
    const a=leaf()
    // s = (s ↔ a) forces a. The dual s = (s XOR a) forces ¬a.
    return {speaker,f:[value(a,p.world)?'e':'x',['u',speaker],a]}
  }
  let a=leaf()
  const structure=r()
  if(structure<[0,.04,.30,.53,.68,.77,.85,.93][level]) {
    let b=leaf()
    if(a[0]===b[0]&&a[1]===b[1])return null
    let c=op()
    if(a[0]==='j'&&b[0]==='j')c='o'
    if(level>=3&&r()<.3)b=['n',b]
    a=[c,a,b]
    if(level>=4&&r()<[0,0,0,0,.16,.32,.45,.63][level]) {
      a=[op(),leaf(),a]
      if(level===7&&r()<.35)a=[op(),a,[op(),leaf(),leaf()]]
    }
  }
  return {speaker,f:sign(a,need)}
}
function complexity(f) {
  if(f[0]==='n')return complexity(f[1])
  if(!Array.isArray(f[1]))return f[0]==='q'?1:0
  return 1+complexity(f[1])+complexity(f[2])
}
const uses=(f,tag)=>f[0]===tag||f.slice(1).some(a=>Array.isArray(a)&&uses(a,tag))
function rewrite(f,s,spoken,r,loop) {
  if(f[0]==='r'&&spoken.has(f[1])&&f[1]!==s&&(loop||r()<.28))return ['u',f[1]]
  return f.map(a=>Array.isArray(a)?rewrite(a,s,spoken,r,loop):a)
}
function make(p,r) {
  const {n,level,world,variant}=p, loop=variant==='loop', all=worlds(p)
  const ids=indices(n),cs=[]
  let left=all, order=[]
  // A second witness is distinguished by a fresh proposition, not by a prewritten script.
  for(let turn=0;left.length>1&&turn<4*n;turn++) {
    if(!order.length)order=r.shuffle(ids)
    const speaker=order.pop()
    const requestSelf=(!turn&&loop)||(level>=4&&r()<.12)
    let best,rank=-Infinity
    for(let a=0;a<(level<3?4:6);a++) {
      const c=candidate(p,r,speaker,requestSelf)
      if(!c)continue
      let accepted=0
      for(const w of left)if(accepts(c,w))accepted++
      if(!accepted||accepted===left.length)continue
      // Exclude constant statements. A meaningful claim must have both truth values
      // in the original hypothesis space regardless of the speaker's identity.
      let differs=false
      for(const w of all)if(value(c.f,w)!==role(world,speaker)){differs=true;break}
      if(!differs)continue
      const score=-Math.abs(accepted/left.length-(level<4?.36:.49))+.04*complexity(c.f)+r()*.1
      if(score>rank){rank=score;best=c}
    }
    if(!best) {
      const w=left.find(x=>x!==world)
      const i=ids.find(j=>role(w,j)!==role(world,j))
      const a=i===undefined?['j',actor(world)]:['r',i]
      best={speaker,f:[value(a,world)?'e':'x',['u',speaker],a]}
    }
    cs.push(best)
    left=left.filter(w=>accepts(best,w))
  }
  if(left.length!==1||left[0]!==world)return null
  // If a wrong world violates just one testimony, that testimony is essential.
  // Eliminate optional testimonies in reverse order and keep all remaining ones critical.
  const misses=all.filter(w=>w!==world).map(w=>{
    const a=[]
    for(let i=0;i<cs.length;i++)if(!accepts(cs[i],w))a.push(i)
    return a
  })
  const take=cs.map(()=>true)
  for(let i=cs.length-1;i>=0;i--) {
    const needed=misses.some(a=>a.length===1&&a[0]===i)
    if(!needed) {
      for(const a of misses){const j=a.indexOf(i);if(j>=0)a.splice(j,1)}
      take[i]=false
    }
  }
  const keep=cs.filter((_,i)=>take[i])
  if(loop&&!keep.some(c=>uses(c.f,'u')))return null
  const spoken=new Set(keep.map(c=>c.speaker))
  const clues=keep.map(c=>({speaker:c.speaker,f:rewrite(c.f,c.speaker,spoken,r,loop)})).sort((a,b)=>a.speaker-b.speaker)
  const valid=all.filter(w=>clues.every(c=>accepts(c,w)))
  if(valid.length!==1||valid[0]!==world)throw Error('证词校验失败')
  const metrics={
    possibilities:all.length, speakers:spoken.size,
    statements:clues.length, connectives:clues.reduce((v,c)=>v+complexity(c.f),0),
    quoted:clues.filter(c=>uses(c.f,'u')).length, units:clues.filter(c=>complexity(c.f)===0).length
  }
  return {...p,clues,metrics}
}
export function generate(seed,level,variant='') {
  const r=rng('truth2/'+seed+'/'+level+'/'+variant)
  const theme=r.pick(themes), n=[0,3,4,5,6,7,8,10][level], count=Math.floor(n/2)+(n%2?r.int(2):0)
  const joint=variant==='joint'||(variant!=='roles'&&level>=4)
  const names=r.shuffle(theme[1].split(' ')).slice(0,n), job=theme[2], act=theme[3]
  const rules='恰有 '+count+' 名真话者、'+(n-count)+' 名假话者。真话者说的每一句都成立，假话者说的每一句都不成立。沉默者也有身份。'+(joint?'\n只有一人'+act+'，即「'+job+'」。此人可能说真话，也可能说假话。':'')+
   '\n\n「若甲则乙」只在甲成立、乙不成立时为假；「或」允许两者都真。括号说明范围。\n\n自指与互引采用同时求解。把第 i 句的真假记作变量，它必须同时等于句子内容的真值和说话者的身份。「本句为真」读作当前句的真值；「某人的发言为真」与那个人是真话者等价，没有先后顺序。\n\n点身份标记，再点取消。证词中的姓名可跳到对应的人物卡。问号可查看该人的身份或行动推导。'
  const p={n,names,joint,job,act,name:theme[0],count,level,variant,rules}
  p.world=r.pick(worlds(p))
  let best
  for(let i=0;i<12;i++) {
    const q=make(p,r)
    if(!q)continue
    if(!best||q.metrics.speakers>best.metrics.speakers)best=q
    if(q.metrics.speakers>=Math.ceil(n*.7)&&(level<4||q.metrics.connectives>=Math.floor(n/2)))return q
    if(best&&i>=2)break
  }
  if(!best) {
    // Certify the smaller side of the roster and (if needed) the unique action.
    // Each self-equation s=(s↔a) forces a, irrespective of the role of its speaker.
    const side=count<=n-count
    const clues=indices(n).filter(i=>role(p.world,i)===side).map(i=>{
      const speaker=(i+1)%n
      return {speaker,f:[side?'e':'x',['u',speaker],['r',i]]}
    })
    if(joint) {
      const speaker=indices(n).find(i=>!clues.some(c=>c.speaker===i))
      clues.push({speaker,f:['e',['u',speaker],['j',actor(p.world)]]})
    }
    const all=worlds(p),valid=all.filter(w=>clues.every(c=>accepts(c,w)))
    if(valid.length!==1||valid[0]!==p.world)throw Error('证词生成校验失败')
    best={...p,clues,metrics:{possibilities:all.length,speakers:clues.length,statements:clues.length,connectives:clues.length,quoted:clues.length,units:0,fallback:true}}
  }
  return best
}
const countWords=['零','一','两','三']
export function sentence(p,f,s) {
  const [op,a,b]=f,N=p.names, call=q=>sentence(p,q,s)
  if(op==='r')return N[a]+'是真话者'
  if(op==='j')return N[a]+'是'+p.job
  if(op==='h')return p.job+'是真话者'
  if(op==='u')return a===s?'本句为真':N[a]+'的发言为真'
  if(op==='q')return N.filter((_,i)=>a>>i&1).join('、')+'中恰有'+countWords[b]+'名真话者'
  if(op==='n') {
    if(a[0]==='r'||a[0]==='j'||a[0]==='h')return call(a).replace('是','不是')
    if(a[0]==='u')return call(a).replace('为真','为假')
    return '并非（'+call(a)+'）'
  }
  const fmt=q=>Array.isArray(q[1])&&q[0]!=='n'?'（'+call(q)+'）':call(q)
  const x=fmt(a),y=fmt(b)
  if(op==='i')return '若'+x+'，则'+y
  if(op==='e')return x+' 当且仅当 '+y
  if(op==='x')return x+' 与 '+y+' 恰好一项成立'
  return x+(op==='a'?' 且 ':' 或 ')+y
}

export function initial(p){return {roles:Array(p.n).fill(0),pick:-1,ban:[]}}
export function validate(p,s) {
  const id=i=>Number.isInteger(i)&&i>=0&&i<p.n
  return !!s&&Array.isArray(s.roles)&&s.roles.length===p.n&&s.roles.every(x=>[-1,0,1].includes(x))&&
    (s.pick===-1||p.joint&&id(s.pick))&&Array.isArray(s.ban)&&s.ban.length<p.n&&
    s.ban.every(i=>p.joint&&id(i)&&i!==s.pick)&&new Set(s.ban).size===s.ban.length
}
export function check(p,s) {
  if(s.roles.includes(0)||p.joint&&s.pick===-1)return {ok:false,complete:false,message:'请标明所有人的身份'+(p.joint?'并指定一名'+p.job:'')+'。'}
  if(s.roles.filter(x=>x===1).length!==p.count)return {ok:false,message:'真话者人数应恰好为 '+p.count+'。'}
  const w=s.roles.reduce((a,v,i)=>v===1?a|(16<<i):a,s.pick+1)
  if(!p.clues.every(c=>accepts(c,w)))return {ok:false,message:'仍有证词与说话者的身份不符。请检查整句的真假。'}
  return {ok:true,message:'全部 '+p.clues.length+' 句证词均与身份一致。'+(p.joint?p.names[s.pick]+'是唯一的'+p.job+'。':'')}
}

const identity=v=>v?'真话者':'假话者'
const label=i=>'#'+String(i+1).padStart(2,'0')
function describe(p,w) {
  return '真话者 · '+p.names.filter((_,i)=>role(w,i)).join('、')+
    '\n假话者 · '+p.names.filter((_,i)=>!role(w,i)).join('、')+(p.joint?'\n'+p.job+' · '+p.names[actor(w)]:'')
}
function rejects(p,w) {
  const failed=[]
  p.clues.forEach((c,i)=>{if(!accepts(c,w))failed.push(i)})
  return failed
}
// Every assignment supporting the counterclaim must violate at least one selected statement.
// A smallest hitting set is a shortest proof in number of cited testimonies, not words.
function hittingSet(rows,available) {
  if(!rows.length)return []
  const active=rows.slice().sort((a,b)=>a.length-b.length)
  let best=available.slice(),budget=4000
  function visit(todo,taken) {
    if(!todo.length){best=taken;return}
    if(taken.length+1>=best.length||--budget<=0)return
    for(const j of todo[0]) {
      if(taken.length+1>=best.length)return
      visit(todo.filter(r=>!r.includes(j)),[...taken,j])
    }
  }
  visit(active,[])
  return best
}
// Unary projections make statements teachable. A variable is forced only when
// every still viable assignment has its same value.
function backbone(p,ws) {
  const fixed=[]
  if(!ws.length)return fixed
  for(let i=0;i<p.n;i++) {
    const v=role(ws[0],i)
    if(ws.every(w=>role(w,i)===v))fixed.push(p.names[i]+'是'+identity(v))
    if(p.joint&&ws.every(w=>actor(w)===i))fixed.push(p.names[i]+'是'+p.job)
  }
  return fixed
}
function implication(p,c) {
  const [op,a,b]=c.f,s=p.names[c.speaker]
  if(op==='r'||op==='u')return s+'与'+p.names[a]+'的身份相同。'
  if(op==='n'&&['r','u'].includes(a[0]))return s+'与'+p.names[a[1]]+'的身份相反。'
  if(['e','x'].includes(op)&&a[0]==='u'&&a[1]===c.speaker) {
    return '若'+s+'说真话，本句为真；若说假话，本句为假。代入两种身份都要求「'+sentence(p,b,c.speaker)+'」为'+(op==='e'?'真。':'假。')
  }
  if(op==='j')return s+'是真话者，当且仅当'+p.names[a]+'是'+p.job+'。'
  return ''
}
function chain(p,list,ids,example=false) {
  const out=[]
  let ws=list,used=ids.slice()
  while(used.length&&ws.length) {
    let next,best=Infinity,j=-1
    for(const i of used) {
      const kept=ws.filter(w=>accepts(p.clues[i],w))
      if(kept.length<best) {best=kept.length;next=kept;j=i}
    }
    const c=p.clues[j]
    const before=backbone(p,ws), fixed=backbone(p,next).filter(t=>!before.includes(t))
    const method=implication(p,c)
    out.push(label(j)+' '+p.names[c.speaker]+'「'+sentence(p,c.f,c.speaker)+'」\n'+
      (method?method+'\n':'')+ws.length+' → '+next.length+' 种'+(fixed.length?'，因此'+fixed.join('、')+'。':''))
    if(example&&ws.length<=3&&!next.length) {
      for(const w of ws)out.push('例如，'+describe(p,w).replaceAll('\n','，')+'。此时'+p.names[c.speaker]+'是'+identity(role(w,c.speaker))+'，但这句为'+(value(c.f,w)?'真':'假')+'。')
    }
    used=used.filter(i=>i!==j);ws=next
  }
  return out.join('\n\n')
}
function completeProof(p) {
  const all=worlds(p)
  const notes='先枚举恰有 '+p.count+' 名真话者的分组'+(p.joint?'，每组分别指定每个人做'+p.job:'')+'，共 '+all.length+' 种。把本句为真、他人发言为真都替换为相应身份。对每句由内向外计算真假，仅保留真值与发言人身份一致的组合。'
  const verification=p.clues.map((c,i)=>label(i)+' '+p.names[c.speaker]+' · '+identity(role(p.world,c.speaker))+'，整句为'+(value(c.f,p.world)?'真':'假')).join('\n')
  return describe(p,p.world)+'\n\n唯一性证明\n'+notes+'\n\n'+chain(p,all,indices(p.clues.length))+'\n\n只剩上述一种。逐句核对\n'+verification
}
function diagnosis(p,s,focus) {
  const actions=p.joint?indices(p.n).map(i=>({i,j:true,mark:s.pick===i?1:s.ban.includes(i)?-1:0})):[]
  const cells=[...s.roles.map((mark,i)=>({i,j:false,mark})),...actions]
  const read=(w,c)=>c.j?actor(w)===c.i:role(w,c.i)
  const sign=c=>read(p.world,c)?1:-1
  const mistakes=cells.filter(c=>c.mark&&sign(c)!==c.mark)
  const requested=cells.find(c=>(c.j?'j':'r')+c.i===focus)
  const pool=requested?[requested]:mistakes.length?[mistakes[0]]:cells.filter(c=>!c.mark&&(!c.j||s.pick===-1))
  if(!pool.length)return null
  let best
  const facts=mistakes.length?[]:cells.filter(c=>c.mark&&c!==requested)
  const all=worlds(p).filter(w=>facts.every(c=>read(w,c)===(c.mark===1)))
  const available=indices(p.clues.length)
  // Treat every unmarked actor symmetrically. Considering only the actual actor
  // here would leak the answer whenever the first hint directs attention to a name.
  const distinct=new Map()
  const failures=all.map(w=>{
    const ids=rejects(p,w),k=ids.join('.')
    if(!distinct.has(k))distinct.set(k,ids)
    return distinct.get(k)
  })
  for(const cell of pool) {
    const rows=[],list=[]
    for(let i=0;i<all.length;i++)if(read(all[i],cell)!==read(p.world,cell)) {
      rows.push(failures[i]);list.push(all[i])
    }
    const ids=hittingSet([...new Set(rows)],available)
    const cost=ids.length*10+ids.reduce((v,i)=>v+complexity(p.clues[i].f),0)
    if(!best||cost<best.cost)best={cost,cell,ids,list,facts,bad:mistakes.includes(cell),answer:sign(cell)===1}
  }
  return best
}
function method(f) {
  if(uses(f,'u'))return '把“发言为真”换成“此人是真话者”，在同一套身份假设下同时检查。若引用自身，也把本句的真值写成发言人的身份。'
  if(uses(f,'i'))return '条件句只有在前件真、后件假时才为假。若假话者直接说出条件句，前后件就都确定了。'
  if(uses(f,'x')||uses(f,'e'))return '“恰一项成立”要求两边异真值，“当且仅当”要求两边同真值。若整句取反，就交换这两个条件。'
  if(uses(f,'q'))return '先枚举满足总人数的分组，再数被点名几人里有几名真话者。不要忽略发言人也可能在名单里。'
  return '分别试发言人是真话者和假话者。第一种要求整句为真，第二种只要求整句为假，无需每个分句都假。'
}
const lastHint=new WeakMap()
export function hint(p,s,level,focus='') {
  if(level===5)return completeProof(p)
  const key=JSON.stringify([s.roles,s.pick,s.ban,focus])
  let cached=lastHint.get(p)
  if(cached?.key!==key) {
    cached={key,result:diagnosis(p,s,focus)}
    lastHint.set(p,cached)
  }
  const d=cached.result
  if(!d)return '身份和行动均已确定，可以提交。'
  const {cell,ids,list,facts,bad,answer}=d
  const person=p.names[cell.i],target=cell.j?p.job:'真话者'
  const spot=person+'是否为'+target
  if(level===1)return (bad?'现有标记中有冲突。':'')+'先看'+(cell.j?'行动者':'身份')+'，关注'+person+'。'
  const clue=ids.length?'重点看 '+ids.map(label).join('、')+'。':'使用固定人数'+(p.joint?'和行动唯一性':'')+'即可。'
  if(level===2)return spot+'？'+clue
  if(level===3)return spot+'？'+clue+'\n'+(ids.length?method(p.clues[ids[0]].f):'从总人数中减掉已标记人数，观察剩余空位。')
  const start=(bad?'原标记与证词或人数条件冲突。\n':'')+'反设'+person+(answer?'不是':'是')+target+'。'
  const pre=facts.length?'保留其余已知标记，':'仅考虑固定人数'+(p.joint?'和唯一行动者':'')+'，'
  const detail=ids.length?'\n每次只保留句子真假与发言者身份相符的分组。\n\n'+chain(p,list,ids,true):''
  return start+pre+'有 '+list.length+' 种可能。'+detail+'\n\n这一分支无解，所以'+person+(answer?'是':'不是')+target+'。'
}

// Three-valued display of *entered* information. Unknown is never treated as false.
export function local(f,s) {
  const [op,a,b]=f
  if(op==='r'||op==='u')return s.roles[a]
  if(op==='j')return s.pick===a?1:s.pick>=0||s.ban.includes(a)?-1:0
  if(op==='h')return s.pick===-1?0:s.roles[s.pick]
  if(op==='q') {
    const group=s.roles.filter((_,i)=>a>>i&1)
    const yes=group.filter(x=>x===1).length, possible=group.filter(x=>x!==-1).length
    return yes>b||possible<b?-1:yes===possible?1:0
  }
  const x=local(a,s)
  if(op==='n')return -x
  const y=local(b,s)
  if(op==='a')return Math.min(x,y)
  if(op==='o')return Math.max(x,y)
  if(op==='i')return Math.max(-x,y)
  return (op==='e'?1:-1)*x*y
}
const qIcon='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 4 2c-1 .6-1.5 1-1.5 2m0 3v.1"/></svg>'
function badge(i) {
  const hair=[
    'M8 17 Q8 5 16 7Q24 6 24 17L19 11L16 14L12 13Z',
    'M7 21Q4 6 16 6Q27 5 25 22L22 18L15 11L10 19Z',
    'M7 14Q4 9 9 9Q10 4 14 6Q18 3 20 7Q26 7 24 13L19 12L12 14Z',
    'M8 18L7 12Q6 5 16 7Q25 3 23 17L20 12L13 13L11 12Z',
    'M8 22Q3 11 10 8Q16 3 22 8Q28 11 24 24L20 17L20 12L12 11L9 17Z'
  ][i%5]
  return '<svg class="t-badge t-tone'+(i%4)+'" width="34" height="34" viewBox="0 0 32 32" aria-hidden="true"><path fill="currentColor" d="M3 33Q3 23 16 23Q29 23 29 33Z"/><path fill="#e6b893" d="M13 20h6v5a3 3 0 0 1-6 0Z"/><path fill="#29354a" d="'+hair+'"/><ellipse cx="16" cy="15.5" rx="6" ry="7.2" fill="#f9d5b1"/><path fill="#29354a" d="'+hair.split('Z')[0]+'L22 12L9 12Z"/><g fill="#29354a"><circle cx="13.6" cy="16" r=".78"/><circle cx="18.4" cy="16" r=".78"/></g><path stroke="#a56751" stroke-width=".8" fill="none" d="M14 19Q16 20 18 19"/></svg>'
}
export function mount(el,p,s,ctx) {
  const {names,n,joint,count,job,clues}=p
  const yes=s.roles.filter(x=>x===1).length, no=s.roles.filter(x=>x===-1).length
  const item=(label,v,k,key)=>'<div class="t-counter '+key+(v>k?' t-over':'')+'"><b>'+label+'</b><span class="mono">'+v+' / '+k+'</span></div>'
  const top='<section class="panel t-summary"><div class="t-count">'+item('真话者',yes,count,'t-yes')+item('假话者',no,n-count,'t-no')+'</div>'+
    '<p>每人说的每句都与其身份一致。'+(joint?'恰有一人'+p.act+'，请找出这名'+job+'。':'沉默者同样需要判断身份。')+'</p></section>'
  const why=(i,act=false)=>ctx.noHints?'':'<button class="t-why" data-why="'+(act?'j':'r')+i+'" aria-label="解释'+names[i]+(act?'的行动':'的身份')+'">'+qIcon+'</button>'
  const people=text=>text.replace(new RegExp(names.join('|'),'g'),name=>{
    const k=names.indexOf(name)
    return '<button class="t-ref '+(s.roles[k]===1?'t-true':s.roles[k]===-1?'t-false':'')+'" data-person="'+k+'">'+name+'</button>'
  })
  const cards=names.map((name,i)=>{
    const mark=s.roles[i]
    const lines=clues.map((c,j)=>{
      if(c.speaker!==i)return ''
      const v=ctx.auto&&!ctx.noHints?local(c.f,s):0
      const contradiction=v&&mark&&v!==mark
      const status=v?'<small class="'+(contradiction?'t-bad':'')+'">按标记为'+(v===1?'真':'假')+(contradiction?' · 身份冲突':'')+'</small>':''
      return '<div class="t-line"><span class="mono">'+label(j)+'</span><div>'+people(sentence(p,c.f,i))+'。'+status+'</div></div>'
    }).join('')
    const action=joint?'<div class="t-action"><button data-pick="'+i+'" aria-pressed="'+(s.pick===i)+'">'+(s.pick===i?'已选为':'设为')+job+'</button><button data-ban="'+i+'" aria-pressed="'+s.ban.includes(i)+'">'+(s.ban.includes(i)?'已排除':'排除')+'</button>'+why(i,true)+'</div>':''
    return '<section class="panel t-card '+(mark===1?'t-trusted':mark===-1?'t-denied':'')+'"><div class="t-person">'+badge(i)+'<strong>'+name+'</strong><div class="t-roles"><button data-yes="'+i+'" aria-pressed="'+(mark===1)+'">真话</button><button data-no="'+i+'" aria-pressed="'+(mark===-1)+'">假话</button></div>'+why(i)+'</div>'+
      '<div class="t-lines">'+(lines||'<div class="t-silent">未作证</div>')+'</div>'+action+'</section>'
  }).join('')
  el.innerHTML=top+'<div class="t-cards">'+cards+'</div>'
  el.onclick=e=>{
    const d=e.target.closest('button')?.dataset
    if(!d)return
    if(d.person){
      const card=el.querySelectorAll('.t-card')[Number(d.person)]
      card.scrollIntoView({block:'center'})
      if(card.animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches)card.animate([
        {boxShadow:'0 0 0 3px var(--accent)'},{boxShadow:'0 0 0 3px transparent'}
      ],{duration:1000})
      return
    }
    if(d.why){ctx.why(d.why);return}
    if(d.yes||d.no) {
      const i=Number(d.yes||d.no),v=d.yes?1:-1
      const roles=s.roles.slice()
      roles[i]=roles[i]===v?0:v
      ctx.set({...s,roles})
    }
    if(d.pick) {
      const i=Number(d.pick)
      ctx.set({...s,pick:s.pick===i?-1:i,ban:s.ban.filter(j=>j!==i)})
    }
    if(d.ban) {
      const i=Number(d.ban)
      const ban=s.ban.includes(i)?s.ban.filter(j=>j!==i):s.ban.concat(i)
      if(ban.length===n){ctx.toast('至少留下一名可能的'+job+'。');return}
      ctx.set({...s,ban,pick:s.pick===i?-1:s.pick})
    }
  }
}
