// An iPhone cannot hold the whole municipality: Safari ends the page while
// the town is being built. It builds the area it starts in as every device
// does. The other areas keep their roads and land whole, so a drive or a
// jump from the map carries on through them at once, and their houses,
// walls and trees in outline: the larger faces, without the fittings, and
// crowns of a few broad clusters. A link that opens on a viewpoint starts in
// that viewpoint's area. Every other device builds everything in full.
// Local metres, as [west, east, north, south]. The borders run through open
// country beyond the last streets of the town. The town's centre is the
// first of them: the valley around it holds as many houses again, so a drive
// that starts on the square builds the streets out to Kolarija, Gorička and
// the eastern estates in outline too. A drive that starts out there builds
// the whole valley.
const edge=1e7;
const areas=[
  [-300,650,-450,850,250],  // the centre of the town
  [-900,1450,-900,2350],    // the rest of its valley
  [-edge,edge,-edge,-900],  // Kostel and the castle
  [-edge,edge,2350,edge],   // the southern roads
  [-edge,-900,-900,2350],   // Sopot
  [1450,edge,-900,2350]     // Plemenšćina and Bušin
];
// How far past its border an area is built in full, so that its own streets
// look out on houses and trees. The centre is ringed by its own valley and
// names a shorter distance as its fifth number.
const reach=400;
let home=null,town=null,start=null;
// Where the drive starts, when only its area is built in full.
export const startPlace=()=>start;
const away=(x,z)=>Math.hypot(Math.max(0,home[0]-x,x-home[1]),Math.max(0,home[2]-z,z-home[3]));

// Build in full only around this place from now on, or everywhere again
// when no place is given.
export function settleArea(x,z){
  start=x===undefined?null:{x,z};
  home=x===undefined?null:areas.find(([west,east,north,south])=>x>=west&&x<=east&&z>=north&&z<=south)??areas[0];
}
// The scene laid out in the town's coordinates. A vehicle or a model is
// batched about its own origin in a scene or group of its own.
export function setTown(scene){town=scene;}
export const isTown=scene=>!!scene&&scene===town;
// Whether this device builds one area in full and the rest in outline.
export const regional=()=>!!home;
// Whether the buildings and planting at this place are built.
export const built=(x,z)=>!home||away(x,z)<=(home[4]??reach);
// What wheels run on, with the paint and water beside it, is whole in every
// area: the finishes that wheel contact reads. So are trunks, which are few.
export const everywhere=/^(?:Kunagora|pavers|grass|square|stones|carriageway|asphalt|marking|steps|roadPaint|water|cultivation|bark)(?: |$)/;
// The smallest face an outline keeps, in square metres. A window pane, a
// door, a chimney side and a roof plane pass. Frames, sills, pickets,
// gutters and wires do not.
export const outline=.25;
// Tufts of sedge are drawn for ninety metres and are no part of an outline.
// Written as an escape: one wide letter in a pattern makes a phone keep the whole program at two bytes a letter.
export const fine=/^\u0160truka grasses(?: |$)/;
