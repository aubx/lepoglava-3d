import {churchPaths} from './vinagora-terrain.js';
import {stefanGrade} from './stefan-grounds-grade.js';
import {sideLane} from './kostel-access.js';
import {hallRoad,chapelSpur,eastKostel} from './kostel-side-k2.js';
import {westLanes} from './kostel-side-west.js';
import {anaApproach,businRoads} from './plemenscina-access.js';
import {ridgeLanes} from './plemenscina-side-north.js';
import {jugGrade,jugWeight} from './jug-grade.js';
import {jugParkedGrade} from './jug-parked-grade.js';
import {jugHeight} from './jug-grid.js';
import {jugNetwork} from './jug-links.js';
import {mainSopot,schoolSopot,chapelSopot} from './sopot-road.js';
import {sopotRelief} from './sopot-grid.js';
import {leonardLane,leonardTrack,leonardAccess,chapelMargin,trackYards} from './kunagora-leonard-grade.js';
import {kunagora,sopotSpur} from './sopot-access.js';
import {summitCourt} from './kunagora-road.js';
import {sopotGrade} from './sopot-grade.js';
import {castleRoad,shortcut} from './kostelgrad-road.js';
import {poolDrive,poolAisle} from './kostel-pool-site.js';
import {kostelGrade} from './kostel-grade.js';
import {kostelRelief} from './kostel-grid.js';
import {mainKostel,churchKostel} from './kostel-road.js';
import {clinicRoads,clinicGrade} from './clinic-roads.js';
import {industrialRoads} from './struka-roads.js';
import {lakeGrade} from './gorica-shore.js';
import {lakeRelief} from './gorica-relief.js';
import {lidlCut} from './lidl-layout.js';
import {keglevicaGrade,westBend,parishLane,parkingLane} from './keglevica-grade.js';
import {yardGrade} from './inn-yard-grade.js';
import {vineyardLane,woodlandLane} from './vineyard.js';
import {lenartGrade,northSquare,podLenartom} from './lenart-grade.js';
import {centreGrade,tuskana,fireStationLink,kolara,kantocija} from './centre-grade.js';
import {roadCrossings} from './crossings.js';
import {valleyHeight,easternRelief} from './land-grid.js';
import {plemenscina} from './plemenscina-road.js';
import {plemenscinaSurvey} from './plemenscina-grade.js';
import {plemenscinaYardGrade} from './plemenscina-homes-data.js';
import {approachHeight} from './plemenscina-lane-grade.js';
import {kleniceGround,kusariGround} from './plemenscina-klenice-ground.js';
import hills from './hills.json' with {type:'json'};
import cover from './woodland.json' with {type:'json'};
import {graded,lowerRadic,ratkajLink,gaj,kun,obrt,ring,circle,feederRoads,rudarskaLane,tifonAccess,matijeGupca} from './circuit.js';

// Local tangent plane in metres. The origin is the centre of the Obrtnička junction.
// +x is east and +z south. The survey grid is retained for hand-positioned objects.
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

function sampleGrid(grid,x,z) {
  const {size,spacing,values} = grid;
  const u = clamp(x/spacing+(size-1)/2,0,size-1.0001);
  const v = clamp(z/spacing+(size-1)/2,0,size-1.0001);
  const i = Math.floor(u)+Math.floor(v)*size;
  return mix(mix(values[i],values[i+1],u%1),mix(values[i+size],values[i+size+1],u%1),v%1);
}
export function treeHeight(x,z) {
  return sampleGrid(cover,x,z);
}

// Lower edge of the continuous Kunagora wood in the 2023–24 orthophoto.
// The canopy raster averages these steep parcels together with neighbouring
// gardens and roofs. At street level that leaves a false meadow over the town.
const timberline=[
  [-310,59],[-296,48],[-253,14],[-227,1],[-219,-25],[-194,-52],
  [-177,-70],[-157,-88],[-141,-105],[-119,-129],[-104,-132],
  [-92,-135],[-83,-145],[-73,-156],[-62,-164],[-54,-172],
  [-43,-182],[-31,-195],[-17,-219],[-11,-237],[7,-253]
];
export function hillsideWood(x,z){
  if(x < -399||z < -310||z>7||x>59)return 0;
  for(let i=1;i<timberline.length;i++){
    const [south,end]=timberline[i];
    if(z>south)continue;
    const [north,start]=timberline[i-1];
    const margin=mix(start,end,(z-north)/(south-north))-x;
    return smooth(-1,7,margin)*smooth(-399,-350,x)*smooth(-310,-277,z)*(1-smooth(-13,7,z));
  }
  return 0;
}

// The two bays by the rectory's front wall share one even slope.
function rectoryBays(x,z,height){
  if(x> -25&&x< -15.6&&z> -105&&z< -93){
    const u=.953*(x+20.25)-.303*(z+99.3),v=.303*(x+20.25)+.953*(z+99.3);
    const bay=smooth(-25,-23.9,x)*(1-smooth(2.3,4.2,u))*(1-smooth(2.95,4.9,Math.abs(v)));
    height=mix(height,3.65-.006*(x+20.25)-.049*(z+99.3),bay);
  }
  return height;
}

// Pod Lenartom 2 sits on a cut terrace above the older, coarser DEM.
export const lodgeSite={x:-233.24,z:18.725,y:27.40,yaw:.4208602835};
export const lodgeTrack=[
  [-185.87,33.08,17.50],[-193.5,32.82,18.75],[-202.4,32.59,20.18],
  [-210.69,32.11,21.94],[-217.42,31.48,24.49],[-220.85,29.91,25.79],
  [-223.31,26.91,26.84],[-223.49,23.24,27.28],[-228.00,21.75,27.37]
];
const lodgeCos=Math.cos(lodgeSite.yaw),lodgeSin=Math.sin(lodgeSite.yaw);

function lodgeGrade(x,z,height) {
  if(x < -254 || x > -184 || z < -8 || z > 40)return height;
  const dx=x-lodgeSite.x,dz=z-lodgeSite.z;
  const u=lodgeCos*dx-lodgeSin*dz,v=lodgeSin*dx+lodgeCos*dz;
  let nearest=Infinity,level=height;
  for(let i=1;i<lodgeTrack.length;i++){
    const [xa,za,ya]=lodgeTrack[i-1],[xb,zb,yb]=lodgeTrack[i];
    const ux=xb-xa,uz=zb-za;
    const t=clamp(((x-xa)*ux+(z-za)*uz)/(ux*ux+uz*uz));
    const distance=Math.hypot(x-xa-ux*t,z-za-uz*t);
    if(distance<nearest){
      nearest=distance;
      level=mix(ya,yb,t);
    }
  }
  const route=(1-smooth(1.95,5.25,nearest))*(1-smooth(-188.0,-185.7,x));
  height=mix(height,level,route);
  const frontCut=smooth(.15,2.2,v)*(1-smooth(8.63,12.5,v));
  const west=4.58+2.96*frontCut;
  const pad=Math.max(-west-u,u-7.45,-17.30-v,v-9.16);
  const court=lodgeSite.y-.058-.003*u-.007*Math.max(0,v);
  return mix(court,height,smooth(.08,u< -west?3.07:4.65,pad));
}

// The DGU grid provides terrain heights at 20 m intervals. The old centre
// is levelled in terraces. Smooth the crossfall of the carriageway and the
// church forecourt rather than draping their masonry over a coarse grid.
// `uncut` gives the ground before the Lidl car park was dug into it.
// Neighbouring triangles, walls and wheel tiles ask for the same corner within
// a few calls of each other, so the latest answers are kept.
const asked=new Float64Array(1024*3).fill(NaN),place=new Float64Array(2),bits=new Uint32Array(place.buffer);
export function elevation(x,z,uncut=false) {
  if(uncut)return ground(x,z,true);
  place[0]=x;place[1]=z;
  const n=Math.imul(bits[0]^Math.imul(bits[1],0x9e3779b1)^Math.imul(bits[2],0x85ebca6b)^Math.imul(bits[3],0xc2b2ae35),0x27d4eb2f);
  const slot=(n>>>22)*3;
  if(asked[slot]===x&&asked[slot+1]===z)return asked[slot+2];
  const y=ground(x,z,false);
  asked[slot]=x;asked[slot+1]=z;asked[slot+2]=y;
  return y;
}
function ground(x,z,uncut) {
  // Avoid grading the entire dense centre twice. The eastern ridge roads
  // are the only southern links that run north of the original survey.
  if(x<1260&&x> -2080&&z<740){
    const y=townHeight(x,z,uncut);
    if(ridgeLanes.length&&x>1080&&z< -800&&z> -1100)return approachHeight(x,z,y);
    if(!kunagora||x< -720||x> -140||z>680||z< -830)return y;
    // Continue the Sopot shelf across both terrain grids. Keep the land
    // level beyond each tyre so 4 m terrain triangles stay below the seal.
    const spur=sopotSpur(x,z);
    const lane=spur?mix(spur.y,y,smooth(3.65,11.8,spur.distance)):y;
    if(z>5&&z<320&&x< -357&&x> -515){
      const path=leonardAccess(x,z);
      const yard=trackYards.grade(x,z,mix(119.8,lane,smooth(0,9,chapelMargin(x,z))));
      if(!path)return yard;
      const weight=(1-smooth(3.2,11.9,path.distance))*smooth(1.95,6,spur?.distance??7);
      return mix(yard,path.y,weight);
    }
    // Continue the slope beneath the canopy so the coarser elevation
    // grid does not form a second crest in front of the photo frame.
    const margin=Math.max(Math.abs(x+171)-13,Math.abs(z+344)-40);
    if(!summitCourt(x,z,10)&&margin>=10)return lane;
    const court=mix(184.5,lane,smooth(0,10,Math.max(Math.abs(x+176)-16,Math.abs(z+401)-27)));
    // Fall across the hut's short axis to the doors beneath the terrace.
    // The parking and the whole length of the turning court stay level.
    const v=(z+381.94)*.985+(x+173.1)*.174;
    // DGU RH_ELEV_106 near x=-159 falls 381.50 to 380.75 m from
    // z=-399 to -379. Estimate the run beside the east wall from that
    // 20 m trend, keeping the porch and court on their own datum.
    const terrace=smooth(.25,5.3,v);
    const east=smooth(-167,-160,x)*(1-smooth(-160,-152,x));
    const side=.75*east*smooth(-397,-380,z)*(1-terrace);
    if(v<=0)return court-side;
    const lawn=184.5-2.15*terrace-.43*Math.max(0,v-7);
    return mix(Math.min(court,lawn),court,smooth(0,10,margin))-side;
  }
  if(z< -680)return regionalHeight(x,z,uncut);
  const y=regionalHeight(x,z,uncut);
  const road=jugParkedGrade(x,z,jugGrade(x,z,y));
  if(x>1500&&x<2350&&z<740){
    // LC 22091 and both farm lanes climb onto ŽC 2096. Keep the
    // through-road grade across each whole mouth before blending out.
    const lane=plemenscinaSurvey(x,z);
    if(lane&&lane.distance<10)return mix(y,road,smooth(3.2,10,lane.distance));
  }
  return road;
}
function regionalHeight(x,z,uncut){
  if(x<1260||z>1060)return valleyGround(x,z,uncut);
  const road=plemenscinaSurvey(x,z);
  const yard=plemenscinaYardGrade(x,z,easternGround(x,z,road),easternGround,road?.distance);
  // The K-2 survey crosses the seam between the Kostel and Plemenšćina
  // grids. Keep its shelf across the join, merging into Pl-13 at Sveta Ana.
  let land=approachHeight(x,z,yard,road?.distance);
  if(hallRoad&&z< -2290&&x<1900){
    const lane=sideLane(x,z);
    if(lane){
      // Keep Pl-13's through grade on the far side of the T. The short
      // level landing extends across both lanes and their verge meshes.
      const approach=x>1720&&z> -2326?(1739.35-x)*.78-(z+2306.71)*.63:12;
      land=mix(land,lane.y,smooth(2,7,approach)*(1-smooth(1.05,10,lane.distance)));
    }
  }
  return land;
}
function easternGround(x,z,road=plemenscinaSurvey(x,z)){
  const outside=Math.max(x-1380,-z-500);
  const base=outside<=0?townHeight(x,z):outside>=50?easternRelief(x,z,valleyHeight(x,z)):
    mix(townHeight(x,z),easternRelief(x,z,valleyHeight(x,z)),smooth(0,50,outside));
  const t=jugWeight(x,z);
  const y=t?mix(base,jugHeight(x,z),t):base;
  if(!road||road.s< -6)return y;
  // Retain the old descent at the join and make a continuous cut through
  // the hillside. Beyond the shoulders the original slope returns gradually.
  const reach=smooth(-6,0,road.s)*(1-smooth(6.7,44,road.distance));
  return kusariGround(road,kleniceGround(road,y,mix(y,road.height-.1156*Math.min(0,road.s),reach)));
}
function valleyGround(x,z,uncut){
  const t=jugWeight(x,z);
  return t===1?jugHeight(x,z):t===0?townHeight(x,z,uncut):mix(townHeight(x,z,uncut),jugHeight(x,z),t);
}
function townHeight(x,z,uncut) {
  // Outside the old survey the western and northern rasters meet at
  // z = −240. Both use the same height datum and 20 metre grid.
  if(x< -1400&&z>=-245){
    const y=sopotRelief(x,z);
    return sopotGrade(x,z,x<=-1600?y:mix(y,sampleGrid(hills,x,z),smooth(-1600,-1400,x)));
  }
  return townGround(x,z,uncut);
}
function townGround(x,z,uncut) {
  if(z< -245){
    const y=kostelRelief(x,z);
    const weight=smooth(-510,-245,z)*smooth(-1600,-1400,x);
    const land=kostelGrade(x,z,weight?mix(y,sampleGrid(hills,x,z),weight):y);
    if(!hallRoad)return land;
    // The paved forecourt and house share a cut in the sloping vineyard.
    // Keep its tapered outer edge well below the bend on K-2.
    if(x> -296&&x< -257&&z> -3135&&z< -3098){
      const u=x+277.58,v=z+3116.98;
      const edge=Math.max(Math.abs(u*.962-v*.272)-7.15,Math.abs(v*.962+u*.272)-6.65);
      return mix(211.45,land,smooth(0,6,edge));
    }
    if(x<55||x>190||z< -3468||z> -3350)return land;
    return stefanGrade(x,z,land,(sideLane(x,z)?.distance??Infinity)+hallRoad.width);
  }
  const survey=z<1480?sampleGrid(hills,x,z):mix(sampleGrid(hills,x,z),valleyHeight(x,z),smooth(1480,1638,z));
  const west=-x-Math.max(0,z-20)*.207;
  const up=Math.max(0,-z);
  const grade=-.022*z-.004*x+smooth(0,115,west)*5.62
    +smooth(0,62,up)*smooth(9,53,west)*1.12;
  const edge=Math.max((west-89)/55,(up-51)/53,(x-8)/55,(z-219)/83);
  let height=mix(grade,survey,smooth(0,1,edge))+lakeRelief(x,z);
  if(x< -278)return sopotGrade(x,z,height);
  if(z>64&&z<314&&x> -103&&x<34) {
    const across=roadX(z)-x;
    const corridor=smooth(64,106,z)*(1-smooth(259,314,z))*(1-smooth(15,35,Math.abs(across)));
    if(corridor>0) {
      const y=roadProfile(z)+.006*across+.24*smooth(4,17,across)-.21*smooth(4,24,-across);
      height=mix(height,y,corridor);
    }
    // Pregračanka's entrance is one flight of steps above the pavement.
    // The approach on each side and the bank share the same continuous grade.
    if(z>148&&z<222&&x< -27) {
      const u=(x+49.65)*innCos-(z-183.39)*innSin;
      const d=(x+49.65)*innSin+(z-183.39)*innCos;
      const side=smooth(-29,-18.4,u)*(1-smooth(15.6,23.5,u))*smooth(-28,-7,d);
      // The bank is broad on either side of the shorter central flight.
      const k=1-smooth(innSteps.outside/2,innSteps.outside/2+3.1,Math.abs(u-innSteps.mid));
      const t=clamp((mix(10.79,innSteps.toe-.04,k)-d)/mix(3.45,innSteps.run-.04,k));
      const rise=mix(t,smooth(0,1,t),.21);
      height=mix(height,innLevel+.0018*u-.0075*d,rise*side);
    }
  }
  // Two terraced gardens on Kunagora. Blend small house pads into the
  // surrounding slope to keep their doorsteps clear of the coarse hillside.
  if(x < -106&&z < -25&&x > -170&&z > -99) {
    for (const [cx,cz,c,s,w,d,level] of hillsidePads){
      const u=(x-cx)*c-(z-cz)*s, v=(x-cx)*s+(z-cz)*c;
      const distance=Math.max(Math.abs(u)-w,Math.abs(v)-d);
      height=mix(level,height,smooth(.3,5.9,distance));
    }
  }
  if(x < -16 && x > -68 && z < -69 && z > -124){
    const pad=smooth(-68,-54,x)*(1-smooth(-24,-16,x))*smooth(-124,-108,z)*(1-smooth(-84,-69,z));
    height=mix(height,3.54-.016*(x+23)-.012*(z+95),pad);
  }
  height=lodgeGrade(x,z,height);
  // Apply the observed parish levels after the valley's tree-crown correction.
  height=yardGrade(x,z,graded(x,z,centreGrade(x,z,height)));
  height=lenartGrade(x,z,height);
  if(z< -60)height=kostelGrade(x,z,height);
  if(x>324&&x<607&&z>300&&z<483)height=clinicGrade(x,z,height);
  const y=rectoryBays(x,z,keglevicaGrade(x,z,height));
  if(x< -49&&z>500&&z<910)return sopotGrade(x,z,y);
  if(x>663&&x<787&&z>420&&z<514)return lakeGrade(x,z,y);
  return uncut?y:lidlCut(x,z,y);
}
const hillsidePads=[
  [-142.86,-42.55,.882,.472,4.52,4.26,14.01],
  [-149.54,-60.81,.882,.472,3.38,3.97,18.79]
];

export const radi = [
  ...mainKostel.slice(0,14).reverse(),[3.47,8],[3.03,15],
  [1.98,23],[.63,31],[-.66,39],[-1.91,47],[-3.39,54.8],[-6.07,67.03],[-8.73,78.5],
  [-12.09,92.99],[-16.84,113.45],[-20.39,128.79],[-24.97,148.52],[-29.38,167.52],
  [-34.67,190],...lowerRadic
];
export function roadX(z) {
  for (let i=1;i<radi.length;i++) {
    if (radi[i][1] >= z) {
      const [x0,z0] = radi[i-1], [x1,z1] = radi[i];
      return mix(x0,x1,clamp((z-z0)/(z1-z0)));
    }
  }
  return radi.at(-1)[0];
}
// Smooth the sampled centre line so the undulations through the dip opposite
// the pharmacy affect the axles without a sharp pitch change at each cell.
const profile=Array.from({length:31},(_,i)=>{
  const z=40+i*10;
  return sampleGrid(hills,roadX(z),z)+.235;
});
function roadProfile(z) {
  const station=(z-40)*.1,i=Math.floor(station),t=station-i;
  const a=profile[i-1],b=profile[i],c=profile[i+1],d=profile[i+2];
  return b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)));
}
export const innSite=[-49.65,183.39,1.343997];
// Width from the crossing corners in two street photographs, in metres.
// Seven rises lead to the landing, separated by six concrete treads.
export const innSteps={mid:-.4,clear:5.76,outside:6.06,run:2.1,toe:10.89,risers:7};
const innCos=Math.cos(innSite[2]),innSin=Math.sin(innSite[2]),innLevel=roadProfile(187)+1.235;
export const turnoff = obrt;
// Museum-side approach, traced between the two painted crossing mouths and
// set between the kerbs seen along it (Trg 001–006, Centar3-road 033, 034).
export const southSquare = [
  [-4.57,60.17],[-13,58.51],[-17.82,57.56],[-23.76,56.4],[-31.64,54.85],
  [-41.32,52.86],[-51.64,50.73],[-62.6,48.37],[-73.64,45.89],
  [-81.54,43.76],[-85.6,42.6],[-89.64,41.68]
];
export const museumSideHalfWidth=3.05;
// The low evergreen bed wraps the flag lamp. Its long edge follows the walk,
// with a rounded nose on the crossing side of the information board.
export const museumBedLevel=.183;
export function museumBedPoint(angle,radius=1){
  const c=Math.cos(angle),s=Math.sin(angle);
  const r=radius/Math.cbrt(Math.abs(c)**3+Math.abs(s)**3);
  const x=4.81*r*c;
  return [-19.23+x,48.85+.151*x+2.51*r*s];
}
export const westSquare = [
  westBend[2],westBend[1],...tuskana,...fireStationLink.slice(1)
];
export {northSquare};
export const roadHalfWidth=3.22;

// The small courts on Radićeva end at doors, gates or the last parking
// space. Keep the surfaces and map on the same side of each garden wall.
// The lane to the goods yard runs between the wire fence and the inn.
const innDrive=[-34.06,160.7];
export const sideRoads = [
  {width:1.75,points:[[-9.5,81.79],[-15.04,80.52],[-22.15,79.24],[-28.95,79.18]]},
  {width:2.06,level:-.06,points:[[-27.9,160.8],innDrive,[-42.55,160.4],[-50,159.8],[-57.2,160.2],[-68,161.2],[-80,160.6]]},
  {width:1.68,points:[[-13.1,97.3],[-9,97.5],[-3,98.3],[3,100.5],[5.27,102.38]]},
  {width:1.86,points:[[-21.1,171.24],[-8,174.41],[4.15,177.41]],level:.054},
  // The upper café aisle is separated from the inn entrance by wire mesh.
  {width:1.95,points:[[-51.68,147.27],[-51.26,143.0],[-50.59,136.43],[-49.34,132.54]]},
  {width:2.39,points:[[-151.89,-17.23],[-154,-13],[-155.94,2.23],northSquare[1],[-157.5,22.5],[-160,55],[-160.8,62.5]]},
  // The light gravel is the wearing surface all the way to the barrier.
  {width:2.46,points:kantocija,tone:[2.24,2.03,1.73]},
  {width:2.07,level:-.06,points:[innDrive,[-37.4,162.2],[-41.06,164.6],[-48.6,164.4],[-57.2,160.2]]},
  ...leonardLane
];

// Widths are carriageway half-widths. These are shared by the road surfaces,
// the route and the in-car plan. Free driving uses solid scenery for contact.
export const driveRoads = [
  {points:radi.filter(p=>p[1]>=2),width:roadHalfWidth,name:'Ulica Stjepana Radića',route:true},
  {points:turnoff,width:3.06,name:'Obrtnička ulica',route:true},
  {points:southSquare,width:museumSideHalfWidth,name:'Prolaz Matice hrvatske',route:true},
  {points:tuskana,width:2.98,name:'Ulica Josipa Karla Tuškana',route:true},
  {points:podLenartom,width:2.82,name:'Pod Lenartom',route:true},
  {points:gaj,width:3.25,name:'Ulica Ljudevita Gaja',route:true},
  {points:kun,width:3.15,name:'Ulica Dragutina Kunovića',route:true},
  {points:ring,width:circle.width,name:'Kružni tok',route:true},
  // Keep the crossing survey lane IDs stable when new links are added.
  ...feederRoads.slice(0,14),
  rudarskaLane,
  {points:kolara,width:2.95,name:'Ulica Josipa Kolara',route:true},
  {points:fireStationLink,width:2.98,name:'Ulica Josipa Karla Tuškana',route:true},
  {points:tifonAccess,width:3,name:'Tifon',route:true},
  vineyardLane,matijeGupca,woodlandLane,...feederRoads.slice(14),...industrialRoads,
  {points:mainKostel,width:3.14,name:'Kostelgradska ulica',route:true},
  {points:churchKostel,width:2.08,name:'Kostel · K-9',route:true},
  {points:poolDrive,width:2.81,name:'Biološki bazen'},
  {points:poolAisle,width:2.88,name:'Biološki bazen'},
  {points:parishLane,width:1.9,name:'Ulica grofova Keglevića',canopy:[]},
  {points:parkingLane,width:1.99,name:'Ulica grofova Keglevića',canopy:[]},
  {points:mainSopot,width:2.8,name:'Sopot · ŽC 2151',route:true},
  {points:schoolSopot,width:2.55,name:'Sopot · ŽC 2117',route:true},
  {points:chapelSopot,width:1.88,name:'Sopot · S-4',route:true},
  {points:ratkajLink,width:1.79,name:'Ulica grofova Ratkaja'},
  {points:castleRoad,width:1.42,name:'Put prema Kostelgradu',canopy:[]},
  {points:shortcut,width:1.32,name:'Šumski put',canopy:[]},
  {points:plemenscina,width:2.75,name:'Plemenšćina',route:true},
  ...jugNetwork,
  ...(kunagora?[kunagora]:[]),
  ...eastKostel,
  ...chapelSpur?[chapelSpur]:[],
  ...westLanes.map(({name,width,points})=>({name,width,points:points.map(([x,z])=>[x,z])})),
  ...businRoads,
  ...ridgeLanes,
  ...anaApproach?[anaApproach]:[],
  ...leonardTrack,
  ...clinicRoads,
  ...churchPaths.map(({points,width})=>({name:'Prilaz crkvi u Vinagori',width,points:points.map(([x,z])=>[x,z])}))
];

// Measured from the painted bands on the DGU orthophotos. The crossing
// over Radićeva at nos. 17–19 spans both lanes and the parking strip.
export const crossings=roadCrossings(driveRoads);
export const museumCrossing=crossings.find(c=>c.id===22).z;
export const pharmacyCrossing=crossings.find(c=>c.id===23).z;
