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
