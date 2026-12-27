import {engines,keys,randomSeed,code,daily} from './catalog.js'
let next=0, reserve=[], stock=[], prep, idle, active
const bank=new Map()
export function prepare(){
  if(!prep)prep=fetch('./bank.json').then(r=>r.json()).then(items=>{
    for(const {spec,p} of items){bank.set(code(spec),p);reserve.push(spec)}
  }).catch(()=>{})
  return prep
}
function run(spec,background=false){
  return new Promise((resolve,reject)=>{
    const name=background?'idle':'active'
    let w=background?idle:active
    if(!w){
      try{w=new Worker(new URL('./worker.js',import.meta.url),{type:'module',name})}
      catch{resolve(engines[spec.key].generate(spec.seed,spec.level,spec.variant||''));return}
      if(background)idle=w
      else active=w
    }
    const id=++next
    function cleanup(){
      clearTimeout(timeout)
      w.removeEventListener('message',receive)
      w.removeEventListener('error',err)
    }
    function err(){
      cleanup()
      try{resolve(engines[spec.key].generate(spec.seed,spec.level,spec.variant||''))}
      catch(e){reject(e)}
    }
    function receive(e){
      if(e.data.id!==id)return
      cleanup()
      if(e.data.error)reject(Error(e.data.error))
      else resolve(e.data.p)
    }
    const timeout=setTimeout(()=>{cleanup();reject(Error('生成时间过长，请重新尝试'))},30000)
    w.addEventListener('message',receive)
    w.addEventListener('error',err)
    w.postMessage({...spec,id})
  })
}
// A bounded, single-worker idle queue. Keep a ready puzzle at the last played level.
let pending=false
const backlog=[]
function schedule(spec){
  if(backlog.some(item=>code(item)===code(spec)))return
  backlog.push(spec)
  pump()
}
function pump(){
  if(pending||!backlog.length||document.hidden)return
  pending=true
  const spec=backlog.shift()
  setTimeout(async()=>{
    try{
      const id=code(spec)
      if(!bank.has(id))bank.set(id,await run(spec,true))
      if(!spec.daily&&!stock.some(item=>code(item)===id))stock.push(spec)
      if(stock.length>12)bank.delete(code(stock.shift()))
    }catch{}finally{pending=false;pump()}
  },180)
}
export async function prewarm(){
  await prepare()
  schedule(daily())
  for(const key of keys)schedule({key,level:2,variant:'',seed:randomSeed()})
  document.addEventListener('visibilitychange',pump)
}
export async function obtain(request){
  await prepare()
  const {used,...rest}=request
  const spec={variant:'',...rest}
  if(!spec.seed){
    const match=item=>item.key===spec.key&&item.level===spec.level&&item.variant===spec.variant
    const ready=stock.find(match)||reserve.find(item=>match(item)&&!request.used?.includes(code(item)))
    spec.seed=ready?.seed||randomSeed()
    if(ready){stock=stock.filter(v=>v!==ready);reserve=reserve.filter(v=>v!==ready)}
    schedule({key:spec.key,level:spec.level,variant:spec.variant,seed:randomSeed()})
  }
  await prepare()
  const id=code(spec)
  const p=bank.get(id)||await run(spec)
  if(!spec.daily)bank.delete(id)
  return {spec,p:structuredClone(p)}
}
