// This file is appended to the hashed asset inventory by scripts/build.js.
// All requests are resolved relative to the registration scope, including project Pages URLs.
const root=self.registration.scope, prefix='deduction:'+new URL(root).pathname+':', name=prefix+revision
function url(path){return new URL(path,root).href}
async function matches(response,hash){
  if(!response?.ok)return false
  const bytes=await response.clone().arrayBuffer()
  const digest=await crypto.subtle.digest('SHA-256',bytes)
  return [...new Uint8Array(digest)].map(n=>n.toString(16).padStart(2,'0')).join('')===hash
}
async function fill(cache,path,hash,prior){
  const href=url(path)
  if(await matches(await cache.match(href),hash))return true
  for(const old of prior){
    const previous=await old.match(href)
    if(await matches(previous,hash)){await cache.put(href,previous);return true}
  }
  const fresh=await fetch(href,{cache:'reload'})
  if(!await matches(fresh,hash))throw Error('Inconsistent file '+path)
  await cache.put(href,fresh)
  return true
}
async function populate(){
  const keys=(await caches.keys()).filter(k=>k.startsWith(prefix)&&k!==name)
  const prior=await Promise.all(keys.map(k=>caches.open(k)))
  const cache=await caches.open(name),queue=Object.entries(files)
  await Promise.all(Array.from({length:5},async()=>{
    while(queue.length){
      const [path,hash]=queue.shift()
      await fill(cache,path,hash,prior)
    }
  }))
}
self.addEventListener('install',event=>event.waitUntil(populate()))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  await self.clients.claim()
  const keys=await caches.keys()
  await Promise.all(keys.filter(k=>k.startsWith(prefix)&&k!==name).map(k=>caches.delete(k)))
})()))
self.addEventListener('message',event=>{
  if(event.data==='activate')event.waitUntil(self.skipWaiting())
  if(event.data==='audit')event.waitUntil((async()=>{
    let ok=false
    try{await populate();ok=true}catch{}
    event.source?.postMessage({type:'integrity',revision,ok})
  })())
})
self.addEventListener('fetch',event=>{
  const request=event.request
  if(request.method!=='GET'||!request.url.startsWith(root))return
  const path=request.url.slice(root.length).split('?')[0]||'index.html'
  if(!Object.hasOwn(files,path))return
  event.respondWith((async()=>{
    const cache=await caches.open(name)
    const reply=await cache.match(url(path))
    if(reply)return reply
    await fill(cache,path,files[path],[])
    return cache.match(url(path))
  })())
})
