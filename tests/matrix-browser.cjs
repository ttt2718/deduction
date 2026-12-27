// Optional Playwright acceptance tests. The game itself requires no dependencies.
const {serve,launch,url,stop}=require('./browser.cjs')
const assert=require('node:assert/strict')
const out=process.env.SHOTS||'/tmp'
async function run() {
  await serve(process.env.ROOT||'.')
  const b=await launch()
  try {
    const page=await b.newPage({viewport:{width:390,height:844},locale:'zh-CN',reducedMotion:'reduce',hasTouch:true})
    const errs=[]
    page.on('pageerror',e=>errs.push(e.message))
    page.setDefaultTimeout(7000)
    const click=css=>page.locator(css).first().click()
    const close=()=>click('dialog [data-act=close]')
    const act=x=>click('[data-act="'+x+'"]')
    const screenshot=async id=>{
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow in '+id)
      await page.screenshot({path:out+'/matrix-'+id+'.png',animations:'disabled'})
    }
    for(const key of ['grid','truth']) {
      const mode=await import('../modes/'+key+'.js')
      for(const [variant] of mode.variants) {
        const seed='VERIFY-'+variant,level=7,p=mode.generate(seed,level,variant)
        await page.goto(url()+'#p='+key+'.'+level+'.'+variant+'.'+seed)
        await page.waitForSelector('.m-'+key+' button')
        await page.evaluate(()=>window.scrollTo(0,0))
        for(const [width,height,t] of [[320,625,'dark'],[844,390,'light'],[1140,840,'dark'],[390,844,'light']]) {
          await page.setViewportSize({width,height})
          await page.evaluate(theme=>document.documentElement.dataset.theme=theme,t)
          await screenshot(variant+'-'+width)
        }
        await act('assume')
        if(key==='grid') {
          await click('[data-tool=no]')
          await click('[data-cell]')
          await click('[data-tool=erase]')
          await click('[data-cell]')
          assert.equal(await page.locator('.g-cell.g-x').count(),0)
          await click('[data-clue="0"]')
          assert.equal(await page.locator('.g-done').count(),1)
          await click('[data-pin="0"]')
          await click('[data-turn="1"]')
          await screenshot(variant+'-pinned')
          await click('[data-turn="-1"]')
          await click('[data-unpin]')
          await click('.g-pick [data-jump]')
          await click('[data-tool=why]')
          await click('[data-cell]')
          await close()
          await click('.g-overview summary')
          await click('.g-overview [data-jump]')
        } else {
          if(p.joint) {
            await click('[data-ban="0"]')
            await click('[data-pick="0"]')
            await click('[data-why="j0"]')
            await close()
          }
          await click('[data-yes="1"]')
          await click('[data-no="1"]')
          await click('[data-why="r1"]')
          await close()
          if(await page.locator('[data-person]').count())await click('[data-person]')
        }
        await act('discard')
        if(key==='grid') {
          for(let i=p.n;i<p.world.length;i++) {
            if(i%p.n===0)await page.selectOption('[data-group="0"]',String(Math.floor(i/p.n)))
            const k='[data-cell="'+p.world[i]+'.'+i+'"]'
            if(!await page.locator(k).evaluate(e=>e.classList.contains('g-ok')))await click(k)
            if(i===p.n) {
              await click('.g-x.g-projected')
              await page.waitForSelector('dialog[open]')
              await close()
            }
          }
        }else {
          for(let i=0;i<p.n;i++)await click('[data-'+(mode.role(p.world,i)?'yes':'no')+'="'+i+'"]')
          if(p.joint)await click('[data-pick="'+mode.actor(p.world)+'"]')
        }
        await act('undo')
        await act('redo')
        await screenshot(variant+'-solved')
        await act('submit')
        await page.waitForSelector('dialog .success')
        await close()
        console.log('verified',key,variant)
      }
    }
    assert.deepEqual(errs,[])
  }finally {await b.close();stop()}
}
run().catch(e=>{console.error(e);process.exitCode=1;stop()})
