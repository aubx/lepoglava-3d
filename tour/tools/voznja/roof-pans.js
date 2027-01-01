import * as T from 'three';
import {noise,texelHash,untilBuilt} from './texture-noise.js';
import {bakedPixels} from './baked-finishes.js';

const rand=texelHash(127.1,311.7);

// A square, repeating texture from a sample for each texel.
export function dataTexture(size,sample,color=true,baked){
  const stored=baked&&bakedPixels(baked,size);
  if(stored)return textureOf(size,stored,color);
  const data=new Uint8Array(size*size*4);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const [r,g=r,b=r]=sample(x/size,y/size,x,y),at=(y*size+x)*4;
    data[at]=r;data[at+1]=g;data[at+2]=b;data[at+3]=255;
  }
  return textureOf(size,data,color);
}

function textureOf(size,data,color){
  const map=new T.DataTexture(data,size,size);
  map.colorSpace=color?T.SRGBColorSpace:T.NoColorSpace;
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.magFilter=T.LinearFilter;
  map.minFilter=T.LinearMipmapLinearFilter;
  map.anisotropy=4;
  map.generateMipmaps=true;
  map.needsUpdate=true;
  // Nothing rewrites the texels, so their array can go once it is uploaded.
  map.userData.once=true;
  return map;
}

// The same clay pans cover the older roofs of five streets, each in its own
// colours. Lay the sheet once: a tone for every texel, and one relief for all.
const side=512;
let tones=null,relief=null;
untilBuilt(()=>{tones?.buffer.transfer?.(0);tones=null;});
function bakedRelief(){
  const data=bakedPixels('roof-relief',side);
  if(data)relief=textureOf(side,data,false);
}
function lay(){
  tones=new Float64Array(side*side);
  if(!relief)bakedRelief();
  const paint=!relief;
  function texel(u,v,x,y){
    const j=Math.floor(v*10);
    const a=u*8+(j%2)*.5;
    const i=Math.floor(a)%8;
    const cross=a-Math.floor(a);
    const along=v*10-j;
    const wave=Math.sin(Math.PI*cross);
    const lip=.044+.058*(1-wave);
    const joint=1-T.MathUtils.smoothstep(Math.min(cross,1-cross),.010,.035);
    const lap=1-T.MathUtils.smoothstep(along,lip,lip+.065);
    const glaze=Math.max(0,1-Math.abs(along-.12)/.067);
    const tone=32*rand(i,j)+13*noise(u*18+5,v*14+8)+(rand(x,y)-.5)*16;
    tones[y*side+x]=tone-34*lap-29*joint+6*glaze;
    if(paint)return [100+50*glaze+30*wave-28*joint-39*lap];
  }
  if(paint)relief=dataTexture(side,texel,false);
  else for(let y=0;y<side;y++)for(let x=0;x<side;x++)texel(x/side,y/side,x,y);
}
export function roofTone(x,y){
  if(!tones)lay();
  return tones[y*side+x];
}
export function roofRelief(){
  if(!relief)bakedRelief();
  if(!relief)lay();
  return relief;
}
