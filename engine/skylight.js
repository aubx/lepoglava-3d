import * as T from 'three';
import {resource} from './materials.js';

const headerSize=8;
const magic=0x314c4750; // PGL1, little endian

// The offline PMREM stores linear radiance in the WebGL 2 RGB9_E5 texture
// format. Sampling the cube needs no float render-target extension.
export async function portableSky(){
  const response=await fetch(resource('sky-light.bin'));
  if(!response.ok)throw new Error('Unable to load the baked sky');
  const buffer=await response.arrayBuffer();
  const view=new DataView(buffer);
  if(view.byteLength<headerSize||view.getUint32(0,true)!==magic){
    throw new Error('Invalid baked sky header');
  }

  const size=view.getUint16(4,true),levels=view.getUint16(6,true);
  if(size<16||(size&(size-1))!==0||levels!==Math.log2(size)-1){
    throw new Error('Invalid baked sky dimensions');
  }

  const sizes=Array.from({length:levels},(_,level)=>size>>level);
  const bytes=sizes.reduce((total,width)=>total+6*4*width*width,headerSize);
  if(view.byteLength!==bytes)throw new Error('Incomplete baked sky');

  let offset=headerSize;
  const [images,...mipmaps]=sizes.map(width=>{
    const faces=Array.from({length:6},()=>{
      const data=new Uint32Array(width*width);
      for(let i=0;i<data.length;i++,offset+=4)data[i]=view.getUint32(offset,true);
      return new T.DataTexture(data,width,width,T.RGBFormat,T.UnsignedInt5999Type);
    });
    return {image:faces};
  });

  // Three r188 stores the base faces separately and reads envMapMaxLod from
  // mipmaps.length - 1. The final 4×4 mip leaves the 8×8 irradiance face at
  // the last level the lighting shader actually samples.
  const texture=new T.CubeTexture(images.image);
  texture.format=T.RGBFormat;
  texture.type=T.UnsignedInt5999Type;
  texture.colorSpace=T.LinearSRGBColorSpace;
  texture.generateMipmaps=false;
  texture.mipmaps=mipmaps;
  texture.isPMREMTexture=true;
  texture.needsUpdate=true;
  return texture;
}
