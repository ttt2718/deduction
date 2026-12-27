import {mkdir,rm,readFile,writeFile,cp,readdir,stat} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {engines,keys,code} from '../catalog.js'
import assert from 'node:assert/strict'
const output='dist/'
await rm(output,{recursive:true,force:true})
await mkdir(output)
const hash=buf=>createHash('sha256').update(buf).digest('hex')
for(const file of ['index.html','manifest.webmanifest','.nojekyll','assets','modes','style.css','app.js','catalog.js','core.js','queue.js','worker.js','ui.js','storage.js','library.js']){
  await cp(file,output+file,{recursive:true})
}
const bank=[]
for(const key of keys){
  const e=engines[key]
  for(let i=0;i<3;i++)for(let level=5;level<=7;level++){
    const spec={key,level,variant:'',seed:'ATLAS'+i+level+key.toUpperCase()}
    const p=e.generate(spec.seed,level)
    assert.ok(p.name&&p.rules&&e.validate(p,e.initial(p)),code(spec))
    bank.push({spec,p})
  }
}
await writeFile(output+'bank.json',JSON.stringify(bank))
const files={}
let bytes=0
for(const path of (await readdir(output,{recursive:true})).sort()){
  const info=await stat(output+path)
  if(!info.isFile()||path==='.nojekyll')continue
  const b=await readFile(output+path)
  bytes+=b.length
  files[path]=hash(b)
}
const sw=await readFile('scripts/service.js','utf8')
const revision=hash(JSON.stringify(files)+sw).slice(0,20)
await writeFile(output+'sw.js',`const revision=${JSON.stringify(revision)},files=${JSON.stringify(files)}\n`+sw)
console.log({revision,bytes,assets:Object.keys(files).length,bank:bank.length})
