export const site = (u, v) => [(u - 800) / 4, (v - 500) / 4];
export const TAU = 2 * Math.PI;
export const clamp = (v, min = 0, max = 1) => Math.min(max, Math.max(min, v));
export const mix = (a,b,t) => a + (b-a)*t;
export const smooth = (a,b,v) => {const t = clamp((v-a)/(b-a)); return t*t*(3-2*t);};
export function randomSequence(seed) {
  return () => {
    seed = Math.imul(1664525, seed) + 1013904223 >>> 0;
    return seed / 4294967296;
  };
}

export {driveRoads,elevation} from '../src/route-data.js';
