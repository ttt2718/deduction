// Exercise real Service Worker installation, repair and waiting→activation without
// writing to the actual dist/ directory. Requires a build and Playwright.
const {serve,launch,url,stop}=require('./browser.cjs')
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict')
const hash=val=>require('node:crypto').createHash('sha256').update(val).digest('hex')
async function test(b,temp){
  const ctx=await b.newContext({locale:'zh-CN',viewport:{width:390,height:844},reducedMotion:'reduce'})
  const p=await ctx.newPage(),errors=[]
  p.setDefaultTimeout(30000)
  p.on('pageerror',e=>errors.push(e.message))
  const click=key=>p.locator('[data-act="'+key+'"]').first().click()
  await p.goto(url())
  const ready=async()=>p.waitForFunction(()=>document.querySelector('dialog[open] [data-offline],body:not(:has(dialog[open])) [data-offline]')?.textContent.includes('已就绪'))
  await ready()
  await click('daily');await click('notes')
  await p.locator('#scratch').fill('更新前的标记')
  await click('close');await click('home')
  // Delete a necessary worker and corrupt one picture. Both must be restored.
  const inspect=()=>p.evaluate(async()=>{
    const c=await caches.open((await caches.keys())[0])
    const pic=await c.match('./assets/grid.webp')
    return [!!await c.match('./worker.js'),(await pic.arrayBuffer()).byteLength]
  })
  const complete=await inspect()
  assert(complete[0]&&complete[1]>2000)
  await p.evaluate(async()=>{
    const c=await caches.open((await caches.keys())[0])
    await c.delete('./worker.js')
    await c.put('./assets/grid.webp',new Response('BAD'))
  })
  assert.deepEqual(await inspect(),[false,3])
  await click('settings');await click('audit');await ready()
  assert.deepEqual(await inspect(),complete)
  console.log('repaired missing and corrupted files',complete)
  const css=path.join(temp,'style.css'),sw=path.join(temp,'sw.js'),orig=fs.readFileSync(css)
  fs.appendFileSync(css,'\n:root{--verified-build:2}\n')
  const updated=fs.readFileSync(sw,'utf8').replace(hash(orig),hash(fs.readFileSync(css))).replace(/revision="[^"]+"/,'revision="next-test"')
  fs.writeFileSync(sw,updated)
  await click('update')
  await p.waitForFunction(()=>document.querySelector('[data-act=update]')?.textContent==='应用更新')
  await click('update')
  await p.waitForFunction(()=>getComputedStyle(document.documentElement).getPropertyValue('--verified-build').trim()==='2')
  await ready()
  assert.equal(await p.evaluate(async()=>(await caches.keys()).length),1)
  await click('daily');await click('notes')
  assert.equal(await p.locator('#scratch').inputValue(),'更新前的标记')
  assert.deepEqual(errors,[])
  console.log('updated and reloaded; profile and note restored')
}
;(async()=>{
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'deduction-'))
 try{
   fs.cpSync('dist',temp,{recursive:true});await serve(temp)
   const b=await launch()
   try{await test(b,temp)}finally{await b.close()}
 }finally{stop();fs.rmSync(temp,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1})
