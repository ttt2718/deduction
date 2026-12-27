import {code,parseCode,keys} from './catalog.js'
const DB='deduction-puzzles',VERSION=2
let conn, fallback=false
function open(){
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open(DB,VERSION)
    req.onupgradeneeded=()=>{
      if(!req.result.objectStoreNames.contains('local'))req.result.createObjectStore('local')
    }
    req.onsuccess=()=>resolve(req.result)
    req.onerror=()=>reject(req.error)
    req.onblocked=()=>reject(Error('其他窗口正在使用旧版存档'))
  })
}
export function fresh(){
  return {version:VERSION,settings:{auto:true,mute:false,adaptive:true,noHints:false,lastLevel:2},history:[],sessions:{},stars:{},misses:{},days:{}}
}
export function migrate(raw){
  if(!raw)return fresh()
  if(![1,2].includes(raw.version))throw Error('无法识别存档版本，请先更新游戏')
  const base=fresh()
  const data={...base,...raw,settings:{...base.settings,...raw.settings},version:VERSION}
  if(raw.version===1&&raw.current){
    data.sessions[code(raw.current.spec)]=raw.current
    delete data.current
  }
  return data
}
export async function load(){
  let data
  try{
    conn=await open()
    data=await new Promise((res,rej)=>{
      const req=conn.transaction('local').objectStore('local').get('profile')
      req.onsuccess=()=>res(req.result);req.onerror=()=>rej(req.error)
    })
  }catch{
    fallback=true
    try{data=JSON.parse(localStorage.getItem('dd-profile')||'null')}catch{}
  }
  return migrate(data)
}
export function persist(data){
  if(fallback){
    localStorage.setItem('dd-profile',JSON.stringify(data))
    return Promise.resolve()
  }
  return new Promise((res,rej)=>{
    const t=conn.transaction('local','readwrite')
    t.objectStore('local').put(data,'profile')
    t.oncomplete=()=>res()
    t.onabort=()=>rej(t.error)
  })
}
function assert(ok){if(!ok)throw Error('存档格式或题目数据不正确，未覆盖本机存档')}
function safe(v,n=0){
  assert(n<50)
  if(typeof v==='number')assert(Number.isFinite(v))
  if(typeof v==='string')assert(!/[<>"'`]/.test(v))
  if(v&&typeof v==='object')for(const k of Object.keys(v)){
    assert(!['__proto__','constructor','prototype'].includes(k)&&!/[<>"'`]/.test(k))
    safe(v[k],n+1)
  }
}
function spec(g,id){
  assert(g&&keys.includes(g.key)&&Number.isInteger(g.level)&&typeof g.seed==='string')
  const orig=parseCode(code(g))
  assert(orig&&(!id||code(orig)===id)&&g.key===orig.key&&g.seed===orig.seed&&(g.variant||'')===orig.variant)
  if(g.daily)assert(/^\d{4}-\d{2}-\d{2}$/.test(g.daily))
  for(const k of ['elapsed','hints','errors','due','step','at'])if(k in g)assert(Number.isFinite(g[k])&&g[k]>=0)
}
export function decode(text){
  const raw=JSON.parse(text,(k,v)=>{
    assert(!['__proto__','constructor','prototype'].includes(k))
    return v
  })
  assert(raw&&raw.version&&Array.isArray(raw.history)&&raw.history.length<=5000)
  const d=migrate(raw)
  for(const k of ['sessions','stars','misses','days','settings'])assert(d[k]&&typeof d[k]==='object'&&!Array.isArray(d[k]))
  assert(Object.keys(d.sessions).length<=100)
  for(const [id,g] of Object.entries(d.sessions)){
    spec(g.spec,id)
    assert(g.s&&typeof g.s==='object'&&Array.isArray(g.undo)&&Array.isArray(g.redo)&&typeof g.note==='string'&&g.note.length<=12000)
    for(const k of ['elapsed','hints','errors','at'])assert(Number.isFinite(g[k])&&g[k]>=0)
    assert(g.undo.length<=91&&g.redo.length<=91)
    if(g.base)assert(Array.isArray(g.base.undo)&&Array.isArray(g.base.redo)&&g.base.undo.length<=91&&g.base.redo.length<=91)
    delete g.p
    safe([g.s,g.undo,g.redo,g.base])
  }
  for(const k of ['stars','misses'])for(const [id,g] of Object.entries(d[k]))spec(g,id)
  for(const g of d.history){
    spec(g)
    if(g.trail)assert(Array.isArray(g.trail)&&g.trail.length<=90)
    if(g.note)assert(typeof g.note==='string'&&g.note.length<=12000)
    safe([g.state,g.trail])
  }
  for(const k of ['mute','auto','adaptive','noHints'])assert(typeof d.settings[k]==='boolean')
  assert(Number.isInteger(d.settings.lastLevel)&&d.settings.lastLevel>=1&&d.settings.lastLevel<=7)
  return d
}
export function encode(data){
  return JSON.stringify(data,(k,v)=>k==='p'&&v?.rules&&v?.name?undefined:v)
}
