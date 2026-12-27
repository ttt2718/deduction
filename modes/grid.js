import {rng} from '../core.js'

const stories = [
  ['光谱观测站','观测','研究员','苏青 叶白 陈牧 夏宁 温时 林秋','目标','红星 脉冲 星云 双星 日珥 月面','仪器','棱镜 光栅 透镜 反镜 天线 光纤','滤片','琥珀 紫罗 银灰 湖蓝 翠绿 朱红'],
  ['午夜特快','车厢','旅客','安娜 丹尼 路易 索菲 凯特 亚当','行李','相机 画箱 提琴 书包 帐篷 手杖','饮品','红茶 奶茶 美式 汽水 果汁 豆浆','目的地','松原 云港 石城 桥北 山谷 盐湖'],
  ['瓷器工坊','窑位','陶师','余川 丁石 吴卓 方歆 姜冉 艾田','器形','小盏 长瓶 方壶 汤碗 底盘 茶罐','釉色','青白 米黄 月白 茄紫 瓷绿 天蓝','纹样','祥云 海浪 竹叶 白鹤 飞鱼 山川'],
  ['海岛电台','节目','主播','小宛 舒泽 阿见 小川 余音 江宁','主题','电影 气象 科学 体育 戏剧 诗歌','来宾','小白 阿岳 沈希 韩鹿 兰晓 洛宁','配乐','钢琴 古筝 小号 吉他 口琴 鼓点']
]
export const variants = [['links','关联排除'],['space','相邻与距离'],['logic','复合命题']]
const bits = Array.from({length:64},(_,m)=>Array.from({length:6},(_,i)=>i).filter(i=>m>>i&1))
const pop = bits.map(a=>a.length)
const sole = m => bits[m][0]
const valid = (op,x,y) => op===0 ? x===y : op===1 ? x!==y : op===2 ? x<y : op===3 ? x+1===y : Math.abs(x-y)===op-3
// op 0: same, 1: different, 2: before, 3: immediately before, 4+: distance op-3
const tables = {}
function relations(n) {
  if (tables[n]) return tables[n]
  const all = (1<<n)-1
  function table(op,sign,reverse) {
    const t = new Uint8Array(all+1)
    for(let m=1;m<=all;m++) {
      const i=sole(m)
      t[m]=t[m&(m-1)]
      for(let j=0;j<n;j++)
        if ((reverse?valid(op,j,i):valid(op,i,j))===sign) t[m]|=1<<j
    }
    return t
  }
  return tables[n]=Array.from({length:n+3},(_,op)=>[table(op,true,false),table(op,true,true),table(op,false,false),table(op,false,true)])
}
function evaluate(a,w) {return valid(a[2],w[a[0]],w[a[1]])}
function holds(c,w) {
  const a=evaluate(c.a,w)
  if(!c.g) return a
  const b=evaluate(c.b,w)
  return c.g===1?a||b:c.g===2?a!==b:c.g===3?!a||b:!(a&&b)
}
// Given the truth pair, mask bits 1,2,4,8 = FF, FT, TF, TT.
// Arc-consistency never discards a witness even if both subclauses share a variable.
const gates=[12,14,6,11,7]
export function solve(p, clues=p.clues, known=null, budget=Infinity, explain=false) {
  const {n}=p, l=p.items.length, all=(1<<n)-1, R=relations(n)
  const D=new Uint8Array(l).fill(all), weight=new Uint16Array(l)
  for(let i=0;i<n;i++) D[i]=1<<i
  for (const c of clues) {
    weight[c.a[0]]++;weight[c.a[1]]++
    if(c.g){weight[c.b[0]]++;weight[c.b[1]]++}
  }
  let changed=false, nodes=0, maxDepth=0, opening=0, steps=0, rounds=0, failed=0, root, solution
  const log=[]
  function reduce(d,i,m,reason) {
    const v=d[i]&m
    if(v!==d[i]) {
      if (explain) log.push([i,d[i],v,reason])
      steps++
      d[i]=v
      changed=true
    }
    return v
  }
  function restrict(d,a,neg,id) {
    const x=a[0],y=a[1],t=R[a[2]]
    return reduce(d,x,t[neg+1][d[y]],id) && reduce(d,y,t[neg][d[x]],id)
  }
  function propagate(d,depth) {
    do {
      changed=false
      rounds++
      for(let k=n;k<l;k+=n) {
        let assigned=0, seen=0, twice=0
        for(let i=k;i<k+n;i++) {
          const v=d[i]
          if(pop[v]===1) {
            if(assigned&v) return reduce(d,i,0,-1)
            assigned|=v
          }
          twice|=seen&v;seen|=v
        }
        if(seen!==all) {
          if(explain)log.push([-1,k,all^seen,-2])
          return false
        }
        const one=seen^twice
        for(let i=k;i<k+n;i++) {
          if(pop[d[i]]===1)continue
          const forced=one&d[i]
          if(forced) {
            if(pop[forced]>1)return reduce(d,i,0,-3)
            if(!reduce(d,i,forced,-2))return false
          } else if(!reduce(d,i,all^assigned,-1))return false
        }
      }
      for(let i=0;i<clues.length;i++) {
        const {a,g,b}=clues[i]
        if(!g) { if(!restrict(d,a,0,i))return false;continue }
        const x=R[a[2]],y=R[b[2]]
        let mask=gates[g]
        if(!(x[0][d[a[0]]]&d[a[1]]))mask&=3
        if(!(x[2][d[a[0]]]&d[a[1]]))mask&=12
        if(!(y[0][d[b[0]]]&d[b[1]]))mask&=5
        if(!(y[2][d[b[0]]]&d[b[1]]))mask&=10
        if(!mask) return reduce(d,a[0],0,i)
        if((!(mask&3)||!(mask&12)) && !restrict(d,a,mask&3?2:0,i))return false
        if((!(mask&5)||!(mask&10)) && !restrict(d,b,mask&5?2:0,i))return false
      }
      if(!depth&&rounds===1)opening=steps
    } while(changed)
    return true
  }
  function search(d,depth) {
    if(++nodes>budget)return true
    if(depth>maxDepth)maxDepth=depth
    if(!propagate(d,depth)){failed++;return false}
    if(!depth&&explain)root=Array.from(d)
    let j=-1,cost=Infinity
    for(let i=n;i<l;i++) {
      const score=pop[d[i]]*128-weight[i]
      if(pop[d[i]]>1&&score<cost){cost=score;j=i}
    }
    if(j===-1) {
      if(known&&d.every((v,i)=>v===(1<<known[i])))return false
      solution=Array.from(d,sole)
      return true
    }
    const ordered=bits[d[j]], last=known && (d[j]&(1<<known[j]))
    for(let k=0;k<ordered.length+(last?1:0);k++) {
      const v=k===ordered.length?last:1<<ordered[k]
      if(v===last && k!==ordered.length)continue
      const next=d.slice()
      if(explain)log.push([-2,j,v,depth+1])
      next[j]=v
      if(search(next,depth+1))return true
      if(explain)log.push([-3,j,v,depth+1])
    }
    return false
  }
  search(D,0)
  return {solution,exhausted:nodes>budget,root,log,metrics:{nodes,steps,maxDepth,opening,rounds,failed}}
}

function makeClue(p,r,focus,alt) {
  const {n,world:w,level,variant}=p, L=w.length
  const compound=variant==='logic'?.55:variant==='links'?0:[0,0,0,.08,.16,.25,.31,.37][level]
  const sp=variant==='space'
  function atom(x,desired) {
    for(let t=0;t<14;t++) {
      const y=(x>=n&&r()<(sp?.12:level<3?.45:.22))?r.int(n):n+r.int(L-n)
      if(x===y)continue
      const same=Math.floor(x/n)===Math.floor(y/n), h=w[x]-w[y], d=Math.abs(h)
      if(desired) {
        if(d===0)return [x,y,0]
        const before=h<0?[x,y]:[y,x]
        if(variant==='links') {if(!same)return [x,y,1];continue}
        if(!same&&!sp&&r()<(level<3?.48:.21))return [x,y,1]
        if(r()<(level===1?.84:.34)) return [...before,2]
        if(d===1&&r()<.4)return [...before,3]
        return [x,y,d+3]
      }
      const op=r.pick([0,1,2,3,4,r.int(n-1)+4])
      if((same&&op<2)||valid(op,w[x],w[y]))continue
      if(y<n&&((op===2&&y===0)||(op===3&&y===0)||(op>=4&&op-3>Math.max(y,n-1-y))))continue
      return [x,y,op]
    }
    return [x,desired?w[x]:(w[x]+1)%n,0]
  }
  for(let i=0;i<34;i++) {
    let c
    const x=focus??(n+r.int(L-n))
    if(r()<compound) {
      const g=1+r.int(4)
      const vals=r.pick([1,2,0,3].filter(v=>gates[g]>>v&1))
      const a=atom(x,Boolean(vals&2)), b=atom(n+r.int(L-n),Boolean(vals&1))
      if((a[0]===b[0]||a[0]===b[1])&&(a[1]===b[0]||a[1]===b[1]))continue
      c={g,a,b}
    } else c={a:atom(x,true)}
    if(!alt||!holds(c,alt))return c
  }
  return {a:[focus,w[focus],0]}
}
function build(p,r) {
  const {world:w,level,n}=p
  const ids=r.shuffle(w.map((_,i)=>i).slice(n))
  let clues=ids.map(i=>makeClue(p,r,i))
  // Only add constraints that the candidate model satisfies. Each witness yields a discriminator.
  for(let t=0;t<ids.length*3;t++) {
    const {solution:x,exhausted}=solve(p,clues,w,150)
    if(!x&&!exhausted)break
    if(exhausted) {
      const k=ids[t%ids.length]
      clues.push({a:[k,w[k],0]})
    } else clues.push(makeClue(p,r,r.pick(ids.filter(i=>x[i]!==w[i])),x))
  }
  clues=r.shuffle(clues)
  const hard=level>=4||p.variant==='logic'||p.variant==='space'
  const cost=c=>c.g?4:c.a[2]===0?0:c.a[2]===1?1:2
  if(hard)clues.sort((a,b)=>cost(a)-cost(b))
  for(let i=0;i<clues.length;) {
    const less=clues.slice(0,i).concat(clues.slice(i+1))
    const test=solve(p,less,w,400)
    if(test.exhausted)return null
    if(test.solution)i++
    else clues=less
  }
  clues=r.shuffle(clues)
  const result=solve(p,clues,w,650)
  if(result.exhausted||result.solution)return null
  const metrics=result.metrics
  metrics.compound=clues.filter(c=>c.g).length
  return {...p,clues,metrics}
}

export function generate(seed,level,variant='') {
  const r=rng('grid2/'+seed+'/'+level+'/'+variant)
  const n=[0,3,3,4,4,5,5,6][level],k=[0,2,3,3,4,3,4,4][level]
  const story=r.pick(stories), cols=[story[1]], items=Array.from({length:n},(_,i)=>String(i+1)+'号')
  const world=items.map((_,i)=>i)
  for(let j=0;j<k;j++) {
    cols.push(story[2+2*j])
    items.push(...r.shuffle(story[3+2*j].split(' ')).slice(0,n))
    world.push(...r.shuffle(world.slice(0,n)))
  }
  const p={name:story[0],n,level,variant,world,items,cols,
    rules:'按 1 到 '+n+' 号排列'+cols[0]+'，每个编号从每一类各选一项，每项恰好用一次。「同位」即编号相同，「在前」指编号更小，不必相邻。「相距 2」表示编号之差的绝对值为 2。\n条件句只在前件真、后件假时不成立。\n\n任选两类进行配对。点选工具，再点格子落笔，重复点按可移除原始标记。跨表确认会同步，淡色为系统推得，需修改来源。所有位置确定后即可提交。线索可以点按划去，仅作笔记。'}
  let best,rank=-Infinity
  for(let attempt=0;attempt<8;attempt++) {
    const q=build(p,r)
    if(!q)continue
    const m=q.metrics
    if(variant==='space'&&!q.clues.some(c=>c.a[2]>=3))continue
    if(variant==='logic'&&!m.compound)continue
    const difficulty=m.maxDepth*4+m.compound+m.rounds*.03-m.opening*.1
    const score=(level<4?-difficulty:difficulty)+(variant==='logic'?m.compound*6:variant==='space'?q.clues.filter(c=>c.a[2]>=3).length:0)
    if(score>rank){best=q;rank=score}
    if((variant!=='logic'||m.compound>0)&&(variant!=='space'||q.clues.some(c=>c.a[2]>=3))&&
      (level<=2?m.maxDepth===0:level<=4?m.maxDepth<=1:m.maxDepth>=level-4))break
    if(best&&attempt>=2)break
  }
  if(best)return best
  // A fully anchored spanning chain is an exact fallback if every bounded CSP trial times out.
  const clues=world.flatMap((v,i)=>i>=n&&v<n-1?[{a:[i,v,0]}]:[])
  const pin=clues.find(c=>c.a[1]===0)
  if(variant==='space')pin.a=[pin.a[0],1,3]
  if(variant==='logic'){pin.g=1;pin.b=[pin.a[0],1,0]}
  const {metrics,solution}=solve(p,clues,world)
  if(solution)throw Error('矩阵生成未通过互斥校验')
  return {...p,clues,metrics:{...metrics,fallback:true}}
}

function phrase(p,[x,y,op]) {
  const a=p.items[x], b=p.items[y]
  return op===0?a+'与'+b+'同位':op===1?a+'与'+b+'不同位':op===2?a+'在'+b+'之前':op===3?a+'紧挨在'+b+'前面':op===4?a+'与'+b+'相邻':a+'与'+b+'相距 '+(op-3)
}
export function line(p,c) {
  const a=phrase(p,c.a)
  if(!c.g)return a+'。'
  const b=phrase(p,c.b)
  if(c.g===3)return '若「'+a+'」，则「'+b+'」。'
  return '「'+a+'」和「'+b+'」'+['','至少一项成立','恰有一项成立','','不能同时成立'][c.g]+'。'
}
const key=(x,y)=>Math.min(x,y)+'.'+Math.max(x,y)
const parse=k=>String(k).split('.').map(Number)
export function initial(){return {marks:{},pair:[1,0],tool:'yes',done:[]}}
// Maintain one equivalence relation over all attributes, including fixed position tokens.
// Recompute deductions from user input so removing a premise never leaves stale marks.
export function derive(p,s,auto=true) {
  const {items,n}=p
  const parent=items.map((_,i)=>i)
  function find(i){while(i!==parent[i])i=parent[i];return i}
  const excluded=[]
  for(const [k,v] of Object.entries(s.marks)) {
    const [x,y]=parse(k)
    if(v===1)parent[find(x)]=find(y)
    else excluded.push([x,y])
  }
  let keep=true, conflict='',eq,neg
  while(keep) {
    keep=false
    eq=parent.map((_,i)=>find(i))
    neg=new Uint8Array(items.length**2)
    function remove(x,y) {
      const a=eq[x],b=eq[y]
      if(a===b)conflict=items[x]+'与'+items[y]+'同时被确认和排除。'
      neg[a*items.length+b]=neg[b*items.length+a]=1
    }
    for(const pair of excluded)remove(...pair)
    for(let k=0;k<items.length;k+=n)for(let i=k;i<k+n;i++)for(let j=i+1;j<k+n;j++) {
      remove(i,j)
      if(eq[i]===eq[j])conflict=items[i]+'与'+items[j]+'同类，不能占同一位置。'
    }
    if(!auto||conflict)break
    for(let i=0;i<items.length;i++)for(let k=0;k<items.length;k+=n) {
      let possible=-1
      for(let j=k;j<k+n;j++)if(!neg[eq[i]*items.length+eq[j]]) {
        if(possible!==-1){possible=-2;break}
        possible=j
      }
      if(possible===-1)conflict=items[i]+'在「'+p.cols[k/n]+'」中无可选项。'
      if(possible>=0&&find(i)!==find(possible)) {
        parent[find(i)]=find(possible);keep=true
      }
    }
  }
  function read(i,j) {
    if(eq[i]===eq[j])return 1
    if(auto)return neg[eq[i]*items.length+eq[j]]?-1:0
    return excluded.some(([a,b])=>key(eq[a],eq[b])===key(eq[i],eq[j]))?-1:0
  }
  return {conflict,read}
}
function firstError(p,s) {
  return Object.keys(s.marks).find(k=>{
    const [x,y]=parse(k)
    return (p.world[x]===p.world[y])!==(s.marks[k]===1)
  })
}
export function check(p,s) {
  const {world:w,n}=p,{read,conflict}=derive(p,s)
  if(conflict)return {ok:false,message:conflict}
  const remaining=w.slice(n).filter((_,i)=>w.slice(0,n).every(j=>read(i+n,j)!==1)).length
  if(remaining)return {ok:false,complete:false,message:'还有 '+remaining+' 项没有确定编号。请选择各类别与「'+p.cols[0]+'」配对。'}
  const bad=firstError(p,s)
  if(bad)return {ok:false,message:'配对与线索不相容，请重新核对。'}
  return {ok:true,message:'已复原 '+n+' 组完整配对，所有线索成立。'}
}
const idx=i=>'#'+String(i+1).padStart(2,'0')
function transcript(p,test,refs,limit=Infinity) {
  const list=[], name=p.items, nums=m=>bits[m].map(i=>i+1).join('、')
  for(const [i,from,to,k] of test.log) {
    if(i===-2)list.push('↳ '+k+' 层假设，令'+name[from]+'在 '+nums(to)+' 号。')
    else if(i===-3)list.push('↰ 结束第 '+k+' 层，恢复假设前的候选。')
    else if(i===-1)list.push('矛盾，'+p.cols[from/p.n]+'没有一项可在 '+nums(to)+' 号。')
    else {
      const cause=k===-1?'同类占位':k===-2?'该号只余一项':k===-3?'两个编号都只余同一项':refs[k]
      list.push(cause+' · '+name[i]+' '+nums(from)+' → '+(to?nums(to):'无解'))
    }
  }
  if(list.length<=limit)return list.join('\n')
  return list.slice(0,limit-3).join('\n')+'\n… 中间 '+(list.length-limit+3)+' 步略。\n'+list.slice(-2).join('\n')
}
function proof(p) {
  const answer=p.world.slice(0,p.n).map(j=>p.items.filter((_,i)=>p.world[i]===j).join(' · ')).join('\n')
  const r=solve(p,p.clues,null,Infinity,true)
  const all=solve(p,p.clues,p.world,Infinity,true)
  if(all.solution||!r.solution)throw Error('校验未通过')
  const m=all.metrics
  return answer+'\n\n唯一性证明\n将每项的可能编号写成集合，同类不能占同一个编号。对任一线索，只保留能使它成立的配对。复合约束先列出两个分句可取的真假，若只剩一种真值，再筛选对应编号。\n'+
    (m.maxDepth?'候选不唯一时，选剩余编号最少的一项，按编号分类讨论。先试不同于上表的编号，记录每条分支，回退时恢复至分支前。共 '+m.failed+' 条分支因矛盾终止，唯一完整分支即上表。':'只需逐轮排除，无须假设。')+
    '\n\n下列数字均为编号，# 表示线索。\n'+transcript(p,all,p.clues.map((_,i)=>idx(i)))
}
function choose(p,s,focus) {
  const {world:w,n}=p, bad=firstError(p,s)
  const {read}=derive(p,s)
  let k=/^\d+\.\d+$/.test(focus)?focus:bad
  if(!k) {
    let score=Infinity
    for(const c of p.clues) {
      if(c.g)continue
      const [i,j,op]=c.a
      if(read(i,j)!==0)continue
      if(op<2){k=key(i,j);break}
      if(op===2||op===3) {
        if(read(i,n-1)===0){k=key(i,n-1);break}
        if(read(j,0)===0){k=key(j,0);break}
      }
    }
    if(!k) {
      const {root}=solve(p,p.clues,w,Infinity,true)
      for(let i=n;i<w.length;i++)if(read(i,w[i])!==1) {
        for(let j=0;j<n;j++)if(!read(i,j)) {
          const t=!(root[i]>>j&1)?1:pop[root[i]]+(w[i]===j?0:1)
          if(t<score){score=t;k=key(i,j)}
        }
      }
    }
  }
  if(!k)return null
  const [x,y]=parse(k), equal=w[x]===w[y]
  const assumption={a:[x,y,equal?1:0]}
  const extra=Object.entries(s.marks).filter(([m,v])=>{
    const [a,b]=parse(m)
    return k!==m && ((w[a]===w[b])===(v===1))
  }).map(([m,v])=>({a:[...parse(m),v===1?0:1]}))
  // Correct player marks are explicitly cited as premises, never silently assumed.
  // Keep the full proof independent of them, and shrink local contradictions by deletion.
  let candidates=p.clues.map((c,i)=>({c,label:idx(i)}))
  if(!bad) candidates.push(...extra.slice(0,20).map(c=>({c,label:'已记「'+phrase(p,c.a)+'」'})))
  const run=(set,cap=100,trace=false)=>solve(p,[assumption,...set.map(e=>e.c)],null,cap,trace)
  const first=run(candidates,250)
  if(first.exhausted) {
    // An exact proof can always be obtained by restricting the original partition tree.
    candidates=p.clues.map((c,i)=>({c,label:idx(i)}))
  } else {
    for(let i=candidates.length-1;i>=0;i--) {
      const less=candidates.slice(0,i).concat(candidates.slice(i+1))
      const r=run(less,Math.min(120,first.metrics.nodes+4))
      if(!r.solution&&!r.exhausted)candidates=less
    }
  }
  return {x,y,equal,bad:k===bad,assumption,candidates,run}
}
export function hint(p,s,level,focus='') {
  if(level===5)return proof(p)
  const c=choose(p,s,focus)
  if(!c)return '全部编号已经确定，可以提交。'
  const {x,y,bad,assumption,candidates,run}=c
  const region=p.cols[Math.floor(x/p.n)]+' × '+p.cols[Math.floor(y/p.n)]
  const labels=candidates.map(t=>t.label)
  if(level===1)return (bad?'已有一处标记需要回看。':'')+'先关注「'+region+'」这张表。'
  const target=p.items[x]+'与'+p.items[y]
  const brief='检查'+target+'的关系。用到 '+(labels.join('、')||'同类一一对应规则')+'。'
  if(level===2)return brief
  if(level===3)return brief+'\n试着分别假设它们同位和不同位。每项写下可能的编号，一旦同类有两项被迫挤在同一编号，或一个编号无人可选，就能否定这个假设。'
  const r=run(candidates,Infinity,true)
  if(r.solution)throw Error('反证分支仍有可行解')
  return (bad?'原标记有误。':'')+brief+'\n\n反设「'+phrase(p,assumption.a)+'」。下列数字是候选编号。\n'+transcript(p,r,['反设',...labels],24)+
    '\n\n'+(r.metrics.maxDepth?'对剩余编号分类讨论，'+r.metrics.failed+' 条终止分支均矛盾。':'该假设导致矛盾。')+'所以'+target+(c.equal?'必须同位。':'不能同位。')
}
function sources(p,s,auto,x,y) {
  const marks={...s.marks},goal=derive(p,s,auto).read(x,y)
  for (const k of Object.keys(marks)) {
    const old=marks[k]
    delete marks[k]
    if(derive(p,{marks},auto).read(x,y)!==goal)marks[k]=old
  }
  const list=Object.entries(marks).map(([k,v])=>'· '+phrase(p,[...parse(k),v===1?0:1])).join('\n')
  return phrase(p,[x,y,goal===1?0:1])+'，可由下列手动标记推出。\n\n'+list+'\n\n同位关系可以跨表传递，同类只能占一个编号。要改动此格，请先移除冲突的来源标记。'
}
const svg = path=>'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+path+'"/></svg>'
const icons={
  yes:svg('M5 12l5 5 9-10'),
  no:svg('M6 6l12 12 M6 18L18 6'),
  erase:svg('M9 20h-3l-4-4L14 4a2 2 0 0 1 3 0l4 4a2 2 0 0 1 0 3l-9 9zm-2-9 8 8M12 20h9'),
  why:svg('M9 8a3 3 0 1 1 4 3c-1 .5-1 1-1 2m0 3v.1 M21 12a9 9 0 1 1-18 0a9 9 0 1 1 18 0'),
  swap:svg('M4 8h15l-4-4M20 16H5l4 4'),
  jump:svg('M6 18 18 6M8 6h10v10')
}
export function mount(el,p,s,ctx) {
  const {n,items,cols,clues}=p
  const {read,conflict}=derive(p,s,ctx.auto)
  const [a,b]=s.pair, ia=a*n,ib=b*n
  const ids=items.slice(0,n).map((_,i)=>i)
  const choices=i=>cols.map((label,j)=>'<option value="'+j+'" '+(i===j?'selected':'')+'>'+label+'</option>').join('')
  const label=['排除','未知','确认']
  const tools=[['yes','确认'],['no','排除'],['erase','擦除'],...(ctx.noHints?[]:[['why','为什么']])]
  const tool=tools.some(([t])=>t===s.tool)?s.tool:'yes'
  const confirmed=ids.filter(i=>ids.some(j=>read(ia+i,ib+j)===1)).length
  const cells=ids.map(i=>'<strong>'+items[ia+i]+'</strong>'+ids.map(j=>{
    const x=ia+i,y=ib+j,k=key(x,y),v=read(x,y)
    const title=items[x]+' × '+items[y]+'，'+label[v+1]
    return '<button data-cell="'+k+'" class="g-cell '+(v===1?'g-ok':v===-1?'g-x':'')+(s.marks[k]?'':' g-projected')+'" aria-label="'+title+'">'+(v===1?icons.yes:v===-1?icons.no:'')+'</button>'
  }).join('')).join('')
  function matrixFor(c) {
    const [x,y,op]=c.a,g=Math.floor(x/n),h=Math.floor(y/n)
    return op<2&&g!==h?[g,h]:[g||h,0]
  }
  const spotlight=s.pin>=0?'<div class="g-spot"><button aria-label="上一条线索" data-turn="-1">‹</button><button data-jump="'+matrixFor(clues[s.pin]).join('.')+'"><b class="mono">'+idx(s.pin)+'</b> '+line(p,clues[s.pin])+'</button><button aria-label="下一条线索" data-turn="1">›</button><button aria-label="取消置顶" data-unpin="1">'+icons.no+'</button></div>':''
  const live=clues.map((c,i)=>{
    const relations=[c.a,...(c.b?[c.b]:[])].map(([x,y])=>[Math.floor(x/n),Math.floor(y/n)])
    const go=matrixFor(c)
    const visible=relations.some(([x,y])=>key(x,y)===key(a,b)||(x===y&&key(a,b)===key(0,x)))
    const done=s.done.includes(i)
    return '<div class="g-line '+(visible?'g-related ':'')+(done?'g-done':'')+'"><button data-clue="'+i+'" aria-pressed="'+done+'"><i class="mono">'+(done?icons.yes:String(i+1).padStart(2,'0'))+'</i><span>'+line(p,c)+'</span></button><button aria-label="查看'+cols[go[0]]+'与'+cols[go[1]]+'矩阵" data-pin="'+i+'" data-jump="'+go.join('.')+'">'+icons.jump+'</button></div>'
  }).join('')
  const summary=ids.map(j=>'<b>'+items[j]+'</b>'+cols.slice(1).map((col,index)=>{
    const k=(index+1)*n
    const v=ids.find(i=>read(i+k,j)===1)
    return '<button data-jump="'+(index+1)+'.0" aria-label="查看'+col+'与'+cols[0]+'矩阵">'+(v===undefined?'<span class="muted">·</span>':items[v+k])+'</button>'
  }).join('')).join('')
  el.innerHTML='<div class="g-left"><section class="panel g-board">'+spotlight+
    '<div class="g-pick"><select aria-label="行类别" data-group="0">'+choices(a)+'</select><button aria-label="交换行列" data-jump="'+b+'.'+a+'">'+icons.swap+'</button><select aria-label="列类别" data-group="1">'+choices(b)+'</select></div>'+
    '<div class="g-grid" style="--gn:'+n+'"><span class="mono">'+confirmed+'/'+n+'</span>'+ids.map(i=>'<strong>'+items[ib+i]+'</strong>').join('')+cells+'</div>'+
    '<div class="g-tools">'+tools.map(([t,l])=>'<button aria-pressed="'+(t===tool)+'" data-tool="'+t+'">'+icons[t]+l+'</button>').join('')+'</div>'+
    '<p class="g-tip muted '+(conflict?'g-warn':'')+'">'+(conflict||(tool==='why'?'点任一格，查看它成立或被排除的原因。':'点格标记，再点取消。淡色为关联推导。'))+'</p></section>'+
    '<details class="panel g-overview" '+(s.summary?'open':'')+'><summary>配对总览</summary><div style="--gc:'+cols.length+'">'+cols.map(v=>'<small>'+v+'</small>').join('')+summary+'</div></details></div>'+
    '<section class="panel g-hints"><div class="g-heading"><strong>线索</strong><span class="mono">'+s.done.length+' / '+clues.length+'</span><small class="muted">点文字划去，点箭头切表</small></div>'+live+'</section>'
  const edit=more=>ctx.set({...s,summary:el.querySelector('details').open,...more})
  el.querySelectorAll('select').forEach(q=>q.onchange=()=>{
    const i=Number(q.dataset.group),pair=s.pair.slice()
    const next=Number(q.value)
    if(pair[1-i]===next)pair[1-i]=pair[i]
    pair[i]=next
    edit({pair})
  })
  el.onclick=e=>{
    const button=e.target.closest('button')
    if(!button)return
    const d=button.dataset
    if(d.tool)edit({tool:d.tool})
    if(d.turn) {
      const pin=(s.pin+Number(d.turn)+clues.length)%clues.length
      edit({pin,pair:matrixFor(clues[pin])})
    }
    if(d.unpin)edit({pin:-1})
    if(d.jump) {
      const goTop=!button.closest('.g-pick')
      edit({pair:parse(d.jump),pin:d.pin?Number(d.pin):s.pin??-1})
      if(goTop)requestAnimationFrame(()=>document.querySelector('.m-grid .g-board')?.scrollIntoView({block:'start'}))
    }
    if(d.clue) {
      const i=Number(d.clue)
      edit({done:s.done.includes(i)?s.done.filter(j=>j!==i):[...s.done,i]})
    }
    if(d.cell) {
      const k=d.cell, [i,j]=parse(k)
      if(tool==='why'){ctx.why(k);return}
      const value=tool==='yes'?1:tool==='no'?-1:0,marks={...s.marks}
      if(!marks[k]&&read(i,j)) {
        if(value===read(i,j))ctx.toast('这格已自动推得。可用擦除工具查看来源。')
        else if(!ctx.noHints&&!conflict)ctx.show('关联来源',sources(p,s,ctx.auto,i,j))
        else ctx.toast('这格来自其他标记，请先修改来源。')
        return
      }
      if(!value||marks[k]===value)delete marks[k]
      else marks[k]=value
      const next=derive(p,{marks},ctx.auto)
      if(next.conflict&&!ctx.assuming) {ctx.toast(next.conflict);return}
      edit({marks})
    }
  }
}

export function validate(p,s) {
  if(!s||('pin' in s&&(!Number.isInteger(s.pin)||s.pin< -1||s.pin>=p.clues.length))||!Array.isArray(s.pair)||s.pair.length!==2||s.pair[0]===s.pair[1]||
     !s.pair.every(g=>Number.isInteger(g)&&g>=0&&g<p.cols.length)||
     !['yes','no','erase','why'].includes(s.tool)||!s.marks||typeof s.marks!=='object'||Array.isArray(s.marks)||
     !Array.isArray(s.done)||s.done.length>p.clues.length||new Set(s.done).size!==s.done.length||
     !s.done.every(i=>Number.isInteger(i)&&i>=0&&i<p.clues.length)||('summary' in s&&typeof s.summary!=='boolean'))return false
  return Object.entries(s.marks).every(([k,v])=>{
    const [i,j]=parse(k)
    return Number.isInteger(i)&&i>=0&&Number.isInteger(j)&&j<p.items.length&&Math.floor(i/p.n)<Math.floor(j/p.n)&&
      key(i,j)===k&&(v===1||v===-1)
  })
}
