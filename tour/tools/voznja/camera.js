import {southernViews} from './jug-views.js';
import {churchChase,churchObstacles} from './vinagora-chase.js';
import {jugFootprints} from './jug-places.js';
import {sopotViews,sopotFootprints} from './sopot-places.js';
import {easternFootprints,plemenscinaViews} from './plemenscina-places.js';
import {kostelViews,northFootprints} from './kostel-places.js';
import {walkTogether} from './walking.js';
import {flightCamera,flightLength} from './flight.js';
import {horizonFar} from './horizon.js';
import * as T from 'three';
import {clamp,elevation,mix,roadX,smooth} from './site.js';
import {ease,radians,startZ,parkingPose} from './driving.js';
import {station,tourPose,centreTour,topSpeed,turboSpeed} from './tour.js';
import {overWater,standing} from './swimming.js';
import {footprints} from './footprints.js';
import {TileTable} from './tile-table.js';

const {sin,cos,PI,atan,tan}=Math;
const degree=PI/180;
const byWidth=(angle,aspect)=>2*atan(tan(angle*degree*.5)/aspect)/degree;
const modes=['chase','road','cockpit'];
export const modeNames={chase:'Iza vozila',road:'Pogled na cestu',cockpit:'Za upravljačem'};

export const views={
  square:{name:'Trg Gospe Kunagorske',z:startZ},
  fico:{name:'Zastava 750 LE · Fićo',z:17.92},
  ...kostelViews(),
  ...sopotViews(),
  ...plemenscinaViews(),
  ...southernViews(),
  spar:{name:'SPAR',park:{x:883.24,z:1846.23,yaw:2.32},at:[893,3.55,1832],to:[867.7,3.25,1852.25],fov:36,width:69},
  novivrtic:{name:'Novi vrtić Naša radost',park:{x:526.75,z:2152.85,yaw:2.678},at:[530,4.2,2166],to:[509,2.7,2134],fov:35,width:62},
  ambulanta:{name:'Dom zdravlja Pregrada',park:{x:349.1,z:376.6,yaw:.41},at:[346.4,2.5,384],to:[371,1.8,372],fov:50,width:65},
  jezero:{name:'Jezero Gorica',park:{x:673.45,z:483.13,yaw:.76},at:[665.11,5,479.79],to:[695,0,480],fov:50,width:63},
  // From the lake walk, over the footbridge. The car waits at the parking place.
  otok:{name:'Otok ljubavi',park:{x:711.35,z:515.2,yaw:2.73},at:[751.9,1.8,468],to:[741,1.2,458.6],fov:54,width:62},
  dubrava:{name:'Dvorac Dubrava',park:{x:1166.64,z:1788.07,yaw:-.435},at:[1176,8,1785],to:[1163,4,1764],fov:49,width:62},
  plodine:{name:'Plodine',park:{x:332.75,z:831.9,yaw:2.008},at:[350,3.4,827],to:[301,2.05,852],fov:30,width:52},
  tifon:{name:'Tifon',park:{x:642.6,z:1414.65,yaw:-2.7},at:[639,2.4,1404],to:[644,2.7,1427],fov:37,width:62},
  kolarija:{name:'Ulica Kolarija',park:{x:-148.48,z:1004.52,yaw:3.127},at:[-146.41,3.25,993.78],to:[-148.14,1.05,1024.14],fov:48,width:58},
  struka:{name:'Ulica Josipa Štruka',park:{x:711.83,z:1894.71,yaw:.64},at:[717.56,2.77,1900.82],to:[687.63,2.36,1857.16],fov:44,width:68},
  breze:{name:'Kod Bujanića',park:{x:818.48,z:1724.76,yaw:.675},at:[812.17,3.19,1719.18],to:[785.36,2.38,1698.8],fov:51.24,width:67},
  point:{name:'Bistro POINT',park:{x:423.78,z:1006.52,yaw:-.134},at:[426.7,1.6,1008.1],to:[437,1.93,1003.6],fov:59,width:85},
  leskovara:{name:'Ulica Janka Leskovara',park:{x:423.81,z:1011.42,yaw:-.134},at:[420.86,4.25,1024.02],to:[433.68,1.55,985.58],fov:47,width:58},
  // Survey 078 looks across the lane at 238°. Park just short of the
  // camera in the southbound lane so the track and fence stay visible.
  balkon:{name:'Kuća s balkonom · Janka Leskovara',park:{x:355.53,z:755.96,yaw:-2.815},at:[360.78,2.5,760.16],to:[346.12,3.073,769.37],fov:51.24,width:63},
  gupca:{name:'Ulica Matije Gupca',park:{x:480.4,z:965.75,yaw:-1.146},at:[469.95,3.32,969.06],to:[501,1.56,949.3],fov:47,width:58},
  belosevic:{name:'Ulica Stjepana Beloševića',park:{x:283.98,z:1953.48,yaw:1.019},at:[293.53,3.68,1959.31],to:[265,1.39,1944],fov:46,width:56},
  gorica:{name:'Dvorac Gorica',park:{x:735.66,z:549.63,yaw:-2.27},at:[745,12.54,540.86],to:[731,6.74,559.03],fov:51,width:70},
  goricka:{name:'Gorička ulica',park:{x:492.66,z:574.41,yaw:-.92},at:[482.57,3.55,578.15],to:[514,1.2,559],fov:51,width:50},
  vinogradi:{name:'Vinogradi',park:{x:1101.42,z:667.22,yaw:-1.144},at:[1091.08,4.1,672.79],to:[1131.26,1.3,652.65],fov:47,width:52},
  nosnja:{name:'Pregradska nošnja',z:1.75},
  church:{name:'Župna crkva',z:-.75,at:[-5,1.68,6],to:[-60,17.35,-31],fov:39,width:41},
  portal:{name:'Glavni ulaz u crkvu',z:-.75,at:[-68.97,1.72,-35.62],to:[-70.19,2.58,-43.62],fov:42,width:40},
  bocni:{name:'Bočni ulaz u crkvu',park:{x:-47.56,z:-62.3,yaw:.354},at:[-59.51,1.61,-55.98],to:[-66.07,1.81,-55.36],fov:45,width:43},
  keglevica:{name:'Ulica grofova Keglevića',park:{x:-108.78,z:-96.84,yaw:-.107},at:[-108.53,2.38,-96.61],to:[-106.9,.87,-119.63],fov:47,width:58},
  dvor:{name:'Župni dvor',park:{x:-47.56,z:-62.3,yaw:.354},at:[-47.46,2.52,-61.97],to:[-73.52,-3.39,-131.6],fov:40,width:46},
  fountain:{name:'Fontana',z:4.7,at:[-15.15,1.72,3.64],to:[-24.5,3.82,-1.5],fov:61,width:61},
  museum:{name:'Muzej i knjižnica',z:31,at:[.72,1.78,49.5],to:[-23.54,6.17,35.6],fov:54,width:56},
  kavana:{name:'Gradska kavana',park:{x:-48,z:49.95,yaw:1.36},at:[-58,2,17],to:[-43,2,29],fov:46,width:62},
  uprava:{name:'Gradska uprava',park:{x:-87.28,z:34.1,yaw:-.168},at:[-89.12,2.55,35.05],to:[-104,3.8,31.35],fov:49,width:65},
  kiosk:{name:'Kiosk Tisak',z:49.83,at:[-6.46,1.61,64.11],to:[2.64,1.37,58.4],fov:39,width:43},
  tuskana:{name:'Ulica Josipa Karla Tuškana',park:centreTour.pose(0),at:[-83.11,3.51,5.22],to:[-90.08,1.58,44.82],fov:51,width:56},
  kolara:{name:'Ulica Josipa Kolara',park:centreTour.pose(centreTour.kolaraEntry),at:[-115.46,3.02,200.94],to:[-77.4,1.88,207.02],fov:50,width:53},
  radic:{name:'Radićeva ulica',z:140,sign:-1,at:[roadX(148)+1.98,2.79,148],to:[roadX(116)+1.8,1.44,116],fov:55,width:38},
  inn:{name:'Pregračanka',z:160,at:[-30,2.06,163.51],to:[-43.13,1.95,181.16],fov:45,width:54},
  pharmacy:{name:'Ljekarna i Niskogradnja',z:154,at:[-39.94,3.98,157],to:[-24.71,6.34,186.71],fov:45,width:58},
  fork:{name:'Radićeva i Gajeva',near:[-56,391],at:[-56.31,3.53,383.62],to:[-52.14,1.66,420.84],fov:53,width:51},
  bridge:{name:'Most u Gajevoj',near:[21.24,556.85],at:[15.51,3.31,551.95],to:[52.44,2.13,570.75],fov:52,width:48},
  gaj:{name:'Gajeva ulica',near:[80,587],at:[74.66,2.74,584.19],to:[112.32,2.24,597.05],fov:54,width:48},
  alcaffe:{name:'ALcaffe',near:[139.99,603.47],at:[142.45,1.22,586.03],to:[145.75,1.21,575.82],fov:46,width:70},
  vrtic:{name:'Dječji vrtić Naša radost',park:{x:122.98,z:526.12,yaw:-.027},at:[125.24,3.01,530],to:[111.37,1.71,496.54],fov:48,width:56},
  park:{name:'Kuna park i školska ulica',park:{x:148.53,z:412.88,yaw:2.08},at:[155.95,4.76,408.89],to:[118.53,1.76,429.38],fov:54,width:58},
  station:{name:'Autobusni kolodvor',near:[214.93,596.62],at:[208.45,4.52,598.44],to:[240.43,3.71,564.27],fov:54,width:64},
  circle:{name:'Kružni tok',near:[302.99,584.77],at:[298.01,5.13,585.14],to:[323.4,1.17,580.81],fov:49,width:47},
  kun:{name:'Kunovićeva ulica',near:[307.1,474.5],at:[310.65,3.38,480.74],to:[289.36,1.61,442.83],fov:53,width:47},
  school:{name:'Osnovna škola',near:[232.12,325.96],at:[235.46,3.47,333.04],to:[208,1.42,284.91],fov:58,width:52},
  cemetery:{name:'Gradsko groblje',near:[190.41,67.85],at:[192.72,3.51,74.44],to:[189.91,2.77,39.58],fov:56,width:56},
  obrtnicka:{name:'Obrtnička ulica',near:[153,6],at:[159.78,3.14,4.57],to:[119.48,1.79,11.44],fov:51,width:45},
  vatrogasni:{name:'Vatrogasni dom',park:{x:-142.81,z:227.8,yaw:1.019},at:[-153.2,12.4,228.34],to:[-135.66,1.15,219.45],fov:55,width:68},
  lenart:{name:'Pod Lenartom',park:{x:-189.3,z:156.1,yaw:.147},at:[-187.41,2.63,164.32],to:[-193.2,1.49,134.29],fov:48,width:68},
  dom:{name:'Lovački dom Kuna',z:startZ,at:[-226.48,1.76,29.24],to:[-232.78,2.52,18.48],fov:44,width:57},
  aerial:{name:'Pogled iz zraka',z:startZ,at:[5,79,72],to:[-39,1.9,3],fov:59,width:53}
};

export function viewPose(shot) {
  const p=parkingPose(shot.z,shot.sign);
  if(shot.park)Object.assign(p,shot.park);
  else if(shot.near)Object.assign(p,tourPose(station(...shot.near)));
  return p;
}

function squareView(aspect,streetLevel) {
  // Stand just inside the planter line to frame the church and wreath
  // through the Advent gate. Leave the starting bay and drive pose alone.
  if(document.body.dataset.christmas==='on')return {
    at:[-2.81,1.835,18.55],yaw:.824,pitch:.032,
    fov:clamp(byWidth(52,aspect),63,98)
  };
  if(streetLevel)return {
    at:[-1.6,2.1,19.05],yaw:1.021,pitch:.158,
    fov:clamp(byWidth(53,aspect),59,98)
  };
  if(aspect<1.12)return {
    at:[37,35,68],yaw:.938,pitch:-.29,
    fov:clamp(byWidth(52.5,aspect),77,113)
  };
  const narrow=innerHeight<510&&aspect>1.55;
  return {at:[10.41,narrow?3.14:3.71,16.3],yaw:1.496,pitch:narrow?.106:.052,
    fov:clamp(byWidth(102.6,aspect),narrow?68:63,97)};
}

function pose(id,aspect,streetLevel) {
  if(id==='square')return squareView(aspect,streetLevel);
  // A tighter view north from the same parking spot shows the bells
  // between the courthouse and bus bay, even on a portrait screen.
  const {at,to,fov,width}=id==='radic'&&document.body.dataset.christmas==='on'
    ?{at:[roadX(139)+.91,2.52,139],to:[roadX(95),2.73,95],fov:23,width:26}:views[id];
  const dx=to[0]-at[0],dz=to[2]-at[2];
  const dy=to[1]+elevation(to[0],to[2])-at[1]-elevation(at[0],at[2]);
  return {at,yaw:Math.atan2(-dx,-dz),pitch:Math.atan2(dy,Math.hypot(dx,dz)),
    fov:clamp(Math.max(fov,byWidth(width,aspect)),fov,108)};
}

// Clip the chase arm to the nearest wall, not just the end point. This matters
// on tight turns and when the driver orbits the car next to a storefront.
// Each wall is the four numbers of its two ends, and each 32 m cell names
// its walls by number in one table: 16,000 walls as objects, a list for
// every cell and the map to find it took a phone about 2.5 MB.
const cell=x=>Math.floor(x/32);
const rings=footprints.concat(northFootprints,sopotFootprints,easternFootprints,jugFootprints,churchObstacles);
const walls=new Float64Array(rings.reduce((sum,ring)=>sum+ring.length,0)*4);
// The chase arm is under 8.1 m long. Include that margin in the index
// once so orbiting the vehicle tests only walls within the current cell.
const wallCells=(()=>{
  const spans=new Int32Array(walls.length);
  let at=0;
  for(const ring of rings)for(const [i,[x,z]] of ring.entries()){
    const [a,b]=ring[(i+1)%ring.length];
    walls.set([x,z,a,b],at);
    spans.set([cell(Math.min(x,a)-9),cell(Math.max(x,a)+9),cell(Math.min(z,b)-9),cell(Math.max(z,b)+9)],at);
    at+=4;
  }
  return new TileTable(spans);
})();
// For the tests: the walls and those of the cell under a point.
export const wallRows={walls,cell:(x,z)=>wallCells.items(cell(x),cell(z))};
export function armLength(p,yaw,arm) {
  const x=sin(yaw),z=cos(yaw),full=arm;
  const here=wallCells.tile(cell(p.x),cell(p.z));
  if(here<0)return arm;
  const {starts,list}=wallCells;
  for(let k=starts[here],end=starts[here+1];k<end;k++){
    const w=list[k]*4,wx=walls[w],wz=walls[w+1],a=walls[w+2],b=walls[w+3];
    const r=arm+.69;
    if(Math.min(wx,a)>p.x+r||Math.max(wx,a)<p.x-r||Math.min(wz,b)>p.z+r||Math.max(wz,b)<p.z-r)continue;
    // The centre ray can miss a corner by a centimetre on one frame and
    // hit it on the next. Start folding in as the corner approaches the
    // line of sight. Each corner starts exactly one wall in a closed ring.
    const dx=wx-p.x,dz=wz-p.z;
    const along=dx*x+dz*z,side=dx*z-dz*x;
    if(along<r&&Math.abs(side)<along*.44){
      arm=Math.min(arm,mix(Math.max(1.38,along-.69),full,smooth(0,.44,Math.abs(side)/along)));
    }
    const wdx=a-wx,wdz=b-wz;
    const den=x*wdz-z*wdx;
    if(Math.abs(den)<1e-5)continue;
    const u=side/den;
    if(u<0||u>1)continue;
    const d=(dx*wdz-dz*wdx)/den;
    if(d>0)arm=Math.min(arm,Math.max(1.38,d-.69));
  }
  return arm;
}

export function createRig(car,streetLevel=false) {
  const camera=new T.PerspectiveCamera(65,1,.164,horizonFar);
  camera.rotation.order='YXZ';
  const state={spot:'square',mode:'chase',pan:0,tilt:0,zoom:1,held:false,behind:false};
  const aim=new T.Vector3(),eye=new T.Vector3(),from=eye.clone(),fromRotation=new T.Quaternion();
  const fly=flightCamera();
  const landing={position:new T.Vector3(),focal:0};
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let heading=0,fromFov=64,transition=0,elapsed=0,delay=0,motion=0;
  let reach,lookingBack;

  function recenter() {
    state.pan=state.tilt=0;
    state.zoom=1;
    state.held=false;
    state.behind=false;
    delay=0;
  }
  function show(spot) {
    recenter();transition=0;
    reach=undefined;
    state.flight=null;
    camera.userData.flightLanding=null;
    state.spot=spot;
    state.mode='chase';
  }
  function drive(p) {
    if(!state.spot)return;
    const intro=state.spot==='square'&&camera.aspect>=1.12;
    heading=p.yaw;
    show(null);
    if(!intro||reduced.matches)return;
    from.copy(camera.position);fromRotation.copy(camera.quaternion);fromFov=camera.fov;
    elapsed=0;transition=.84;
  }
  function select(mode,p) {
    show(null);
    heading=p.yaw;
    state.mode=mode;
  }
  function flyover(p){
    select('chase',p);
    state.flight=0;
  }
  function cycle(p) {
    select(state.spot?'chase':modes[(modes.indexOf(state.mode)+1)%modes.length],p);
    return modeNames[state.mode];
  }
  function drag(x,y) {
    const sensitivity=camera.fov*degree/Math.max(220,innerHeight);
    // The point under the finger follows it. When the camera orbits the car or
    // the couple, that takes the opposite turn to looking around from one place.
    const orbits=state.spot?state.spot==='fico'||state.spot==='nosnja':state.mode==='chase';
    state.pan=radians(state.pan+(orbits?-x:x)*sensitivity);
    state.tilt=clamp(state.tilt+y*sensitivity,-1.03,1.07);
    delay=1.18;
  }
  function update(p,dt,time=0) {
    const {mode,spot,held,behind}=state;
    const a=camera.aspect;
    // Bring the road edges closer at speed. Filter the lens change so a
    // sudden loss of speed on a cushion doesn't jerk the camera back.
    const target=spot||reduced.matches?0:smooth(1.5,topSpeed,Math.abs(p.speed))+.9*smooth(topSpeed,turboSpeed,Math.abs(p.speed));
    motion=dt&&Math.abs(target-motion)>.0001?ease(motion,target,4.2,dt):target;
    if(!spot&&!held&&Math.abs(p.speed)>.025){
      delay=Math.max(0,delay-dt);
      if(!delay){
        state.pan=ease(state.pan,0,4.4,dt);
        state.tilt=ease(state.tilt,0,4.4,dt);
      }
    }
    const pan=behind?PI:state.pan,tilt=state.tilt;
    let fov,pitch,yaw,roll=0,near=.16,zoom=state.zoom;
    if(spot==='nosnja'){
      const couple=walkTogether(time);
      // A parallel travelling shot, kept on the open paving during turns.
      const level=elevation(couple.x,couple.z)+.117;
      const bearing=.785+.10*sin(time*.27);
      const arm=3.65;
      eye.set(couple.x+sin(bearing)*arm,level+1.29,couple.z+cos(bearing)*arm);
      yaw=bearing+pan;
      pitch=-.081+tilt;
      fov=clamp(byWidth(35.1,a),39.7,79);
    }else if(spot==='fico'){
      const elevationAngle=clamp(tilt,-.98,.125);
      const bearing=.657+pan,radius=4.91,arm=radius*cos(elevationAngle);
      const x=p.x+sin(bearing)*arm,z=p.z+cos(bearing)*arm;
      eye.set(x,elevation(x,z)+.92-radius*sin(elevationAngle),z);
      yaw=.671+pan;
      pitch=.118*Math.min(1,a)+elevationAngle;
      fov=clamp(byWidth(52,a),innerHeight<480?52:49.6,108);
      // The wide view includes the church spires. As the driver zooms in,
      // bring the centre of the frame down to the car, even on a slope.
      if(zoom<1&&p.vehicle!=='tractor'){
        const close=clamp((1-zoom)/.52);
        const side=sin(bearing-p.yaw),along=cos(bearing-p.yaw)*cos(elevationAngle);
        // The nearer bumper fills more of the view as we orbit the car.
        const nose=atan(-1.51*side/(radius+1.51*along));
        const tail=atan(1.73*side/(radius-1.73*along));
        yaw=mix(yaw,bearing+(nose+tail)*.5,close);
        pitch=mix(pitch,atan((car.root.position.y+.59-eye.y)/(arm-.55*cos(elevationAngle))),close);
        const fit=Math.max(byWidth(28+17*Math.abs(side),a),24+17*Math.max(0,-sin(elevationAngle)));
        zoom=mix(1,fit/fov,close);
      }
    }else if(spot){
      const shot=pose(spot,a,streetLevel);
      const [x,y,z]=shot.at;
      eye.set(x,y+elevation(x,z),z);
      yaw=shot.yaw+pan;
      pitch=shot.pitch+tilt;
      fov=shot.fov;
    }else if(mode==='chase') {
      heading+=radians(p.yaw-heading)*(1-Math.exp(-dt*8.6));
      yaw=heading+pan;
      const limit=armLength(p,yaw,6.34+clamp(1.12-a,0,.8)*2.1-.22*motion);
      // Follow a closing gap at least as fast as the car, but soften a
      // sudden change from panning over a corner. Ease back out through
      // gaps between buildings. Explicit view changes start at rest.
      if(!dt||reach==null||behind!==lookingBack)reach=limit;
      else{
        const step=(8+Math.abs(p.speed))*dt;
        const next=limit>reach+.001?ease(reach,limit,4.7,dt):limit;
        reach=clamp(next,reach-step,reach+step);
      }
      lookingBack=behind;
      const arm=reach-.6*smooth(4.6,1.38,reach);
      const x=p.x+sin(yaw)*arm,z=p.z+cos(yaw)*arm;
      // Ignore small movements of the suspension on ordinary roads. On a
      // raised deck the wheels can be metres above the surveyed hillside.
      const wheels=car.root.position.y,survey=standing(p,wheels);
      const level=mix(survey,wheels,smooth(.13,.5,Math.abs(wheels-survey)));
      const clearance=1.58+Math.max(level,overWater(x,z),p.contact?.ground?.(x,z)?.height??-Infinity);
      // Trade horizontal distance for height when backing against a wall.
      // At minimum reach even the rear axle is behind the lens in plan.
      // Keep the car below centre and enough road in view to steer away.
      const tight=smooth(6.1,1.38,arm);
      const h=mix(2.743+smooth(.4,1.6,a)*.24-.38*motion,6.05,tight);
      eye.set(x,Math.max(clearance,level+h+tilt*arm*.42),z);
      const road=Math.atan2(level+.664-eye.y,arm+6)+.165*(1-smooth(.5,.9,a));
      const body=Math.atan2(level+.76-eye.y,arm)+.17;
      const frame=Math.max(smooth(6.1,3.8,arm),smooth(3.35,5.25,clearance-level));
      pitch=mix(road,body,frame);
      // Keep enough depth precision for prints and glazing down the street.
      near=.48;
      fov=clamp(56.3+(1.6-a)*17,53,79)+5.5*motion;
      fov=mix(fov,clamp(71+(1.42-a)*23,71,98),smooth(6.1,2.85,arm));
      // On a steep climb the rear wheels sit well below the car's centre.
      // Reserve space below the nearer end, then apply the driver's drag.
      const straight=cos(yaw-p.yaw),across=sin(yaw-p.yaw);
      const drop=1.65*sin(car.root.rotation.x)*straight-.8*sin(car.root.rotation.z)*across;
      const edge=arm-1.65*Math.abs(straight)-.8*Math.abs(across);
      const bottom=Math.atan2(wheels+.1-drop-eye.y,edge);
      pitch=Math.min(pitch,bottom+atan(.87*tan(fov*degree*.5)))+tilt*mix(.73,.34,frame);
      const through=churchChase(p,yaw,tilt,a,wheels,arm);
      if(through){
        const w=through.weight;
        eye.lerp(aim.set(through.x,through.y,through.z),w);
        yaw+=radians(through.yaw-yaw)*w;
        pitch=mix(pitch,through.pitch,w);
        fov=mix(fov,through.fov,w);
        near=mix(near,.126,w);
      }
    }else {
      const cockpit=mode==='cockpit';
      if(cockpit)eye.copy(car.eye);
      else eye.set(-.24,1.54,-1.39);
      car.root.localToWorld(eye);
      yaw=p.yaw+(cockpit&&!behind?clamp(pan,-1.55,1.55):pan);
      pitch=(cockpit?-.104:-.039)+tilt+car.root.rotation.x;
      roll=car.root.rotation.z*.59;
      // Nothing in the Fićo's cabin comes within .21 m of the driver's eye.
      near=cockpit?(p.vehicle==='tractor'?.034:.08):.3;
      fov=clamp((cockpit?60:57)+(1.67-a)*17.5,54,86)+(cockpit?3:4.5)*motion;
    }
    if(state.flight!=null){
      state.flight+=dt;
      if(state.flight>=flightLength){
        state.flight=null;
        camera.userData.flightLanding=null;
      }else{
        // Use the same parking rows from the opening view to the chase camera.
        // The unmodified chase pose is also the endpoint used by flightCamera.
        landing.position.copy(eye);
        landing.focal=1/tan(fov*degree*.5);
        camera.userData.flightLanding=landing;
        const shot=fly(state.flight,a,eye,yaw,pitch,fov);
        eye.set(shot.x,shot.y,shot.z);
        yaw=shot.yaw;pitch=shot.pitch;roll=shot.roll;fov=shot.fov;
      }
    }
    // At altitude the first metres in front of the camera are empty.
    // Reclaim that depth precision for the closely spaced glazing and
    // plaster across the valley, tapering back before reaching the lamps.
    if(state.flight!=null||spot==='aerial'||spot==='square'||spot==='kop'||spot==='kostelgrad'){
      const clearance=eye.y-elevation(eye.x,eye.z);
      near+=6.5*smooth(4.5,23,clearance);
    }
    fov=clamp(fov*zoom,23,113);
    camera.position.copy(eye);
    camera.rotation.set(clamp(pitch,-1.51,1.42),yaw,roll,'YXZ');
    if(transition) {
      elapsed+=dt;
      const w=smooth(0,transition,elapsed);
      camera.position.lerpVectors(from,eye,w);
      camera.quaternion.slerp(fromRotation,1-w);
      fov=mix(fromFov,fov,w);
      if(w>=1)transition=0;
    }
    if(camera.near!==near||camera.fov!==fov){
      camera.near=near;
      camera.fov=fov;
      camera.updateProjectionMatrix();
    }
  }
  return {state,camera,drag,update,show,drive,cycle,select,recenter,flyover,
    // Whether this view circles the car, where a house or a tree can hide it.
    get orbiting(){return state.flight==null&&(state.spot?state.spot==='fico':state.mode==='chase');}};
}

// A shared wide rear frustum supplies the centre and two side mirrors. The
// three surfaces sample different subrectangles of this horizontally flipped view.
export function makeMirrors(renderer,scene,car,compact) {
  const rear=new T.PerspectiveCamera(42,3.35,.17,485);
  const target=new T.WebGLRenderTarget(compact?402:644,compact?120:192);
  target.texture.generateMipmaps=false;
  const set=(surface,l,r,b,t)=>{
    const uv=surface.geometry.getAttribute('uv');
    for(let i=0;i<uv.count;i++)uv.setXY(i,mix(r,l,uv.getX(i)),mix(b,t,uv.getY(i)));
    uv.needsUpdate=true;
    surface.material.map=target.texture;
    surface.material.color.setRGB(.86,.91,.94);
    surface.material.needsUpdate=true;
  };
  set(car.mirrorGlass,.215,.785,.3,.76);
  car.sideMirrorGlass.forEach((s,i)=>set(s,i?.01:.666,i?.334:.99,.08,.88));
  let last=-2,x=Infinity,z=Infinity,yaw=0;
  return (p,time,force=false,movingScenery=false)=>{
    if(!force){
      const age=time-last;
      if(age<(compact?.18:.10))return;
      const moved=(p.x-x)**2+(p.z-z)**2>=(compact?.88:.54)**2;
      const turned=Math.abs(radians(p.yaw-yaw))>.018;
      // Reuse recent mirror pixels while the car creeps on a straight road.
      // Moving scenery still gets a refresh when stopped.
      if(!moved&&!turned&&age<(p.speed||movingScenery?(compact?.38:.23):1.4))return;
    }
    last=time;
    x=p.x;z=p.z;yaw=p.yaw;
    rear.position.set(0,1.21,1.65);
    car.root.localToWorld(rear.position);
    rear.rotation.set(-.07-car.root.rotation.x,p.yaw+PI,0,'YXZ');
    car.root.visible=false;
    const shadowUpdate=renderer.shadowMap.needsUpdate;
    renderer.shadowMap.needsUpdate=false;
    renderer.setRenderTarget(target);
    try{renderer.render(scene,rear);}
    finally{
      renderer.setRenderTarget(null);
      renderer.shadowMap.needsUpdate=shadowUpdate;
      car.root.visible=true;
    }
  };
}
