const revision="5c5ea43908f2eb8b1750",files={"app.js":"51d2a655ef5094ba4a4e5d889c3445379f1ed857184e553ad55260fcce3159a0","assets/case.webp":"aa3b833d7edcc7fdaddd7e186739fba02ff0f20fb88d111f542178954bec9b51","assets/circuit.webp":"89f675bb050e7783f24429b67cdbe31c981c9f3bd110924c820d2bd82c927070","assets/daily.webp":"eeb5ac2c4c335957a50507249092c67c3bac98c2eeddc7f3b3d0176eface2e8f","assets/grid.webp":"1be7780c7fc71783011dcad8692f99b5c74a37bccc9f02dfba9d239be1315e30","assets/icon-180.png":"05efadcaf689a480caaa9e2a801dbbea879a3f79c28d2836af4c9506e081f88e","assets/icon-192.png":"0300b720e7e451ee778e5272d26ccfe981a10107962954e0d732e7369f023947","assets/icon-512.png":"465248b65635a31fe65c52ff3686135a3941d713146b9cc83a467e43ebbc4ff2","assets/lab.webp":"a5c90dc7c0615c80f431aaf8d13fcf368e34bf121becdd030f28d68193d32c86","assets/mark.svg":"914d99be70a46df96036106b09d2583976f10f6e8894ef157ecf25b1c47bb6dc","assets/maskable.png":"01db7fe4071366304f4db19af753726fa28acb7528ffcf5ba3cbfc41d5477fc3","assets/order.webp":"50862cf61183435eb256ab8cb09f225adf8b986a0f3960198019e7a88f42d5f3","assets/truth.webp":"a0dad7c8ce87c8be31d1c210c7fdd880de5ac0e2be0ffe1ddb8aecaf6ff99f2b","bank.json":"2b3c0f5265b193f183875b8ecc07b064eeded2ec75b39990d75fb12d3871f0d6","catalog.js":"0e0231595988a2dac8d3010de9282027a5c5a67b9c83b5750d47554bdbf19452","core.js":"3cabe8b0afd82da993015a6be9f1ad9db237d135114cb007d5002fc1c6918699","index.html":"9be8f2f19b72b512c6fbf72de9c5a5f576a5c7a33e3722c95b74e250fb345ce6","library.js":"40b32cdc256c7042a63be4d0d6e2b8b580b22a096d39c5434603cd1fd1ee6cf5","manifest.webmanifest":"ba624addb6eeea5b51469828d1aa6e1fe31196f4008b94560761632acc1f5262","modes/case.css":"687151e66fc1d6d0e2f6a7f8e8ba2d7aad11f08f156e8a60f868f3f6cbdc0753","modes/case.js":"2ae4d697d035b3db316fa55f45c8b6fe9ea677b093f931d150ee21e5ed740779","modes/circuit.css":"2fe820f02cd61ea490eef739a80706084e38c451dfc148267a79926d8bf9f9cd","modes/circuit.js":"5a74fae681cd9c1d607d204957864d3d1fd85ce248a6dc949fc03ac4cab14b48","modes/dossier.js":"34dd104eee18f4282670284f2eac0ebdf37f7fd65527a67d4e7e5e154df70b61","modes/grid.css":"13c8cdd713d3b90002c85b314df3fa7ac78de584768c37b9b92e2ae33e1c5bb4","modes/grid.js":"74c659ae6219d8a5b15d2ea12e0858d8a73511d97659702ef288834596303751","modes/lab-models.js":"3c6a15e6ac7fbf82c01ea93f7c302157193d1684cfe1a2270953a86ba16b0350","modes/lab.css":"bbc56ebe30050e421e02fb00a7bcd2e583fd27322885cbc5670b4157cf0625b5","modes/lab.js":"013cad4fc9e27ee5312bc648c65ac619759196450ab853b14740690c38455caf","modes/order.css":"f5e1ea93588a8fe4ba45a4ff50cf5d4f7dc8b70fac12cfb376495ce4c6d81802","modes/order.js":"4fe2c453efbbfcbc2fb349a01730ce313f020530bb66d76ed21418a3df01f16a","modes/truth.css":"08a98d2ab02f1e58d3569f2c9a5ca75972b5a77cae34707a5aeb3e3d5827ed74","modes/truth.js":"d631476140fa9da0b3bae8c338b365c86d4f08c9f0cbf381ec1eb74dcaf1e602","queue.js":"759f6c9cd3a5b468565635a2c88074189ac564b9f90049324b2105423396c627","storage.js":"cd038409e0b5b09410eac02cc45be7ebc0dd8e33e50829b7d1e72b179d82667f","style.css":"2136128f40fda959ae86dc66fd4082480b9becb0f41f081a28e16e17fa9b358e","ui.js":"a0603dab66e76f0fff0614a14c22316c51d6fdad095ef003a49777eb2feb5f9b","worker.js":"47bb82f06e04683cdd6158b3b2327522c8e0c83bf38ecbcbde6a9928be7a4e44"}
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
