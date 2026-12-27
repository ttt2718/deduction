const revision="2a2e04a97ca2bc497641",files={"app.js":"49bba4c5103a39db816ae888953c74c14f8b162d152357ff5c57efff241ac5ab","assets/case.webp":"aa3b833d7edcc7fdaddd7e186739fba02ff0f20fb88d111f542178954bec9b51","assets/circuit.webp":"89f675bb050e7783f24429b67cdbe31c981c9f3bd110924c820d2bd82c927070","assets/daily.webp":"eeb5ac2c4c335957a50507249092c67c3bac98c2eeddc7f3b3d0176eface2e8f","assets/grid.webp":"1be7780c7fc71783011dcad8692f99b5c74a37bccc9f02dfba9d239be1315e30","assets/icon-180.png":"05efadcaf689a480caaa9e2a801dbbea879a3f79c28d2836af4c9506e081f88e","assets/icon-192.png":"0300b720e7e451ee778e5272d26ccfe981a10107962954e0d732e7369f023947","assets/icon-512.png":"465248b65635a31fe65c52ff3686135a3941d713146b9cc83a467e43ebbc4ff2","assets/lab.webp":"a5c90dc7c0615c80f431aaf8d13fcf368e34bf121becdd030f28d68193d32c86","assets/mark.svg":"914d99be70a46df96036106b09d2583976f10f6e8894ef157ecf25b1c47bb6dc","assets/maskable.png":"01db7fe4071366304f4db19af753726fa28acb7528ffcf5ba3cbfc41d5477fc3","assets/order.webp":"50862cf61183435eb256ab8cb09f225adf8b986a0f3960198019e7a88f42d5f3","assets/truth.webp":"a0dad7c8ce87c8be31d1c210c7fdd880de5ac0e2be0ffe1ddb8aecaf6ff99f2b","bank.json":"2b3c0f5265b193f183875b8ecc07b064eeded2ec75b39990d75fb12d3871f0d6","catalog.js":"0e0231595988a2dac8d3010de9282027a5c5a67b9c83b5750d47554bdbf19452","core.js":"3cabe8b0afd82da993015a6be9f1ad9db237d135114cb007d5002fc1c6918699","index.html":"9be8f2f19b72b512c6fbf72de9c5a5f576a5c7a33e3722c95b74e250fb345ce6","library.js":"40b32cdc256c7042a63be4d0d6e2b8b580b22a096d39c5434603cd1fd1ee6cf5","manifest.webmanifest":"ba624addb6eeea5b51469828d1aa6e1fe31196f4008b94560761632acc1f5262","modes/case.css":"33917beeca5e66b075831a143b1614a599d335ae2392bb22cf43560894597650","modes/case.js":"98548d2c53361cb632919c575ab809c5b22ff938dbd61d417e027d073d8cc4d8","modes/circuit.css":"2fe820f02cd61ea490eef739a80706084e38c451dfc148267a79926d8bf9f9cd","modes/circuit.js":"5a74fae681cd9c1d607d204957864d3d1fd85ce248a6dc949fc03ac4cab14b48","modes/dossier.js":"6a055b62b6092bf9d8551e58f64f4b32472080105b12e671df7885b0341997d2","modes/grid.css":"13c8cdd713d3b90002c85b314df3fa7ac78de584768c37b9b92e2ae33e1c5bb4","modes/grid.js":"74c659ae6219d8a5b15d2ea12e0858d8a73511d97659702ef288834596303751","modes/lab-models.js":"3c6a15e6ac7fbf82c01ea93f7c302157193d1684cfe1a2270953a86ba16b0350","modes/lab.css":"bbc56ebe30050e421e02fb00a7bcd2e583fd27322885cbc5670b4157cf0625b5","modes/lab.js":"013cad4fc9e27ee5312bc648c65ac619759196450ab853b14740690c38455caf","modes/order.css":"f5e1ea93588a8fe4ba45a4ff50cf5d4f7dc8b70fac12cfb376495ce4c6d81802","modes/order.js":"b93cf9af9b6e790c1cb701958f229c166af78931655e6d5829b7e1b638370aef","modes/truth.css":"08a98d2ab02f1e58d3569f2c9a5ca75972b5a77cae34707a5aeb3e3d5827ed74","modes/truth.js":"a8349bf15e91f02d6e775797d7ca43d7e6428bf83a749c2d54c5cd1ce41dd45f","queue.js":"1328a2d6ef342422a42651b547e5f095985f15d72f37046ba25ae59deba68331","storage.js":"69e4047d93dbbe18d4faedfe348255eb8ac1feeedc81f0e5d45ebf3ccf29bee6","style.css":"da8b56e320e532896aa3ed4b252ed7dcd27098343f90541847e32ee1fb20e709","ui.js":"993a5aecbb816f2066a954c3ff6f11badbed34b9d718fa925e94100de66093ad","worker.js":"47bb82f06e04683cdd6158b3b2327522c8e0c83bf38ecbcbde6a9928be7a4e44"}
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
