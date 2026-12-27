// Run from the repository root. Requires Playwright and one installed browser.
const {serve,url,stop}=require('./browser.cjs')
const {chromium,webkit}=require('playwright')
const assert=require('node:assert/strict')
async function run(){
  await serve(process.env.ROOT||'.')
  const target=process.env.BROWSER||'chromium'
  const browser=target==='webkit'
    ?await webkit.launch({executablePath:process.env.WEBKIT_PATH})
    :await chromium.launch({executablePath:process.env.CHROME_PATH,args:['--no-sandbox']})
  const c=await import('../modes/circuit.js')
  const lab=await import('../modes/lab.js')
  const {layouts,decode}=await import('../modes/lab-models.js')
  const page=await browser.newPage({locale:'zh-CN',hasTouch:true,isMobile:true,viewport:{width:390,height:844},colorScheme:target==='webkit'?'dark':'light',reducedMotion:'reduce'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e))
  page.setDefaultTimeout(12000)
  const tap=selector=>page.locator(selector).first().tap()
  const action=name=>tap('[data-act="'+name+'"]')
  const control=name=>tap('[data-lab="'+name+'"]')
  const wait=selector=>page.waitForSelector(selector)
  const complete=async()=>{
    await action('submit')
    await wait('.success')
    await action('review:0')
    await page.waitForFunction(()=>document.querySelector('#sheetTitle')?.textContent.includes('解题复盘'))
    assert(!/NaN|undefined/.test(await page.locator('.proof').innerText()))
    await action('close')
  }
  const open=async(code,cls)=>{
    await page.goto(url()+'#p='+code)
    await wait('.m-'+cls)
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth))
  }
  try{
    const seed='QUENCH9'
    await open('circuit.7._.'+seed,'circuit')
    const p=c.generate(seed,7)
    await tap('[data-why="1"]')
    await wait('#modal[open]')
    await action('close')
    await tap('[data-flip="2"]')
    await tap('#cir-reset')
    await action('undo')
    await action('redo')
    for(const i of c.solution(p))await tap('[data-flip="'+i+'"]')
    await complete()
    console.log(target,'clocked circuit OK')
    for(const [type] of lab.variants){
      const seed='STUDY'+type
      const p=lab.generate(seed,5,type)
      await open('lab.5.'+type+'.'+seed,'lab')
      await control('models')
      await tap('[data-model="0"]')
      await control('pin')
      await tap('[data-model="1"]')
      await wait('.lab-ref-point')
      await control('why')
      await wait('#modal[open]')
      await action('close')
      await control('back')
      await control('sample')
      await control('sort')
      await tap('[data-record]')
      await control('reset')
      let s=lab.initial(p)
      while(s.obs.length<p.budget){
        const w=lab.posterior(p,s.obs)
        if(Math.max(...w)>=.95)break
        const x=lab.recommend(p,w)
        if(layouts[type]){
          for(const [i,v] of decode(type,x).entries()){
            if(v===decode(type,s.x)[i])continue
            await page.locator('#lab-in'+i).evaluate((el,value)=>{
              el.value=String(value)
              el.dispatchEvent(new Event('input'))
              el.dispatchEvent(new Event('change'))
            },v)
          }
        }else{
          const changed=x^s.x
          for(let i=0;i<9;i++)if(changed>>i&1)await tap('[data-bit="'+i+'"]')
        }
        s=lab.sample(p,{...s,x})
        await control('sample')
        assert.equal(await page.locator('button.lab-record').count(),s.obs.length)
      }
      const w=lab.posterior(p,s.obs),chosen=w.indexOf(Math.max(...w))
      assert(lab.check(p,{...s,chosen}).ok)
      await control('models')
      await tap('[data-model="'+chosen+'"]')
      await complete()
      console.log(target,type,'OK',s.obs.length)
    }
    assert.deepEqual(errors,[])
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1}).finally(stop)
