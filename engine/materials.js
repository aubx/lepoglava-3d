import * as T from 'three';
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js';
export const resource = file => new URL(__DRIVE_RESOURCES__[file],import.meta.url).href;

// Keep phone decodes bounded, but refill each slot independently. Preserve
// the catalogue order even if the last car arrives before the first one.
export async function loadAssets(files,limit,load){
  const values=[];
  let next=0;
  async function slot(){
    while(next<files.length){
      const index=next++;
      try{values[index]=await load(files[index]);}
      catch(error){next=files.length;throw error;}
    }
  }
  await Promise.all(Array.from({length:Math.min(limit,files.length)},slot));
  return values;
}

export async function loadSky() {
  const sky=await new HDRLoader().loadAsync(resource('sky_mobile.hdr'));
  sky.mapping=T.EquirectangularReflectionMapping;
  return sky;
}
