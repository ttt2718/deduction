import {rng} from '../core.js'
import {seq,num,refs,trim,trace,names,trackMotion} from './dossier.js'

export const variants=[['line','线性排列'],['circle','圆桌座位'],['time','时间安排'],['room','房间分配'],['plane','二维空间']]
const styles={
  line:['合影队列','领奖顺序','出发次序','彩排站位'],
  circle:['月下圆桌','环形剧场','晚宴座次','星环议席'],
  time:['天文台预约','试镜排期','电台访谈','发射窗口'],
  room:['灯塔旅店','山谷民宿','滨海公寓','云端客栈'],
  plane:['棋盘舞台','露天市集','图书馆座次','花园展台']
}
const tags=['◇','○','△']
const notes={
  line:'按编号从小到大排成一行，换行处也相邻。编号小的在左。',
  circle:'正上方为 1 号，顺时针编号，末位和首位相邻。两人间距取较短圆弧的步数。',
  time:'按时间先后排列，格数按时段计算，相邻时段相距 1 格。',
  room:'房间在同一条走廊，换行处也相邻。编号小的在左。',
  plane:'字母 A、B、C 代表从上至下的行，数字从左至右。相邻仅指共边，距离为行差与列差绝对值之和，跨过空洞也按坐标计算。'
}
const permutations=new Map()
function worlds(n){
  if(permutations.has(n))return permutations.get(n)
  const rows=[], a=[]
  function put(mask){
    if(a.length===n){rows.push(a.slice());return}
    for(let i=0;i<n;i++)if(!(mask>>i&1)){a.push(i);put(mask|1<<i);a.pop()}
  }
  put(0);permutations.set(n,rows);return rows
}
function build(p,r){
  const n=p.n, v=p.v, h=7+r.int(8), period=r.pick([15,20,30,45]), floor=r.int(8)+1
  const symbols=r.shuffle(seq(n).map(i=>i%(n>=6?3:2)))
  const width=n===4?2:3
  return seq(n).map(i=>{
    const j=n>=7&&i>=4?i+1:i
    const x=j%width,y=Math.floor(j/width)
    const t=h*60+period*i
    const title=({line:(i+1)+' 位',circle:(i+1)+' 号',room:floor+'0'+(i+1),plane:'ABC'[y]+(x+1),time:Math.floor(t/60)+':'+String(t%60).padStart(2,'0')})[v]
    return {title,sym:symbols[i],x,y}
  })
}
function dist(p,i,j){
  const [a,b]=[p.cells[i],p.cells[j]]
  const d=Math.abs(i-j)
  return p.v==='circle'?Math.min(d,p.n-d):p.v==='plane'?Math.abs(a.x-b.x)+Math.abs(a.y-b.y):d
}
function testAtom(p,a,i,j){
  const A=p.cells[i],B=p.cells[j],d=Math.abs(i-j),k=a.k
  switch(a.op){
    case 'at':return i===k
    case 'tag':return A.sym===k
    case 'same':return A.sym===B.sym
    case 'gap':return dist(p,i,j)===k
    case 'near':return dist(p,i,j)===1
    case 'close':return dist(p,i,j)<=k
    case 'turn':return (j-i+p.n)%p.n===k
    case 'lt':return i<j
    case 'delta':return j-i===k
    case 'parity':return d%2===0
    case 'row':return A.y===B.y
    case 'col':return A.x===B.x
    case 'above':return A.y<B.y
    case 'west':return A.x<B.x
    case 'diag':return Math.abs(A.y-B.y)===Math.abs(A.x-B.x)
  }
}
const compose=(op,x,y)=>op==='xor'?x!==y:op==='or'?x||y:op==='iff'?x===y:op==='if'?!x||y:x
function compileAtom(p,a){
  const n=p.n, t=new Uint8Array(n*n)
  for(let i=0;i<n;i++)for(let j=0;j<n;j++) t[i*n+j]=testAtom(p,a,i,j)!==a.neg
  return w=>!!t[w[a.i]*n+w[a.j]]
}
function compile(p,c){
  const A=compileAtom(p,c.a)
  if(!c.b)return A
  const B=compileAtom(p,c.b)
  return w=>compose(c.op,A(w),B(w))
}
function describe(p,a){
  const x=p.people[a.i], y=p.people[a.j], k=a.k
  const s={
    at:x+'在 '+p.cells[k]?.title, tag:x+'的标记是 '+tags[k],
    same:x+'与'+y+'标记相同',gap:x+'与'+y+'相距 '+k+' 格',
    near:x+'与'+y+'相邻',close:x+'与'+y+'相距至多 '+k+' 格',
    turn:'从'+x+'顺时针走 '+k+' 格到'+y,
    lt:p.v==='time'?x+'早于'+y:x+'在'+y+'左侧',
    delta:p.v==='time'?x+'比'+y+'早 '+k+' 个时段':x+'在'+y+'左侧第 '+k+' 格',
    parity:x+'与'+y+'相距偶数格',row:x+'与'+y+'在同一行',col:x+'与'+y+'在同一列',
    above:x+'的行在'+y+'上方',west:x+'的列在'+y+'左侧',diag:x+'与'+y+'在同一条斜线（45°）'
  }[a.op]
  return a.neg?'并非「'+s+'」':s
}
export function clueText(p,c){
  const a=describe(p,c.a)
  if(!c.b)return a+'。'
  const b=describe(p,c.b)
  const words={xor:'恰好一项成立',or:'至少一项成立',iff:'两项同真或同假',if:'前者成立则后者成立'}
  return '① '+a+'　② '+b+'。'+words[c.op]+'。'
}
function atom(p,r,i,j,positive){
  const {n,v,answer:w,level:l}=p,x=w[i],y=w[j],d=dist(p,x,y)
  const ops=['at','near','near','gap','tag','same']
  if(l===1)ops.push('at','at','at','at','at','at')
  if(v==='plane')ops.push('row','col','above','west','diag')
  else if(v==='circle')ops.push('turn','turn')
  else ops.push('lt','lt','delta',...(l>=3?['parity']:[]))
  if(l>=4)ops.push('close')
  const op=r.pick(ops), a={i,j,op,k:0,neg:false}
  if(op==='at'||op==='tag')a.j=i
  switch(op){
    case 'at':a.k=positive?x:r.int(n);break
    case 'tag':a.k=positive?p.cells[x].sym:r.int(n>=6?3:2);break
    case 'gap':a.k=positive?d:r.int(v==='plane'?(n===4?2:3):v==='circle'?Math.floor(n/2):n-1)+1;break
    case 'delta':a.k=positive?Math.abs(x-y):r.int(n-1)+1;break
    case 'turn':a.k=positive?(y-x+n)%n:r.int(n-1)+1;break
    case 'close':a.k=2;break
  }
  if(positive&&!testAtom(p,a,x,y)){
    if(testAtom(p,a,y,x) && a.i!==a.j){a.i=j;a.j=i}
    else a.neg=true
  }
  return a
}
function sample(p,r){
  const [i,j,k,h]=r.shuffle(seq(p.n)), l=p.level
  if(l<3 || r()>[0,0,0,.18,.33,.48,.62,.8][l]){
    const a=atom(p,r,i,j,r()<(l<3?.9:.58))
    a.neg=!testAtom(p,a,p.answer[a.i],p.answer[a.j])
    return {a}
  }
  const a=atom(p,r,i,j,false),b=atom(p,r,k,h,false)
  const x=testAtom(p,a,p.answer[i],p.answer[a.j]),y=testAtom(p,b,p.answer[k],p.answer[b.j])
  const ops=['xor','or',...(l>=4?['if']:[]),...(l>=5?['iff']:[])]
  const choices=ops.filter(o=>compose(o,x,y))
  return choices.length?{a,b,op:r.pick(choices)}:null
}
// GAC over individual clues + singleton elimination, hidden singles. A stalled
// frontier measures reasoning left for case splitting rather than CPU work.
function audit(p){
  const n=p.n, D=seq(n).map(()=>2**n-1), tables=p.clues.map(c=>{
    const vars=[...new Set([c.a.i,c.a.j,...(c.b?[c.b.i,c.b.j]:[])])]
    const accepts=compile(p,c),row=[],tuples=[]
    function put(t,m){
      if(t===vars.length){if(accepts(row))tuples.push(vars.map(i=>1<<row[i]));return}
      for(let i=0;i<n;i++)if(!(m>>i&1)){row[vars[t]]=i;put(t+1,m|1<<i)}
    }
    put(0,0);return {vars,tuples}
  })
  const degrees=d=>d.toString(2).split('1').length-1
  const frames=[]
  for(let it=0;it<n*n;it++){
    const old=D.slice()
    for(const {vars,tuples} of tables){
      const supports=vars.map(()=>0)
      for(const tuple of tuples){
        let pass=true
        for(let j=0;j<vars.length;j++)if(!(tuple[j]&D[vars[j]])){pass=false;break}
        if(pass)for(let j=0;j<vars.length;j++)supports[j]|=tuple[j]
      }
      vars.forEach((v,j)=>D[v]&=supports[j])
    }
    for(let i=0;i<n;i++) {
      if((D[i]&(D[i]-1))===0)for(let j=0;j<n;j++)if(i!==j)D[j]&=~D[i]
      const who=seq(n).filter(j=>D[j]>>i&1)
      if(who.length===1)D[who[0]]=1<<i
    }
    if(D.some((d,i)=>!(d>>p.answer[i]&1)))throw Error('Invalid support')
    if(D.every((d,i)=>old[i]===d))break
    frames.push(D.filter(d=>degrees(d)===1).length)
  }
  const frontier=D.reduce((s,d)=>s+degrees(d)-1,0),compound=p.clues.filter(c=>c.b).length
  return {frontier,compound,rounds:frames.length,openings:frames[0]||0,load:n+2*compound+Math.round(frontier/2)+frames.length}
}
// Each bit is a failed clue. A witness rejecting only that clue under
// the current mask makes the clue indispensable. Empty suffixes are skipped.
function cores(rows,tests,goal){
  const m=tests.length
  if(m>30)return trim(rows,seq(m),tests,goal)
  const flags=new Int32Array(rows.length)
  for(let j=0;j<m;j++){
    const fn=tests[j], bit=1<<j
    for(let i=0;i<rows.length;i++)if(!fn(rows[i]))flags[i]|=bit
  }
  let keep=(1<<m)-1
  outer: for(let j=0;j<m;j++){
    const bit=1<<j
    for(let i=0;i<rows.length;i++){
      if((flags[i]&keep)===bit&&!goal(rows[i]))continue outer
    }
    keep^=bit
  }
  return seq(m).filter(i=>keep>>i&1)
}
function create(p,r){
  const rows=worlds(p.n),tests=[], pool=[]
  let live=rows
  while(live.length>1){
    let c,fn,next,accepted=false
    for(let t=0;t<50;t++){
      c=sample(p,r)
      if(!c||p.level===1&&c.a.neg&&t<15||p.level===2&&c.a.op==='at'&&!c.a.neg&&t<7||p.level>3&&c.a.op==='at'&&!c.a.neg&&!c.b&&t<15)continue
      fn=compile(p,c)
      if(!fn(p.answer))throw Error('Broken constraint')
      next=live.filter(fn)
      if(next.length===live.length)continue
      const f=next.length/live.length
      if(t<8 && ((p.level<3&&f>.71)||(p.level>=4&&live.length>=7&&(f<.24||f>.85))))continue
      accepted=true; break
    }
    if(!accepted){
      const i=live.find(w=>w.some((x,j)=>x!==p.answer[j])).findIndex((x,j)=>x!==p.answer[j])
      c={a:{i,j:i,op:'at',k:p.answer[i],neg:false}}
      fn=compile(p,c);next=live.filter(fn)
    }
    pool.push(c);tests.push(fn);live=next
  }
  const ids=cores(rows,tests,w=>w===live[0])
  p.clues=r.shuffle(ids).map(i=>pool[i])
  p.metrics=audit(p)
  return p
}
export function generate(seed,level,variant=''){
  const r=rng('order:'+level+':'+variant+':'+seed)
  const v=variants.find(a=>a[0]===variant)?.[0]||r.pick(variants)[0]
  const n=[0,4,4,5,6,6,7,8][level],people=r.shuffle(names).slice(0,n)
  const p={v,n,people,answer:r.shuffle(seq(n)),name:r.pick(styles[v]),level}
  p.cells=build(p,r)
  p.rules='每人占一个不同的位置。'+notes[v]+' 图形是位置的固定标记，和人物头像无关。条件句只在前真后假时不成立。\n\n点选下方人物再点位置，或直接拖动。两人均已入座时可交换。切换排除工具可标记不可能的位置。'
  let best
  for(let t=0;t<3;t++){
    const q=create({...p},r),m=q.metrics
    if(!best||(level===1?m.load<best.metrics.load:m.load>best.metrics.load))best=q
    if(level===1?m.frontier===0&&m.openings>0:level<4||m.compound>=level-3&&m.frontier>=level-3)break
  }
  return best
}
export function initial(p){
  return {pos:seq(p.n).map(()=>-1),ex:seq(p.n).map(()=>0),done:[],pick:0,tool:'put'}
}
function bad(p,s){
  for(let i=0;i<p.n;i++)if(s.pos[i]>=0&&s.pos[i]!==p.answer[i])return [i,s.pos[i]]
  for(let i=0;i<p.n;i++)if(s.ex[i]>>p.answer[i]&1)return [i,p.answer[i]]
}
export function check(p,s){
  if(s.pos.some(x=>x<0))return {ok:false,complete:false,message:'还有空位，请先完成排列。'}
  const id=p.clues.findIndex(c=>!compile(p,c)(s.pos))
  if(id!==-1)return {ok:false,message:'当前排列与 #'+num(id)+' 冲突。'+clueText(p,p.clues[id])}
  if(bad(p,s))return {ok:false,message:'有排除标记与当前排列相冲突。'}
  return {ok:true,message:'全部 '+p.clues.length+' 条线索均成立，排列唯一。'}
}
function relate(c,i){return c.a.i===i||c.a.j===i||c.b?.i===i||c.b?.j===i}
function restriction(p,s,i,k,refute){
  const tests=p.clues.map(c=>compile(p,c))
  const sub=worlds(p.n).filter(w=>refute?w[i]===k:w[i]!==k)
  const ids=cores(sub,tests,()=>false)
  return {sub,tests,ids}
}
function lastConflict(p,c,before){
  if(c.b){
    const A=compileAtom(p,c.a),B=compileAtom(p,c.b)
    const pairs=[...new Set(before.map(w=>(A(w)?'真':'假')+' / '+(B(w)?'真':'假')))]
    return '① / ② 只可能为 '+pairs.join(' 或 ')+'，均不符合该条件'
  }
  const {i,j}=c.a
  const pairs=new Set()
  for(const w of before){
    pairs.add(p.cells[w[i]].title+(i===j?'':' / '+p.cells[w[j]].title))
    if(pairs.size>4)return '剩余排列都与这一条件冲突'
  }
  return p.people[i]+(i===j?'':' / '+p.people[j])+'只剩 '+[...pairs].join(' 或 ')+'，与该条件冲突'
}
export function hint(p,s,level,focus=''){
  const {people,cells,answer,n}=p
  const slot=i=>people[i]+' → '+cells[answer[i]].title
  if(level===5){
    const tests=p.clues.map(c=>compile(p,c))
    const path=trace(worlds(n),seq(tests.length),tests,(u,v)=>v.length?seq(n).filter(i=>v.every(w=>w[i]===answer[i])&&u.some(w=>w[i]!==answer[i])).map(slot).join('、'):'')
    return '唯一排列\n'+seq(n).map(j=>cells[j].title+'　'+people[answer.indexOf(j)]).join('\n')+'\n\n检验证明\n从每人占不同位置的所有排列开始。按下列顺序只保留满足该线索的排列，右侧标出新确定的位置。\n'+path.join('\n')+'\n最终只剩上述排列。'
  }
  const wrong=bad(p,s)
  let i,k
  if(focus){[i,k]=focus.split(',').map(Number)}
  else if(wrong){[i,k]=wrong}
  else{
    i=seq(n).filter(j=>s.pos[j]<0).sort((a,b)=>{
      const score=j=>p.clues.filter(c=>relate(c,j)).reduce((v,c)=>v+(!c.b&&c.a.i===c.a.j?8:1),0)
      return score(b)-score(a)
    })[0]
    if(i===undefined)return '所有人已就位，当前没有矛盾。可以提交。'
    k=answer[i]
  }
  const refute=k!==answer[i], name=people[i], location=cells[k].title
  if(level===1)return wrong?'先检查已填写的位置和排除标记，尤其是'+name+'。':'先追踪'+name+'出现的线索，为这个人画一列候选位置。'
  const {sub,tests,ids}=restriction(p,s,i,k,refute)
  if(level===2)return '把 '+refs(ids)+' 放在一起，画出与'+name+'相关的位置关系。'+(wrong?'其中有条件和你的标记不相容。':'')
  if(level===3)return '用反证法。'+(refute?'暂时保留你填入的位置。':'逐个尝试剩余的候选位置。')+' 每步都检查 '+refs(ids)+' 能否同时满足，重复位置要排除。'+(ids.some(j=>p.clues[j].b)?'复合条件可以按第一项的真假分成两支。':'')
  const condition=name+'在 '+location
  const path=trace(sub,ids,tests,(u,v,j)=>{
    if(!v.length)return lastConflict(p,p.clues[j],u)
    const changes=seq(n).filter(j=>v.every(w=>w[j]===v[0][j])&&u.some(w=>w[j]!==v[0][j]))
    return changes.map(j=>people[j]+' → '+cells[v[0][j]].title).join('、')
  })
  return (wrong&&!focus?'当前标记需要调整。\n':'')+'假定'+(refute?condition:name+'不在 '+location)+'，保留所有一人一位的排列。依次检查\n'+path.join('\n')+'\n\n'+(refute?'所以「'+condition+'」不成立。':'所以「'+condition+'」是唯一可能。')+'\n\n'+ids.map(j=>'#'+num(j)+' '+clueText(p,p.clues[j])).join('\n')
}
const opts=[['put','定位'],['del','排除'],['why','反证']]
const chair='<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="8" r="3.5"/><path d="M5 20v-2c0-6 14-6 14 0v2"/></svg>'
export function mount(el,p,s,ctx){
  const {n,v,cells,people}=p
  const {done,pos,ex}=s
  let tool=ctx.noHints&&s.tool==='why'?'put':s.tool, pick=s.pick
  const circle=v==='circle', plane=v==='plane'
  function seat(c,j){
    const occupant=pos.indexOf(j), chosen=occupant===pick, marked=ex[pick]>>j&1
    const angle=j/n*2*Math.PI, style=circle?'left:'+(50+39*Math.sin(angle))+'%;top:'+(50-39*Math.cos(angle))+'%':plane?'grid-column:'+(c.x+1)+';grid-row:'+(c.y+1):''
    const title=occupant===-1?marked?'已排除':'空位':people[occupant]
    return `<button class="o-seat ${chosen?'chosen':occupant!==-1?'filled':''} ${marked?'removed':''}" data-slot="${j}" style="${style}" aria-label="${c.title} ${tags[c.sym]} ${title}">
      <span class="o-label"><i>${tags[c.sym]}</i> ${c.title}</span>
      <span class="o-who" ${occupant!==-1?'data-track="'+occupant+'"':''}>${occupant!==-1?people[occupant]:marked?'×':chair}</span>
      ${occupant!==-1&&marked?'<b>×</b>':''}
    </button>`
  }
  function draw(){
    const help=tool==='put'?'点位置放入或交换，再点同一位置移出':tool==='del'?'点位置标记排除，再点撤销标记':'点一个位置，查看假设为何成立或矛盾'
    const cols=plane?(n===4?2:3):n===5||n===6?3:4
    el.innerHTML=`<div class="o-layout">
    <section class="panel o-location">
      <div class="o-top"><h3>${variants.find(a=>a[0]===v)[1]}</h3><button class="o-find" data-find>${people[pick]}的线索</button><span class="mono">${pos.filter(x=>x>=0).length} / ${n}</span></div>
      <div class="o-stage ${v}" style="--ocols:${cols}">
      ${circle?'<div class="o-dial"><svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M27 17a11 11 0 1 1-3-9l3 3M20 11h7V4"/></svg>顺时针</div>':''}
      ${cells.map(seat).join('')}
      </div>
      <div class="o-tools">${opts.filter(([k])=>k!=='why'||!ctx.noHints).map(([k,label])=>`<button data-tool="${k}" aria-pressed="${tool===k}">${label}</button>`).join('')}</div>
      <div class="o-pool" style="--ocols:${n===5||n===6?3:4}">${people.map((x,i)=>`<button data-pick="${i}" aria-pressed="${i===pick}" class="${pos[i]!==-1?'taken':''}">${x}${pos[i]!==-1?'<span>✓</span>':''}</button>`).join('')}</div>
      <div class="o-help"><strong>${people[pick]}</strong> · ${help}</div>
      <div class="o-candidates"><span>候选</span>${cells.map((c,j)=>'<span class="'+((ex[pick]>>j&1)||ctx.auto&&((pos[pick]!==-1&&pos[pick]!==j)||(pos.includes(j)&&pos[pick]!==j))?'o-out':'')+'">'+c.title+'</span>').join('')}</div>
    </section>
    <section class="panel o-clues">
      <div class="o-top"><h3>位置线索</h3><span class="small muted">点按划去 · ${done.length}/${p.clues.length}</span></div>
      <p class="o-explain">${notes[v]} 标记固定在位置上。</p>
      ${p.clues.map((c,j)=>`<button data-line="${j}" class="${relate(c,pick)?'related':''}" aria-pressed="${done.includes(j)}"><span class="mono">${done.includes(j)?'✓':num(j)}</span><span>${clueText(p,c)}</span></button>`).join('')}
    </section></div>`
  }
  function apply(j,i=pick,drag=false){
    if(tool==='why')return ctx.why(i+','+j)
    const next={...s,pick:i,tool,pos:pos.slice(),ex:ex.slice()}
    const old=pos[i], occupant=pos.indexOf(j)
    if(tool==='del'){
      if(old===j)return ctx.toast('请先移走这个人，再排除该位置。')
      next.ex[i]^=1<<j
    }else{
      if(old===j){
        if(drag)return
        next.pos[i]=-1
      }else{
        if((ex[i]>>j&1)||(old!==-1&&occupant!==-1&&(ex[occupant]>>old&1)))return ctx.toast('与手动排除标记冲突，请先解除标记。')
        if(occupant!==-1)next.pos[occupant]=old
        next.pos[i]=j
        if(old===-1){
          const nxt=seq(n).map(k=>(k+i+1)%n).find(k=>next.pos[k]===-1)
          if(nxt!==undefined)next.pick=nxt
        }
      }
    }
    const animate=tool==='put'&&!drag&&old!==-1?trackMotion(el):null
    ctx.set(next)
    animate?.()
  }
  draw()
  let gesture=null,suppress=0
  el.onclick=e=>{
    if(e.detail&&performance.now()<suppress)return
    const b=e.target.closest('button')?.dataset
    if(!b)return
    if('find'in b){
      const ids=seq(p.clues.length).filter(j=>relate(p.clues[j],pick))
      ctx.show(people[pick]+'的线索',ids.length?ids.map(j=>'#'+num(j)+' '+clueText(p,p.clues[j])).join('\n\n'):'线索中没有直接提到这个人。每人仍需占据一个不同的位置。')
    }
    if('tool'in b){tool=b.tool;draw()}
    if('pick'in b){pick=+b.pick;draw()}
    if('slot'in b)apply(+b.slot)
    if('line'in b){
      const j=+b.line
      ctx.set({...s,tool,pick,done:done.includes(j)?done.filter(i=>i!==j):done.concat(j)})
    }
  }
  const hover=e=>document.elementFromPoint(e.clientX,e.clientY)?.closest('button[data-slot]')
  el.onpointerdown=e=>{
    if(tool!=='put'||!e.isPrimary||e.button!==0)return
    const b=e.target.closest('button[data-pick],button.filled,button.chosen')
    if(!b)return
    const i=b.dataset.pick!=null?+b.dataset.pick:pos.indexOf(+b.dataset.slot)
    if(i===-1)return
    b.setPointerCapture(e.pointerId)
    gesture={id:e.pointerId,i,x:e.clientX,y:e.clientY}
  }
  el.onpointermove=e=>{
    if(gesture?.id!==e.pointerId)return
    if(!gesture.ghost){
      if(Math.hypot(e.clientX-gesture.x,e.clientY-gesture.y)<7)return
      const ghost=document.createElement('div')
      ghost.className='o-ghost'
      ghost.textContent=people[gesture.i]
      el.append(ghost);gesture.ghost=ghost
    }
    gesture.ghost.style.transform='translate('+(e.clientX-32)+'px,'+(e.clientY-50)+'px)'
    el.querySelector('.o-target')?.classList.remove('o-target')
    hover(e)?.classList.add('o-target')
  }
  el.onpointercancel=el.onpointerup=e=>{
    if(gesture?.id!==e.pointerId)return
    const current=gesture;gesture=null
    if(!current.ghost)return
    current.ghost.remove();suppress=performance.now()+250
    el.querySelector('.o-target')?.classList.remove('o-target')
    const target=hover(e)
    if(e.type==='pointerup'&&target&&el.contains(target))apply(+target.dataset.slot,current.i,true)
  }
}
export function validate(p,s){
  const inRange=(x,n)=>Number.isInteger(x)&&x>=0&&x<n
  const distinct=a=>new Set(a).size===a.length
  return !!s&&Array.isArray(s.pos)&&s.pos.length===p.n&&s.pos.every(x=>x===-1||inRange(x,p.n))&&
    distinct(s.pos.filter(x=>x!==-1))&&Array.isArray(s.ex)&&s.ex.length===p.n&&
    s.ex.every((x,i)=>inRange(x,1<<p.n)&&(s.pos[i]===-1||!(x>>s.pos[i]&1)))&&
    Array.isArray(s.done)&&s.done.every(x=>inRange(x,p.clues.length))&&distinct(s.done)&&
    inRange(s.pick,p.n)&&opts.some(([key])=>key===s.tool)
}
