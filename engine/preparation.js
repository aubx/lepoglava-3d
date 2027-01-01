import {packingModule} from './packing.js';

// The worker is bundled with its caller, including on an old tab after a
// deployment. If workers are disabled, keep using the synchronous encoders.
export function preparation(name='Tour scenery'){
  if(typeof Worker==='undefined'||typeof __PREPARE_WORKER__==='undefined')return;
  const jobs=new Map();
  let worker,url,timer,next=0,firstSheet=true;
  function close(){
    clearTimeout(timer);
    worker?.terminate();
    worker=null;
    if(url)URL.revokeObjectURL(url);
    url=null;
    for(const done of jobs.values())done();
    jobs.clear();
  }
  try{
    url=URL.createObjectURL(new Blob([__PREPARE_WORKER__],{type:'text/javascript'}));
    worker=new Worker(url,{name});
    worker.onerror=worker.onmessageerror=close;
    worker.onmessage=({data:{id,result}})=>{
      jobs.get(id)?.(result);
      jobs.delete(id);
      clearTimeout(timer);
      if(jobs.size)timer=setTimeout(close,10000);
    };
  }catch{close();return;}
  return {close,run(data,transfer=[]){
    if(!worker)return;
    const id=next++;
    return new Promise(resolve=>{
      if(!jobs.size)timer=setTimeout(close,10000);
      jobs.set(id,resolve);
      // Send compiled code once, without bundling or compiling it again.
      // A browser that cannot clone the module can still use JavaScript.
      if(firstSheet&&data.pixels){
        firstSheet=false;
        const module=packingModule();
        if(module){
          try{worker.postMessage({id,...data,module},transfer);return;}
          catch{}
        }
      }
      try{worker.postMessage({id,...data},transfer);}
      catch{close();}
    });
  }};
}
