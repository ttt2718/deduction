// Playwright automation against a real HTTP subpath, no intercepted requests or mocked storage.
const {serve,launch,url,stop}=require('./browser.cjs'),assert=require('node:assert/strict'),fs=require('node:fs')
async function run(b){
 const type=b.browserType().name()
 const ctx=await b.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,locale:'zh-CN',acceptDownloads:true,reducedMotion:'reduce'})
 let page
 const errors=[]
 const init=async()=>{
   page=await ctx.newPage();page.setDefaultTimeout(15000)
   page.on('pageerror',e=>{errors.push(String(e));console.log('browser error',e.message)})
   page.on('console',m=>{if(m.type()==='error')console.log('console',m.text())})
 }
 const pick=s=>page.locator(s).first(), act=a=>'[data-act="'+a+'"]'
 const click=s=>pick(s).tap(), doAct=a=>click(act(a))
 const wait=s=>pick(s).waitFor({state:'visible'})
 const text=s=>pick(s).innerText()
 const fit=async()=>assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true,await page.title())
 const enter=async id=>{
   await doAct('code');await pick('#seedInput').fill(id)
   await doAct('decode');await wait('#arena button');await fit()
 }
 await init()
 await page.goto(url());await wait('.games');await fit()
 console.log(type,b.version(),'started')
 await page.waitForFunction(()=>document.querySelector('.status')?.textContent.includes('已就绪'))
 console.log('integrity',await text('.status'))
 await doAct('settings');await click('dialog '+act('mute'));await doAct('auto');await doAct('auto');await doAct('adaptive')
 await doAct('audit');await doAct('update');await doAct('close')
 await doAct('theme');await doAct('theme')
 await doAct('code');await pick('#seedInput').fill('grid.0._.???');await doAct('decode');assert.match(await text('#seedError'),/无效/);await doAct('close')
 await doAct('daily');await wait('#arena button');await doAct('rules');await doAct('close')
 await doAct('star');await doAct('notes');await pick('#scratch').fill('<test>\n断点笔记⚡');await doAct('close')
 await doAct('menu');await doAct('share');const daily=await pick('#shareInput').inputValue();await doAct('close')
 await doAct('home');await doAct('daily');await wait('#arena button');await doAct('notes')
 assert.equal(await pick('#scratch').inputValue(),'<test>\n断点笔记⚡');await doAct('close');await doAct('home')
 await doAct('pick:truth');await doAct('level:4');await doAct('variant:joint');await doAct('noHints');await doAct('start')
 await wait('#arena button');assert(await pick(act('hint')).isDisabled())
 await doAct('assume');await click('[data-yes="0"]');await doAct('discard')
 assert.equal(await pick('[data-yes="0"]').getAttribute('aria-pressed'),'false')
 await doAct('assume');await click('[data-no="0"]');await doAct('adopt')
 await doAct('undo');await doAct('redo')
 assert.equal(await pick('[data-no="0"]').getAttribute('aria-pressed'),'true')
 await doAct('home');await doAct('settings')
 const download=page.waitForEvent('download')
 await doAct('export')
 const file=await download;const raw=fs.readFileSync(await file.path(),'utf8')
 assert.equal(Object.keys(JSON.parse(raw).sessions).length,2)
 await pick('#import').setInputFiles({name:'invalid.json',mimeType:'application/json',buffer:Buffer.from('{"version":20}')})
 await wait('#sheetTitle');await page.waitForFunction(()=>document.querySelector('#sheetTitle').textContent==='导入失败')
 await doAct('close');await doAct('library');await doAct('tab:收藏');await doAct('unstar:'+daily)
 await doAct('settings')
 await pick('#import').setInputFiles({name:'save.json',mimeType:'application/json',buffer:Buffer.from(raw)})
 await doAct('restore');await wait('.games')
 await doAct('library');await doAct('tab:收藏');assert.equal(await page.locator('.listitem').count(),1)
 await doAct('tab:在玩');await click('[data-act^="resume:truth."]');await wait('[data-no="0"]')
 assert.equal(await pick('[data-no="0"]').getAttribute('aria-pressed'),'true')
 await doAct('home');console.log('archive, toggles, daily, branch, undo and transfer OK')
 await page.close()
 stop()
 if(type==="chromium")await ctx.setOffline(true)
 await init();await page.goto(url());await wait('.games');await fit()
 await page.waitForFunction(()=>document.querySelector('.status')?.textContent.includes('已就绪'))
 await doAct('daily');await wait('#arena button');await doAct('notes');assert.equal(await pick('#scratch').inputValue(),'<test>\n断点笔记⚡')
 await doAct('close');await doAct('home')
 console.log('offline cold navigation and IndexedDB resume OK')
 for(const key of ['grid','truth','lab','order','case','circuit']){
   const v=key==='lab'?'linear':key==='truth'?'joint':'',id=key+'.3.'+(v||'_')+'.FULLFLOW'
   const model=(await import('../modes/'+key+'.js')), p=model.generate('FULLFLOW',3,v)
   await enter(id)
   assert.equal(await text('.gametitle h1'),p.name)
   await doAct('hint')
   for(let n=2;n<=5;n++){
     assert(!/undefined|NaN/.test(await text('.proof')))
     await doAct('deeper:'+n)
   }
   await doAct('proof');assert(!/undefined|NaN/.test(await text('.proof')));await doAct('close')
   await doAct('submit');await doAct('close')
   if(key==='grid'){
     await click('[data-tool="why"]');await click('[data-cell]');await wait('.proof');await doAct('close');await click('[data-tool="yes"]')
     for(let j=1;j<p.cols.length;j++){
       await pick('[data-group="0"]').selectOption(String(j))
       for(let i=j*p.n;i<(j+1)*p.n;i++)await click('[data-cell="'+p.world[i]+'.'+i+'"]')
     }
   }else if(key==='truth'){
     for(let i=0;i<p.names.length;i++)await click('[data-'+(p.world&(16<<i)?'yes':'no')+'="'+i+'"]')
     await click('[data-pick="'+((p.world&15)-1)+'"]')
   }else if(key==='lab'){
     let s=model.initial(p)
     while(s.obs.length<p.budget){
       const w=model.posterior(p,s.obs)
       if(Math.max(...w)===1)break
       const x=model.recommend(p,w)
       const vals=[x%9-4,Math.floor(x/9)-2]
       for(let i=0;i<2;i++){
         await page.locator('#lab-in'+i).evaluate((el,v)=>{el.value=v;el.dispatchEvent(new Event('input'));el.dispatchEvent(new Event('change'))},vals[i])
       }
       s=model.sample(p,{...s,x})
       await click('[data-lab="sample"]')
     }
     await click('[data-model="'+p.secret+'"]')
   }else if(key==='order'){
     for(let i=0;i<p.n;i++){await click('[data-pick="'+i+'"]');await click('[data-slot="'+p.answer[i]+'"]')}
   }else if(key==='case'){
     await click('[data-tab="1"]')
     for(const i of p.core)await click('[data-select="'+i+'"]')
     await click('[data-tab="2"]')
     for(const [i,f] of ['person','time','tool','trace'].entries())await click('[data-answer="'+i+','+p.answer[f]+'"]')
   }else{
     for(const k of model.solution(p))await click('[data-flip="'+k+'"]')
   }
   await doAct('submit')
   assert.equal(await text('#sheetTitle'),'推理完成',key+' '+await text('.sheetBody'))
   await doAct('review:0');await wait('.proof')
   await doAct('replay:0');await wait('#movie');await click('#prev');await click('#next');await doAct('review:0');await wait('.proof')
   assert(!/undefined|NaN/.test(await text('.proof')))
   await doAct('close')
   console.log(key,'offline generate → 5 hints → submit → review OK')
 }
 await doAct('stats');await fit();await wait('.radar')
 await doAct('tab:历史');assert.equal(await page.locator('.listitem').count(),6)
 await doAct('home');await doAct('mix');await doAct('start');await wait('#arena button')
 await doAct('menu');await doAct('again');await doAct('restart');await wait('#arena button')
 await doAct('menu');await doAct('another');await wait('#arena button')
 await doAct('home');await doAct('library');await doAct('tab:在玩');await click('[data-act^="delete:"]');await click('[data-act^="confirmDelete:"]')
 assert.deepEqual(errors,[])
 console.log('stats, mixed play, restart, delete OK')
 await ctx.close()
}
;(async()=>{
 await serve('dist')
 const b=await launch()
 try{await run(b)}finally{await b.close();stop()}
})().catch(e=>{console.error(e);process.exitCode=1;stop()})
