import {engines} from './catalog.js'
self.onmessage=({data:{id,key,level,seed,variant}})=>{
  try{
    const p=engines[key].generate(seed,level,variant||'')
    postMessage({id,p})
  }catch(e){postMessage({id,error:String(e)})}
}
