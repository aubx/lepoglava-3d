import { ImageLoader } from 'three';
import { autumn } from '../../tour/tools/voznja/autumn.js';
import { breeze, growTree, leafMaterial, leafSources, makeLeafAtlas } from '../../tour/tools/voznja/foliage.js';
import { Batch, surface } from '../../tour/tools/voznja/mesh.js';
import { resource } from '../../tour/tools/voznja/materials.js';
import { corridorGround, corridorSeamZ } from './corridor.js';
import { elevation, roadHalfWidth, roadStation } from './route-data.js';

// Tour's species, UVs, seasonal shader and batches use the local terrain.
export function treeGround(_entry, x, z) {
  return z < corridorSeamZ ? corridorGround(x,z).height : elevation(x,z);
}

export function overlapsRoad(x,z,radius=0) {
  const nearest = roadStation(x,z);
  return Math.hypot(x-nearest.x,z-nearest.z) <= roadHalfWidth+radius;
}

export function canPlaceTree(_scene, x, z, radius) {
  return !overlapsRoad(x,z,radius);
}

export async function preparePlants(compact) {
  const loader = new ImageLoader();
  const maps = {};
  for (const name of leafSources) {
    const image = await loader.loadAsync(resource(`${name}.png`));
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = compact ? 256 : 512;
    canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);
    maps[name] = { image:canvas, dispose() { canvas.width=canvas.height=0; } };
  }
  makeLeafAtlas(maps,compact);
}

export function plantBatch(scene, compact, light, barkMap) {
  const solid = surface(null);
  solid.userData.compact = compact;
  const bark = surface(barkMap ?? null,{ roughness:.97 });
  const batch = new Batch(scene,{ solid, bark, leaves:leafMaterial() },85);
  batch.lightFoliage = light;
  return batch;
}

export function placeTree(batch, x, z, height, width, species, detail) {
  growTree(batch,[800+4*x,500+4*z,height,width,species],Math.round(x*37+z*109),detail);
}

export function animatePlants(time) {
  breeze.value=time;
  return false;
}

animatePlants.weather = ({ winter, autumn: fall, depth, wind, windAngle, snowyWoods }) => {
  autumn.value = fall && !winter ? 1 : 0;
  breeze.bare.value = winter || snowyWoods ? 1 : 0;
  breeze.snow.value = depth;
  const strength = Math.min(2.4,Math.max(.19,.24+wind*.122));
  breeze.direction.value.set(-Math.sin(windAngle)*strength,Math.cos(windAngle)*strength);
};
