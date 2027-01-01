// A deployment can change the survey while an old page is opening. Only
// use the exact bytes that were built with this program. Neither optional
// download is on the critical path and the local painters remain available.
export function loadBake(name,accept,priority='auto'){
  if(typeof __DRIVE_BAKES__==='undefined'||typeof DecompressionStream==='undefined'||
    typeof fetch==='undefined'||navigator.connection?.saveData)return;
  const asset=__DRIVE_BAKES__[name];
  if(!asset)return;
  const controller=new AbortController(),{signal}=controller;
  (async()=>{
    const response=await fetch(new URL(asset.path,import.meta.url),{priority,signal,integrity:asset.integrity});
    if(!response.ok||!response.body||signal.aborted)return;
    const data=await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    if(!signal.aborted)accept(new Uint8Array(data));
  })().catch(()=>{});
  return controller;
}
