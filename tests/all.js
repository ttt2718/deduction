import {spawnSync} from 'node:child_process'
const n=process.argv.includes('--quick')?100:10000
for(const [name,...args] of [['persistence'],['matrix',n],['lab',n,n/10],['cases','both',n]]){
  const result=spawnSync(process.execPath,['tests/'+name+'.js',...args],{stdio:'inherit'})
  if(result.status!==0)process.exit(1)
}
