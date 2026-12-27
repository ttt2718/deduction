const {serve,url,stop}=require('./browser.cjs')
const {chromium}=require('playwright')
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict')
;(async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'deduction-profile-'))
 const options={executablePath:process.env.CHROME_PATH,headless:true,args:['--no-sandbox'],viewport:{width:390,height:844},hasTouch:true,isMobile:true,reducedMotion:'reduce'}
 let ctx
 try {
   await serve('dist')
   ctx=await chromium.launchPersistentContext(dir,options)
   const page=ctx.pages()[0]||await ctx.newPage()
   await page.goto(url())
   await page.waitForFunction(()=>document.querySelector('.status')?.textContent.includes('已就绪'))
   await page.locator('[data-act="mute"]').click()
   await page.goto(url()+'#p=truth.5.joint.RESTART')
   await page.locator('[data-yes="0"]').click()
   await page.locator('[data-act=notes]').click();await page.locator('#scratch').fill('冷启动验证')
   await page.locator('[data-act=close]').first().click()
   await page.locator('[data-act=home]').click()
   await page.waitForSelector('[data-act^="resume:truth"]')
   await ctx.close()
   stop()
   ctx=await chromium.launchPersistentContext(dir,{...options,offline:true})
   const p=ctx.pages()[0]||await ctx.newPage()
   const errors=[]
   p.on('pageerror',e=>errors.push(e.message))
   await p.goto(url())
   await p.locator('[data-act^="resume:truth"]').click()
   assert.equal(await p.locator('[data-yes="0"]').getAttribute('aria-pressed'),'true')
   await p.locator('[data-act=notes]').click()
   assert.equal(await p.locator('#scratch').inputValue(),'冷启动验证')
   await p.locator('[data-act=close]').first().click()
   console.log('new browser process, stopped origin, offline context, restored board and notes')
   const cdp=await ctx.newCDPSession(p)
   const started=Date.now()
   const samples=[]
   for(let round=0;round<12;round++){
     await p.evaluate(async()=>{
       for(let i=0;i<100;i++){
          document.querySelector('[data-no="1"]').click()
          if(i%10===9)await new Promise(requestAnimationFrame)
       }
     })
     await p.evaluate(()=>new Promise((resolve,reject)=>{
       const r=indexedDB.open('deduction-puzzles')
       r.onsuccess=()=>{
          const db=r.result
          const t=db.transaction('local').objectStore('local').get('profile')
          t.onsuccess=()=>{const s=Object.values(t.result.sessions)[0];db.close();if(s.undo.length!==90)reject(Error('unexpected undo count'));else resolve()}
       }
     }))
     await cdp.send('HeapProfiler.collectGarbage')
     const {usedSize}=await cdp.send('Runtime.getHeapUsage')
     const {nodes}=await cdp.send('Memory.getDOMCounters')
     samples.push([100*(round+1),usedSize,nodes])
   }
   console.log('actions, post-GC heap bytes and nodes',samples,'duration ms',Date.now()-started)
   assert.deepEqual(errors,[])
   await p.locator('[data-act=home]').click()
   await p.goto(url()+'#p=lab.6.ising.SPIN27')
   await p.locator('[data-lab=sample]').click();await p.locator('[data-record]').first().waitFor()
   console.log('fresh offline Ising experiment OK')
 }finally{if(ctx)await ctx.close();stop();fs.rmSync(dir,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1})
