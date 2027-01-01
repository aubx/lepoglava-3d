// The first drawing of a mesh makes the graphics process prepare its
// material for the screen, and a page waits for that at the end of the frame.
// A whole town first drawn in one frame held an iPhone's page for so long on
// a fresh graphics process that the browser ended it right after that frame.
// Draw what stands in view a few meshes at a time instead, waiting for the
// graphics process after each part and letting the page paint in between.
// The parts grow while they are taken quickly and shrink when one is slow.
export async function warmUp({scene,draw,settle,pause,lost=()=>false,mark,done=new Set(),now=()=>performance.now()}){
  const waiting=[];
  scene.traverseVisible(object=>{
    if((object.isMesh||object.isLine||object.isPoints||object.isSprite)&&!done.has(object))waiting.push(object);
  });
  for(const object of waiting)object.visible=false;
  let at=0,size=8;
  try{
    while(at<waiting.length&&!lost()){
      const part=waiting.slice(at,at+size),culled=part.map(object=>object.frustumCulled),began=now();
      for(const object of part){
        object.frustumCulled=false;
        object.visible=true;
      }
      mark?.(at);
      try{
        draw();
        settle();
      }finally{
        part.forEach((object,index)=>{
          object.visible=false;
          object.frustumCulled=culled[index];
          done.add(object);
        });
      }
      at+=part.length;
      const took=now()-began;
      size=took<60?Math.min(size*2,2048):took>160?Math.max(4,size>>1):size;
      await pause();
    }
  }finally{
    for(const object of waiting)object.visible=true;
  }
  return done;
}
