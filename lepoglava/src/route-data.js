import { hallWalls } from './hall-plan.js';
export { cameraEdges } from './obstacles.js';
import { curved, curvedHeights, surveyIndex } from '../../tour/tools/voznja/road-curve.js';

// Local metres along Ulica hrvatskih pavlina. Station 0 is OSM's Dom kulture
// footway (13725011558). Stations rise to the southeast and x points towards
// the culture centre across the first stretch of road.
// Alignment: OpenStreetMap ways 88201522 v30 and 1456267696 v2 (ODbL).
// The detailed Dom kulture model uses a straight carriageway. Align the last
// 24 m to its surveyed frontage and blend back to OSM through the car park.
// Heights: bilinear samples of DGU tile RH_ELEV_106, approximately 20 m cells,
// relative to the footway at 240.26 m. These describe terrain, not a road survey.
const survey = [
  // The mapped road continues round the bend behind the crossing. These
  // background vertices do not change the limits of the drive.
  [-271,-325.3,-15],[-253,-322.7,-15],[-241,-323.6,-14],
  [-198,-317.8,-14],[-183,-311,-14],[-151.4,-293.4,-11.43],
  [-140.81, -286.79, -10.68], // 3248461105, Trg 1. hrvatskog sveučilišta turn
  [-91.96, -252.94, -8.21], // 2188642770, opposite the church
  [-58.73, -227, -6.73],
  [-43.32, -213.49, -6.71],
  [-30.40, -200.95, -6.64],
  [-20.22, -188.42, -6.43],
  [-11.77, -170.48, -6.09],
  [-7.82, -153.17, -5.69],
  [-4.70, -130.23, -5.21],
  [-3.07, -115.94, -4.77],
  [.34, -94.61, -3.99],
  [1.69, -65, -2.91],
  [1.81, -53.51, -2.42],
  // The straight-to-curve transition in the first version swerved right
  // by 10 degrees at the end of the ramp. Ease it over the whole car park.
  [1.25, -43, -1.94],
  [.38, -32, -1.44],
  [0, -26.5, -1.1925],
  [0, -24, -1.08],
  [0, 0, 0],
  [0, 15.65, .70425],
  [2.53, 47.49, 2.10],
  [8.16, 61.06, 2.79],
];
// Use the very same tangent arcs as Tour for the mesh, lane lines, wheels,
// minimap and guide. Preserve the splice and the destination crossing.
const plan = survey.map(([x,z]) => [x,z]);
const crossingIndex = plan.findIndex(([x])=>x===-91.96);
const startIndex = plan.findIndex(([x,z]) => x===0 && z===0);
export const roadPolyline = curved(plan,[plan[crossingIndex],plan[startIndex-2],plan[startIndex-1],plan[startIndex],plan[startIndex+1]]);
const levels = curvedHeights(roadPolyline,survey.map(point=>point[2]));
const surveyed = roadPolyline.map(([x,z],i) => [x,z,levels[i]]);
const origin = surveyIndex(roadPolyline,startIndex);
const segments = [];
const distances = [0];
for (let i=1; i<surveyed.length; i++) {
  const [x, z, y] = surveyed[i-1];
  const [a, b, top] = surveyed[i];
  const length = Math.hypot(a-x, b-z);
  segments.push({ x, z, y, top, length, dx:(a-x)/length, dz:(b-z)/length });
  distances.push(distances.at(-1)+length);
}
export const roadStations = distances.map(distance => distance-distances[origin]);
export const churchStation = roadStations[surveyIndex(roadPolyline,crossingIndex)];
// Stop the guide before the paint. Leave the survey and fixed cameras at the crossing.
export const churchStop = churchStation+4.6;
export const southStation = 12;
export const southBend = [[0, 19], [0.64, 28], [1.71, 40], [2.53, 47.49], [4.85, 54],
    [8.16, 61.06], [12, 66.7], [16.5, 72], [24.7, 77.8], [34.1, 83.4], [53, 92]];

// Four metres of asphalt remain beyond each temporary rail. Stop the
// map lines at the same points as the meshes and the physical contacts.
export const belostenca = { x:-5.7, z:16.1, dx:-.997, dz:.077, width:4.4, length:67 };
function closedEnd([x,z],[a,b],span) {
  const length = Math.hypot(x-a,z-b);
  const dx = (x-a)/length, dz = (z-b)/length;
  return {point:[x-4*dx,z-4*dz],dx,dz,span};
}
const { x:bx, z:bz, dx:bdx, dz:bdz, length:run } = belostenca;
export const roadEnds = [
  closedEnd(roadPolyline[0],roadPolyline[1],6.34),
  closedEnd(southBend.at(-1),southBend.at(-2),6.34),
  closedEnd([bx+bdx*run,bz+bdz*run],[bx,bz],belostenca.width),
];

// Pavlina continues beyond the last height sample on the southern bend.
// Give each rendered cross-section its true length and sideways direction.
// The same basis sets the kerb, asphalt UVs and winter tracks.
export const bendSections = southBend.map(([x,z],i) => {
  const [a,b]=southBend[Math.max(i-1,0)];
  const [c,d]=southBend[Math.min(i+1,southBend.length-1)];
  const angle=i ? Math.atan2(c-a,d-b) : 0;
  return {x,z,dx:Math.sin(angle),dz:Math.cos(angle),station:z};
});
for (let i=1;i<bendSections.length;i++) {
  const prev=bendSections[i-1], curr=bendSections[i];
  curr.station=prev.station+Math.hypot(curr.x-prev.x,curr.z-prev.z);
}

// Street banners use the same pole coordinates as lighting and collision.
export const bannerLamps=[[-126.5,4.32],[-201,4.32],[-252.1,5.55],[-277,5.66],[-299,5.55]];
export const startZ = 0;
export const endZ = southStation;
export const startX = 1.72;
export const roadHalfWidth = 3.275;
export const streetLabel = 'Ulica hrvatskih pavlina';
const clamp = (value,min,max) => Math.min(max,Math.max(min,value));

function pointAt(station) {
  const sample = clamp(station,roadStations[0],roadStations.at(-1));
  let index=0, high=segments.length;
  while(high-index>1) {
    const mid=(index+high)>>>1;
    if(roadStations[mid]<=sample) index=mid;
    else high=mid;
  }
  const {x,z,y,top,length,dx,dz} = segments[index];
  const along = sample-roadStations[index];
  return { station:sample, x:x+dx*along, z:z+dz*along, y:y+(top-y)*along/length };
}

// Blend the tangent across vertices without moving the mapped centreline.
// A ribbon sampled on and either side of a bend shares its cross-sections.
export function centreAt(station) {
  const centre = pointAt(station);
  if(centre.station>=-24 && centre.station<=15.65) return {...centre,dx:0,dz:1};
  const before = pointAt(centre.station-2.2), after = pointAt(centre.station+2.2);
  // Ease the crossfall direction into the fixed gallery edge. Even a
  // fraction of a degree would otherwise overlap the first kerb block.
  const blend = clamp(Math.max(-24-centre.station,centre.station-15.65)/2.2,0,1);
  const dx = (after.x-before.x)*blend, dz = after.z-before.z;
  const span = Math.hypot(dx,dz);
  return { ...centre, dx:dx/span, dz:dz/span };
}

export function offsetAt(station,lateral=0) {
  const centre = centreAt(station);
  return { ...centre, x:centre.x+lateral*centre.dz, z:centre.z-lateral*centre.dx };
}

function projectedDistance(segment,x,z) {
  return clamp((x-segment.x)*segment.dx+(z-segment.z)*segment.dz,0,segment.length);
}

// Elevation runs several times per wheel update. Scan without creating
// temporary results, and allocate a pose only for callers that need it.
function nearestSegment(x,z) {
  let nearest=0,distance=Infinity;
  for(let i=0;i<segments.length;i++) {
    const segment=segments[i],along=projectedDistance(segment,x,z);
    const rx=x-segment.x-along*segment.dx,rz=z-segment.z-along*segment.dz;
    const gap=rx*rx+rz*rz;
    if(gap<distance){nearest=i;distance=gap;}
  }
  return nearest;
}

export function roadStation(x,z) {
  const index=nearestSegment(x,z),segment=segments[index];
  const along=projectedDistance(segment,x,z),{dx,dz}=segment;
  const cx=segment.x+along*dx,cz=segment.z+along*dz;
  return {station:roadStations[index]+along,x:cx,z:cz,dx,dz,
    lateral:(x-cx)*dz-(z-cz)*dx,heading:Math.atan2(-dx,-dz)};
}

export const gradeAt = station => pointAt(station).y;
export function roadElevation(x,z) {
  const segment=segments[nearestSegment(x,z)];
  const {y,top,length}=segment;
  return y+(top-y)*projectedDistance(segment,x,z)/length;
}
export const elevation = roadElevation;
export const roadX = station => centreAt(station).x;

export function drivePoseAt(station,direction=-1) {
  const {x,z,dx,dz}=offsetAt(station,-direction*startX);
  return {x,z,yaw:Math.atan2(-direction*dx,-direction*dz)};
}
export const startPose=drivePoseAt(startZ);
export const churchPose=drivePoseAt(churchStation);
export const southPose=drivePoseAt(southStation);

export function routePoints(first,last,lateral=0) {
  const from=Math.min(first,last),to=Math.max(first,last);
  const divisions=Math.max(1,Math.ceil((to-from)/4));
  const stations=Array.from({length:divisions+1},(_,i)=>from+(to-from)*i/divisions);
  // Avoid near-duplicate controls on the inside of a bend. Tour's cubic
  // guide uses the same offsets as the rendered carriageway.
  for(const sample of roadStations)if(sample>from&&sample<to&&
    stations.every(other=>Math.abs(other-sample)>.7))stations.push(sample);
  stations.sort((a,b)=>first>last?b-a:a-b);
  return stations.filter((sample,i)=>i===0||Math.abs(sample-stations[i-1])>.001)
    .map(sample=>{const {x,z}=offsetAt(sample,lateral);return [x,z];});
}

export function pavementEdge(s,side) {
  if(side<0)return 5.02+1.09*clamp((s+64)/40,0,1)
    +1.31*clamp(Math.min((-s-165)/12,(s+211)/8),0,1);
  return 5+1.58*clamp((s+25.5)/1.5,0,1)+2.25*clamp(Math.min((-s-89)/16,(s+203)/15),0,1)
    +2.15*clamp(Math.min((-s-115)/10,(s+159)/3),0,1);
}

// The 284 m guide is independent of manual driving. The northern terrain
// and the narrower Dom lawn meet at z=-24. Only stop at the mesh perimeter,
// with enough room for both axles and the Ferguson’s front overhang.
export const terrainBounds = {
  west: Math.min(-85, ...roadPolyline.map(([x])=>x-60)),
  east: 85, north:-378, south:110, seam:-24, lawnWest:-85,
};
export function limitToMap(x,z,fromX,fromZ) {
  const {west,east,north,south,seam,lawnWest}=terrainBounds;
  const margin=2.2;
  let u=clamp(x,west+margin,east-margin);
  let v=clamp(z,north+margin,south-margin);
  if(u<lawnWest+margin && v>seam-margin) {
    if(fromX<lawnWest+margin && fromZ<=seam-margin) v=seam-margin;
    else u=lawnWest+margin;
  }
  return {x:u,z:v,end:u!==x||v!==z};
}

// Road proximity retains the pieces extending past the soft driving stops.
export const driveRoads = [{name:streetLabel,width:roadHalfWidth,points:roadPolyline,route:true}];

// Footprint approximations for the map and the shared chase-camera wall index.
export const localWalls = [
  hallWalls,
  [[-11,-19.5],[-11,5.5],[-21,5.5],[-21,-19.5]],
  [[-38.38,-279.3],[-55.98,-292.28],[-51.97,-297.92],[-67.79,-309.08],[-86.68,-308.77],[-93.49,-300.16],[-78.35,-290.26],[-82.62,-285.11],[-67.02,-273.2],[-59.12,-278.09],[-42.30,-274.23]],
];
export const localPark = [[[7.2,21],[21.7,18.4],[43.5,39.1],[41,58],[16,58],[8,34]]];

// The saved comparison camera predates the road extension. Preserve its
// world height as well as aim, even though the road centre is now curved.
const measuredView = (position,height) => [position[0],height-roadElevation(...position),position[1]];
// Fixed camera registration against the Astra church reference. The base is
// expressed in local world metres, using the church model's foundation datum.
const churchBase = -11.204;
const rad = Math.PI/180;
// The panorama zoom value is not a Three.js vertical lens angle. Match
// roofline, street edge and nearest post at 1024 × 640. Keep the vehicle
// clear of the sightline without moving the camera back along the road.
function streetView(name,x,z,bearing,{pitch=-2,width=90,aspect=1024/640,station=startZ,eye=2.5,vertical}={}) {
  const angle=(bearing-47.5)*rad,span=18;
  const tx=x+span*Math.cos(angle),tz=z+span*Math.sin(angle);
  const height=roadElevation(x,z)+eye;
  const to=measuredView([tx,tz],height+span*Math.tan(pitch*rad));
  const fov=2*Math.atan(Math.tan(width*rad/2)/aspect)/rad;
  return {name,z:station,at:[x,eye,z],to,fov:vertical??fov,width:vertical?25:width};
}
const crossingView = { z:churchStation,
  at:measuredView([-94.23,-249.24],churchBase+4.72),
  to:measuredView([-66.14,-290.60],churchBase+17.41),fov:61.68,width:83.6759742 };
export const localViews = {
  square: { name:'Dom kulture', z:startZ,
    at:measuredView([-2.2475,-23.3],2.9015), to:measuredView([5.855,-4],3.52), fov:60, width:65 },
  polaziste: { name:streetLabel, z:startZ, at:[-3.1,3.8,8.5], to:[1.2,1.3,-32], fov:58, width:65 },
  gallery: { name:'Galerija lepoglavske čipke', z:startZ, at:[-3.6,1.65,-12.1], to:[6.9,3.25,-5.7], fov:53, width:65 },
  belostenca: { name:'Pogled od Belostenca', z:southStation, at:[3.8,1.65,12], to:[3.4,3.2,-10.4], fov:52, width:64 },
  // Keep the crossing reference camera independent of the guided stop.
  crkva: {z:churchStop,name:'Crkva i pavlinski samostan',
    at:measuredView([-91.71,-245.72],churchBase+4.83),
    to:crossingView.to,fov:62,width:84},
  'crkva-ulaz':{name:'Zapadni ulaz u crkvu',z:churchStation,
    at:measuredView([-130.16,-331.74],churchBase+.526),
    to:measuredView([-92.4,-298.97],churchBase+11.836),fov:44.72,width:57.49},
  'naslovnica-mobitel': {name:'Naslovnica · mobitel',z:churchStation,
    at:measuredView([-94.23,-249.24],-6.89),to:measuredView([-63.6,-297.1],6.9),fov:80,width:36},
  'naslovnica': {name:'Naslovnica · računalo',z:churchStation,
    at:measuredView([-94.23,-249.24],-6.93),to:measuredView([-86,-299],7.03),fov:74,width:73},
  'sv-crkva':{...crossingView,name:'Ulični pogled · crkva'},
  'sv-crkva-2025':streetView('Ulični pogled · crkva 2025.',-89.51,-253.5,351.6,
    {pitch:26.75,eye:2.4,vertical:85.6,station:-307}),
  'rub-zivica': {name:'Kameni završetak živice',z:-111,
    at:[-7.28,1.98,-110],to:[-9.32,.42,-117.9],fov:32,width:25},
  'rub-travnjak': {name:'Stražnja strana živice',z:-122,
    at:[-11.8,2.4,-121.4],to:[-8.75,.47,-116],fov:45,width:25},
  'rub-trijem-1': {name:'Prvi trijem',z:-146,
    at:[-15.04,1.53,-141.7],to:[-18.94,.37,-143.99],fov:53,width:25},
  'rub-trijem-2': {name:'Drugi trijem',z:-156,
    at:[-15.65,1.48,-155.34],to:[-19.45,.38,-153.36],fov:51,width:25},
  'rub-spoj': {name:'Spoj prilaza s parkiralištem',z:-184,
    at:[1,5.4,-207],to:[2,0,-202],fov:52,width:25},
  'rub-stube': {name:'Bočni ulaz',z:-177,
    at:[8.6,2.1,-196.5],to:[16.4,1.05,-190.94],fov:50,width:25},
  'rub-predvorje': {name:'Prilaz predvorju',z:-204,
    at:[-4.5,2.5,-213.2],to:[-8.23,1,-219.65],fov:60,width:25},
  'rub-ulaz': {name:'Ulaz s parkirališta',z:-182,
    at:[2.8,3.8,-175],to:[11,.93,-182],fov:54,width:25},
  'rub-kuca': {name:'Kuća uz zavoj',z:-104,
    at:[-3.1,2.52,-119.3],to:[-15.76,.22,-111.27],fov:21,width:32},
  'rub-zavoj': {name:'Zabat uz zavoj',z:-202,
    at:[-66,2.16,-232.5],to:[-63.8,.52,-218.58],fov:25,width:33},
  'rub-trgovina': {name:'Pročelje uz parkiralište',z:-150,
    at:[-4.1,2.4,-121.37],to:[4.69,.55,-125.54],fov:31,width:37},
  'sv-trijem':streetView('Trijemovi nasuprot trgovinama',-2.62,-146.76,220,
    {pitch:-10.75,eye:3.88,vertical:80.3,station:-120}),
  'sv-prijelaz':streetView('Prijelaz uz izloge',-5.52,-146.11,139.5,
    {pitch:-7.2,eye:2.52,vertical:81.4,station:-162}),
  'sv-izlozi':streetView('Izlozi uz prijelaz',-5.24,-135.45,44.1,
    {pitch:-3.95,eye:3.39,vertical:92.65,station:-103}),
  'sv-parkiranje':streetView('Parkiralište uz zid',-65.67,-234.16,150,{pitch:-4,station:-256}),
  'sv-samostan':streetView('Prilaz samostanu',-50.73,-221.89,285.2,
    {pitch:-1.5,eye:2.47,vertical:83.8,station:-212}),
  'sv-istok':streetView('Od crkve prema Domu kulture',-90.62,-253.35,94.25,
    {pitch:-3.3,eye:2.43,vertical:80.5,station:-306}),
  'sv-north':streetView('Ulični pogled · prilaz crkvi',-10.15,-170.45,292.5,
    {pitch:-3,eye:3.08,vertical:81.4,station:-146}),
  'sv-natpis':streetView('Dom kulture · natpis',1.45,-26.7,79,{pitch:11,width:38}),
  'sv-stube':streetView('Dom kulture · stube',3.07,-14.87,29,{pitch:2,width:87}),
  'sv-prilaz':streetView('Ulični pogled · prilaz',1.2,-28.5,117.7,
    {pitch:-1.25,eye:3.18,vertical:79,station:27}),
  'sv-povratak':streetView('Ulični pogled · povratak',1.8,9.52,313,
    {pitch:-1.7,eye:2.52,vertical:81.4,station:35}),
  // Same renderer and vehicle as the drive. The survey cameras above
  // stay clear of the car. These six links frame it for stills instead.
  'foto-dom': {z:-20.6,width:25,name:'Dom kulture',at:[1.388,2.891,-28.088],to:[7.018,1.769,-10.991],fov:85.368,
    park:{x:-1.45,z:-20.6,yaw:-Math.PI}},
  'foto-trijemovi': {z:-149,width:25,name:'Kuća s dva zabata',at:[-2.62,2.83,-146.76],to:[-20.447,.193,-144.27],fov:78.6,
    park:{x:-8.91,z:-148.123,yaw:-2.98873}},
  'foto-zavoj': {z:-175.8,width:25,name:'Zavoj prema crkvi',at:[-11.5,2.8,-169.84],to:[-19.024,2.326,-186.192],fov:81.7,
    park:{x:-14.97,z:-173.744,yaw:-2.74581}},
  'foto-crkva': {z:-244.7,width:25,name:'Crkva i pavlinski samostan',at:[-50.73,2.47,-221.89],to:[-60.348,2.274,-237.105],fov:83.8,
    park:{x:-58.785,z:-224.906,yaw:-2.27045}},
  'foto-povratak': {z:-282,width:25,name:'Pogled od samostana',at:[-90.62,2.43,-253.35],to:[-78.287,.768,-240.239],fov:80.5,
    park:{x:-88.172,z:-247.777,yaw:-2.23188}},
  'foto-fico': {name:'Fićo s lepoglavskom čipkom',z:7.7,width:25,fov:24.6,
    at:[-1.45,2.35,3.25],to:[1.735,.56,7.40]},
  fico: { name:'Zastava 750 LE · Fićo', z:startZ },
};

// Look across the church, turn along Pavlina and round the parked car
// on the hedge side. Keep yaw continuous through the bend at -pi. Tour
// interpolates the last arc into the live chase pose for each aspect ratio.
// Seconds, x/y/z (metres), yaw, pitch, vertical FOV, minimum width, bank.
export const localFlight = [
  [ 0,   -128,   21,    -251,     -.98, -.115,57,45, 0],
  [ 1.5,  -105,  20.6,  -245.5,  -1.27, -.119,57,44,-.015],
  [ 2.8,  -81,   20,    -236.5,  -1.899,-.332,56,43,-.022],
  [ 4.1,  -55,   19,    -218,    -2.355,-.361,55,42,-.008],
  [ 5.3,  -32,   17.8,  -195,    -2.608,-.338,56,41,-.016],
  [ 6.6,  -14,   16.3,  -164,    -2.919,-.322,56,40,-.011],
  [ 8,     -5.3, 14.6,  -124,    -3.015,-.302,56,39,-.004],
  [ 9.5,    0,   12.3,   -81,    -3.106,-.286,56,39, 0],
  [10.8,    1,   10.2,   -50,    -3.147,-.273,55,38, .005],
  [12,     -.36,  8.5,   -28,    -3.072,-.292,54,38, .009],
  [13,    -2.12,  7.1,   -15,    -2.897,-.369,53,38, .013],
  [14,    -3.45,  5.8,    -7,    -2.51, -.466,53,38, .018],
  [15,    -3.84,  4.62,   -2,    -1.913,-.519,54,38, .021],
  [15.8,  -3.69,  3.96,    1.28, -1.342,-.475,55,38, .019],
  [16.7,  -2.46,  3.44,    4.04,  -.786,-.381,56,38, .013],
  [17.6,   -.38,  3.17,    5.64,  -.331,-.281,56,38, .006],
];
export const localFlightLength = 19;
