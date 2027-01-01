import {localViews,localWalls,cameraEdges} from '../src/route-data.js';
import {flightCamera,flightLength} from './flight.js';
const horizonFar=3200;
import * as T from 'three';
import {clamp,elevation,mix,smooth} from './site.js';
import {ease,radians,parkingPose} from './driving.js';
import {station,tourPose,topSpeed,turboSpeed} from './tour.js';
import {TileTable} from './tile-table.js';

const {sin,cos,PI,atan,tan}=Math;
const degree=PI/180;
const byWidth=(angle,aspect)=>2*atan(tan(angle*degree*.5)/aspect)/degree;
const modes=['chase','road','cockpit'];
export const modeNames={chase:'Iza vozila',road:'Pogled na cestu',cockpit:'Za upravljačem'};

export const views=localViews;

export function viewPose(shot) {
  const p=parkingPose(shot.z,shot.sign);
  if(shot.park)Object.assign(p,shot.park);
  else if(shot.near)Object.assign(p,tourPose(station(...shot.near)));
  return p;
}

function pose(id,aspect){
  const {at,to,fov,width}=views[id];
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
let wallCells,walls,indexed=-1;
function indexWalls(){
  const edges=localWalls.flatMap(ring=>ring.map((p,i)=>[...p,...ring[(i+1)%ring.length]])).concat(cameraEdges);
  walls=new Float64Array(edges.length*4);
  const spans=new Int32Array(walls.length);
  for(const [i,edge] of edges.entries()){
    const [x,z,a,b]=edge;
    walls.set(edge,i*4);
    spans.set([cell(Math.min(x,a)-9),cell(Math.max(x,a)+9),cell(Math.min(z,b)-9),cell(Math.max(z,b)+9)],i*4);
  }
  wallCells=new TileTable(spans);
  indexed=cameraEdges.length;
}
export function armLength(p,yaw,arm){
  if(indexed!==cameraEdges.length)indexWalls();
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
  const eye=new T.Vector3(),from=eye.clone(),fromRotation=new T.Quaternion();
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
    const intro=['polaziste','square'].includes(state.spot)&&camera.aspect>=1.12;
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
    if(spot==='fico'){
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
      const wheels=car.root.position.y,survey=elevation(p.x,p.z);
      const level=mix(survey,wheels,smooth(.13,.5,Math.abs(wheels-survey)));
      const clearance=1.58+Math.max(level,elevation(x,z),p.contact?.ground?.(x,z)?.height??-Infinity);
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
    if(state.flight!=null||spot==='aerial'||spot==='square'){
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
