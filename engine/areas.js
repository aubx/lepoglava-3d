// Lepoglava fits in one area. On Apple touch devices retain regional
// batching, welds and short-lived scratch buffers around the launch point.
import {terrainBounds} from '../src/route-data.js';
const {west,east,north,south}=terrainBounds;
const area=[west,east,north,south];
const reach=250;
let home=null,town=null,start=null;
// Where the drive starts, when only its area is built in full.
export const startPlace=()=>start;
const away=(x,z)=>Math.hypot(Math.max(0,home[0]-x,x-home[1]),Math.max(0,home[2]-z,z-home[3]));

// Build in full only around this place from now on, or everywhere again
// when no place is given.
export function settleArea(x,z){
  start=x===undefined?null:{x,z};
  home=x===undefined?null:area;
}
// The scene laid out in the town's coordinates. A vehicle or a model is
// batched about its own origin in a scene or group of its own.
export function setTown(scene){town=scene;}
export const isTown=scene=>!!scene&&scene===town;
// Whether this device builds one area in full and the rest in outline.
export const regional=()=>!!home;
// Whether the buildings and planting at this place are built.
export const built=(x,z)=>!home||away(x,z)<=reach;
// What wheels run on, with the paint and water beside it, is whole in every
// area: the finishes that wheel contact reads. So are trunks, which are few.
export const everywhere=/^(?:terrainGrid|pavers|grass|square|stones|carriageway|asphalt|marking|steps|roadPaint|water|cultivation|bark)(?: |$)/;
// The smallest face an outline keeps, in square metres. A window pane, a
// door, a chimney side and a roof plane pass. Frames, sills, pickets,
// gutters and wires do not.
export const outline=.25;
// Tufts of sedge are drawn for ninety metres and are no part of an outline.
// Written as an escape: one wide letter in a pattern makes a phone keep the whole program at two bytes a letter.
export const fine=/^\u0160truka grasses(?: |$)/;
