// A measurement a driver starts by adding `zaliha` to the address. Once the
// drive runs, the page takes more memory in equal steps and writes the total
// into the launch trail after each one. A phone ends the page when its limit
// is reached, and the screen shown afterwards then tells how much room the
// drive had left. `zaliha=js` takes ordinary page memory, anything else takes
// graphics memory.
export function measureReserve(gl,note,{kind='gl',step=16,limit=3072,pause=250,wait=8000,show=()=>{}}={}){
  const bytes=step*1048576,held=[];
  // Noise, so that nothing can store the pages in less than their size.
  const noise=new Uint8Array(bytes);
  for(let at=0,seed=0x9e3779b9;at<bytes;at++){
    seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;
    noise[at]=seed;
  }
  let total=0,timer=0,lost=false;
  const stop=()=>{
    clearTimeout(timer);
    for(const item of held)if(item instanceof WebGLBuffer)gl.deleteBuffer(item);
    held.length=0;
  };
  const next=()=>{
    if(lost||gl.isContextLost()){lost=true;note('Zx'+total);show(total,'lost');return;}
    if(total>=limit){note('Zmax'+total);show(total,'limit');stop();return;}
    if(kind==='js')held.push(noise.slice());
    else{
      const buffer=gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
      gl.bufferData(gl.ARRAY_BUFFER,noise,gl.STATIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER,null);
      gl.finish();
      held.push(buffer);
    }
    total+=step;
    note('Z'+total);
    show(total,'');
    timer=setTimeout(next,pause);
  };
  timer=setTimeout(next,wait);
  return stop;
}
