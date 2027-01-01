import { Batch, surface } from '../../tour/tools/voznja/mesh.js';
import { buildBarrier, retroreflector } from '../../tour/tools/voznja/roadblocks.js';
import { roadEnds } from './route-data.js';

// Group the solid-colour parts of each Tour barrier into a single draw.
// Keep the reflective stripes and amber lamps as their own finishes.
class RoadEndBatch extends Batch {
  bucket(kind,point) {
    return super.bucket(kind === 'reflectiveRail' || kind === 'amberLens' ? kind : 'solid',point);
  }
}

export function addRoadEnds(scene,contact,compact) {
  const solid = surface(null,{roughness:.72});
  solid.userData.compact = compact;
  const batch = new RoadEndBatch(scene,{
    solid, reflectiveRail:retroreflector(),
    amberLens:surface(null,{roughness:.38,emissive:0xff9a0b,emissiveIntensity:.66}),
  });
  const grade = (x,z) => contact.ground(x,z).height;
  for (const {point:[x,z],dx,dz,span} of roadEnds) {
    buildBarrier(batch,grade,[x,z,dx,dz,span]);
    const u=dz*span/2, v=-dx*span/2;
    contact.line(x-u,z-v,x+u,z+v);
  }
  batch.flush();
}
