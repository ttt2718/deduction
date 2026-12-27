const {chromium,webkit}=require('playwright'), fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict')
const type={html:'text/html; charset=utf-8',js:'application/javascript',css:'text/css',json:'application/json',webmanifest:'application/manifest+json',svg:'image/svg+xml',webp:'image/webp',png:'image/png'}
let base,server
function serve(root){
 return new Promise(resolve=>{
  server=http.createServer((req,res)=>{
    const s=req.url.split('?')[0].replace(/^\/deduction\//,'')||'index.html'
    if(!s.match(/^[\w.\/-]+$/)||s.includes('..')||s.startsWith('/'))return res.writeHead(404).end()
    fs.readFile(path.join(root,s),(err,b)=>{
      if(err)return res.writeHead(404).end()
      res.setHeader('Content-Type',type[s.split('.').pop()]||'text/plain')
      res.setHeader('Cache-Control','no-cache')
      res.end(b)
    })
  }).listen(0,'127.0.0.1',()=>{base='http://127.0.0.1:'+server.address().port+'/deduction/';resolve()})
 })
}
const output=process.env.SHOTS||'/tmp'
async function launch(target=process.env.BROWSER||'chromium'){
 const b=target==='webkit'?await webkit.launch({executablePath:process.env.WEBKIT_PATH}):await chromium.launch({executablePath:process.env.CHROME_PATH,args:['--no-sandbox']})
 return b
}
async function screenshots(page){
 const snap=async file=>page.screenshot({path:output+'/'+file+'.png',animations:'disabled'})
 const click=async act=>page.locator('[data-act="'+act+'"]').first().click()
 for(const [width,height] of [[1360,900],[390,844],[320,640],[844,390]]){
   await page.setViewportSize({width,height});await page.goto(base);await page.waitForSelector('.games')
   await page.waitForTimeout(320);await snap('home'+width)
   if(width===390){
     await click('theme');await snap('dark');await click('theme')
     await click('pick:lab');await snap('picker');await click('close')
   }
 }
 for(const key of ['grid','truth','lab','order','case','circuit']){
   await page.setViewportSize({width:390,height:844})
   await page.goto(base+'#p='+key+'.5.'+(key==='lab'?'ising':'_')+'.CHECK8')
   await page.waitForSelector('#arena')
   await page.waitForTimeout(220)
   await snap(key)
   await page.setViewportSize({width:1360,height:900});await snap(key+'big')
   await click('home')
 }
}
if(require.main===module)(async()=>{
 await serve(process.env.ROOT||'.')
 const b=await launch()
 try{
 const p=await b.newPage({locale:'zh-CN',reducedMotion:'reduce'})
 p.setDefaultTimeout(5000)
 p.on('pageerror',err=>console.log('pageerror',err))
 p.on('console',m=>{if(m.type()==='error')console.log(m.text())})
 await screenshots(p)
 }finally{await b.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1;server?.close()})
module.exports={serve,launch,url:()=>base,stop:()=>{server?.close();server?.closeAllConnections();server=null}}
