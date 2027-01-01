import {loadBake} from './baked-data.js';
import {untilBuilt} from './texture-noise.js';

// Each finish has a single grey channel. The order and dimensions also
// drive the offline painter. Only expand a texture when the scene uses it.
export const finishes={'facade-stone-256':256,'kunagora-court-mask':512,'roof-relief':512};
export const finishFile='painted-finishes.bin';
let archive,loading;
untilBuilt(()=>{
  loading?.abort();
  // All three channel views share the same decompressed buffer.
  archive?.values().next().value.buffer.transfer?.(0);
  archive=undefined;
});

export function prepareTextures(){
  loading??=loadBake(finishFile,bytes=>{archive=readFinishes(bytes);});
}

export function readFinishes(bytes){
  const maps=new Map();
  let at=0;
  for(const [name,size] of Object.entries(finishes)){
    maps.set(name,bytes.subarray(at,at+size*size));
    at+=size*size;
  }
  if(bytes.length!==at)throw Error('Invalid painted finishes');
  return maps;
}

export function bakedPixels(name,size,maps=archive){
  const pixels=maps?.get(name);
  if(!pixels||pixels.length!==size*size)return;
  if(maps===archive)performance.mark('tour-'+name);
  const rgba=new Uint8Array(pixels.length*4);
  for(let i=0,at=0;i<pixels.length;i++,at+=4){
    rgba[at]=rgba[at+1]=rgba[at+2]=pixels[i];
    rgba[at+3]=255;
  }
  return rgba;
}
