// Optional Playwright browser exercise. Run from repository root.
const {serve,launch,url,stop}=require('./browser.cjs')
const assert=require('node:assert/strict')
const out=process.env.SHOTS||'/tmp'
async function run(){
 await serve(process.env.ROOT||'.')
 const browser=await launch()
 try {
   const errors=[]
   const page=await browser.newPage({locale:'zh-CN',viewport:{width:390,height:844},reducedMotion:'reduce'})
   page.on('pageerror',e=>{console.log(e.message);errors.push(e.message)})
   page.setDefaultTimeout(15000)
   const tap=selector=>page.locator(selector).first().click()
   const close=()=>tap('dialog [data-act=close]')
   async function snap(id){
    await page.screenshot({path:out+'/proof-'+id+'.png',animations:'disabled'})
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),id+' horizontal overflow')
   }
   async function submit(){
    await tap('[data-act=submit]')
    await page.locator('dialog .success').waitFor()
    await close()
   }
   for(const key of ['order','case']){
    const mode=await import('../modes/'+key+'.js')
    for(const [v] of mode.variants){
      console.log('checking',key,v)
      const level=7,seed='PROOF-'+v,p=mode.generate(seed,level,v)
      await page.goto(url()+'#p='+key+'.'+level+'.'+v+'.'+seed)
      await page.waitForSelector('.m-'+key).catch(async e=>{console.error((await page.locator('body').innerText()).slice(0,800));throw e})
      await page.evaluate(()=>window.scrollTo(0,0))
      await snap(v)
      for(const [width,height,theme] of [[320,640,'dark'],[844,390,'light'],[1320,850,'light']]){
       await page.setViewportSize({width,height})
       await page.evaluate(value=>document.documentElement.dataset.theme=value,theme)
       await snap(v+width)
      }
      await page.setViewportSize({width:390,height:844})
      await page.evaluate(()=>window.scrollTo(0,0))
      if(key==='order'){
       const who=i=>'[data-pick="'+i+'"]',seat=j=>'[data-slot="'+j+'"]'
       await tap('[data-find]');await page.waitForSelector('dialog[open]');await close()
       await tap('[data-tool=del]');await tap(seat(0))
       assert(await page.locator(seat(0)).evaluate(b=>b.classList.contains('removed')))
       await tap('[data-act=undo]')
       await tap('[data-tool=why]');await tap(seat(1))
       await page.waitForSelector('dialog[open]');await close()
       await tap('[data-tool=put]')
       await page.locator(who(0)).dragTo(page.locator(seat(0)))
       assert.equal(await page.locator(seat(0)+' .o-who').textContent(),p.people[0])
       await tap(who(1));await tap(seat(1));await tap(who(0));await tap(seat(1))
       assert.equal(await page.locator(seat(0)+' .o-who').textContent(),p.people[1])
       await snap(v+'work')
       await tap('[data-line="0"]')
       assert.equal(await page.locator('[data-line="0"]').getAttribute('aria-pressed'),'true')
       for(let i=0;i<p.n;i++){
        const seatId=seat(p.answer[i])
        if(await page.locator(seatId+' .o-who').textContent()!==p.people[i]){
          await tap(who(i));await tap(seatId)
        }
       }
      }else{
       await tap('.c-scrub [data-cursor="1"]')
       assert.equal(await page.locator('.c-scrub strong').textContent(),p.times[1])
       await tap('[data-person="0"]')
       await page.waitForSelector('dialog[open]');await close()
       await tap('[data-tab="1"]')
       await snap(v+'records')
       await tap('[data-prove="0"]')
       await page.waitForSelector('dialog[open]');await close()
       for(const i of p.core)await tap('[data-select="'+i+'"]')
       await tap('[data-tab="2"]')
       await tap('[data-choice="erase"]');await tap('[data-answer="0,0"]')
       await tap('[data-choice="why"]');await tap('[data-answer="0,0"]')
       await page.waitForSelector('dialog[open]');await close()
       await tap('[data-choice="pick"]')
       const fields=['person','time','tool','trace']
       for(const [i,f] of fields.entries())await tap('[data-answer="'+i+','+p.answer[f]+'"]')
       await snap(v+'answer')
      }
      await submit()
    }
   }
   assert.deepEqual(errors,[])
 }finally{await browser.close();stop()}
}
run().catch(e=>{console.error(e);stop();process.exitCode=1})
