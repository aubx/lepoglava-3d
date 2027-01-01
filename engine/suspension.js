import {clamp} from './site.js';
import {excessCushionSpeed,hitCushion,wheelPlay} from './wear.js';

export const axle=2.01;
export const tyreRadius=.266;
const track=1.16;
const stations=[[-track/2,-axle/2],[-track/2,axle/2],[track/2,-axle/2],[track/2,axle/2]];

// The entire mapped street is on land. Sample each wheel once without
// creating intermediate coordinate pairs or a second set of buoyancy data.
function sample(p,ground) {
  const c=Math.cos(p.yaw),s=Math.sin(p.yaw);
  const patches=new Array(4);
  let soft=0;
  for(let i=0;i<stations.length;i++){
    const u=stations[i][0],v=stations[i][1];
    const patch=ground(p.x+c*u+s*v,p.z-s*u+c*v);
    patches[i]=patch;
    soft+=Number(patch.soft);
  }
  p.soft=soft*.25;
  return patches;
}

export function wheelGrade(p){
  const [fl,bl,fr,br]=p.suspension;
  return (fl.surface+fr.surface-bl.surface-br.surface)/(2*axle);
}

// The open end of a bank or a bridge deck has no solid face of its own. No
// wheel or bumper climbs it in one step, so it stops the car like a wall. A
// wheel hanging over the edge may still come back up to the height of the rest,
// and a car that came down over it is not shut in below: it may go back up.
const outline=[...stations,...stations.map(([u,v])=>[u,1.55*Math.sign(v)])];
export function ledgeAhead(p,x,z,yaw) {
  const ground=p.contact?.ground;
  if(!ground||!p.suspension)return null;
  const c=Math.cos(yaw),s=Math.sin(yaw),cosNow=Math.cos(p.yaw),sinNow=Math.sin(p.yaw);
  if(p.ledge&&Math.hypot(p.x-p.ledge.x,p.z-p.ledge.z)>8)p.ledge=null;
  const reach=Math.max(p.ledge?.height??-Infinity,...p.suspension.map(ride=>ride.surface))+.6;
  for(const [localX,localZ] of outline){
    const u=x+c*localX+s*localZ,v=z-s*localX+c*localZ,{height,climbable}=ground(u,v);
    if(climbable||height<=reach||height-ground(p.x+cosNow*localX+sinNow*localZ,p.z-sinNow*localX+cosNow*localZ).height<=.6)continue;
    // Face the way out over the lower ground round this point.
    let nx=0,nz=0;
    for(let i=0;i<16;i++){
      const a=Math.sin(i*Math.PI/8),b=Math.cos(i*Math.PI/8);
      if(ground(u+.3*a,v+.3*b).height<=reach){nx+=a;nz+=b;}
    }
    if(Math.hypot(nx,nz)<.5){nx=p.x-x;nz=p.z-z;}
    const d=Math.hypot(nx,nz)||1;
    return {nx:nx/d,nz:nz/d,localX,localZ};
  }
  return null;
}

function reset(p,patches) {
  p.cushion=patches.find(patch=>patch.cushion)?.cushion??null;
  p.ledge=null;
  p.suspension=patches.map(({height,cushion,climbable})=>({
    hub:height,body:height,velocity:0,hubVelocity:0,surface:height,climbing:false,cushion,climbable
  }));
}

function strikePad(p,ride,pad,speed){
  // The rubber's leading edge kicks each tyre and its own spring. A fast
  // approach bottoms out the suspension and transmits a harder blow.
  const shock=.16*excessCushionSpeed(speed);
  ride.hubVelocity=Math.max(ride.hubVelocity,.23*speed+shock);
  ride.velocity+=.075*speed+shock;
  if(speed>1.4&&!p.thudCooldown){
    p.thud=Math.max(p.thud,.25*speed+shock);
    p.thudCooldown=.116;
  }
  if(p.cushion===pad)return;
  p.cushion=pad;
  hitCushion(p,speed);
  p.speed*=1-.0025*speed-.09*shock;
}

// Four spring / damper pairs integrated at the same <=10 ms steps as the
// steering. A tyre follows the ascending face, but cannot pull itself down
// over a crest. The sprung mass keeps moving after each axle clears the pad.
export function springStep(p,dt) {
  if(!p.contact?.ground)return;
  const patches=sample(p,p.contact.ground);
  if(!p.suspension)reset(p,patches);
  // For a moment the pad is entirely between the axles. Rearm only once
  // all four wheel stations have cleared the row, even if we stop on it.
  if(p.cushion){
    const {x,z,dx,dz}=p.cushion,u=p.x-x,v=p.z-z;
    if(Math.abs(u*dx+v*dz)>1.65||Math.abs(u*dz-v*dx)>4)p.cushion=null;
  }
  const speed=Math.abs(p.speed);
  p.thudCooldown=Math.max(0,(p.thudCooldown||0)-dt);
  for(let i=0;i<4;i++){
    const ride=p.suspension[i],{height:surface,climbable}=patches[i];
    const step=surface-ride.surface;
    const rise=step/dt;
    if(step<-.6&&!ride.climbable)p.ledge={x:p.x,z:p.z,height:Math.max(ride.surface,p.ledge?.height??-Infinity)};
    ride.surface=surface;
    ride.climbable=climbable;
    const rear=i%2;
    const load=clamp(30+207*(ride.hub-ride.body),12,79);
    const free=ride.hub+ride.hubVelocity*dt-load*dt*dt*.5;
    const hub=Math.max(surface,free);
    const relative=clamp((hub-ride.hub)/dt-ride.velocity,-3.3,3.3);
    const compression=hub-ride.body;
    const thrust=(rear?109:123)*compression+(relative>=0?9.8:7.1)*relative;
    const acceleration=clamp(thrust,-9.81,30);
    ride.velocity+=acceleration*dt;
    ride.body+=ride.velocity*dt;
    // The rebound stop limits relative extension. On a drop the tyre
    // stays attached to the car until the road catches up with it.
    ride.body=clamp(ride.body,hub-.088,hub+.105);
    // The short stair noses throw a moving wheel up. Bound takeoff by
    // approach speed so a slow crawl does not give a full-speed hop.
    const launch=patches[i].stair&&step>.09?Math.min(4.6,speed*.56):1.98;
    ride.hubVelocity=free>surface?ride.hubVelocity-load*dt:clamp(rise,-3,launch);
    ride.hub=hub;
    const pad=patches[i].cushion;
    if(pad&&pad!==ride.cushion&&hub===surface){
      strikePad(p,ride,pad,speed);
      ride.cushion=pad;
    }else if(!pad)ride.cushion=null;
    if(!pad&&!p.thudCooldown&&!ride.climbing&&relative>.57&&speed>2.35){
      p.thud=clamp(relative*.27,.15,.78);
      p.thudCooldown=.116;
    }
    ride.climbing=relative>.17;
  }
}

// Fit the rigid passenger compartment to the four spring ends, then give
// each wheel its remaining travel in the local coordinates of the shell.
export function runningGear(p,ground) {
  if(!p.suspension)reset(p,sample(p,ground));
  const [fl,bl,fr,br]=p.suspension;
  let height=(fl.body+fr.body+bl.body+br.body)*.25;
  const pitch=Math.atan((fl.body+fr.body-bl.body-br.body)/(2*axle))+(p.pitch||0);
  let bank=Math.atan((fr.body+br.body-fl.body-bl.body)/(2*track))+(p.bank||0);
  const play=wheelPlay(p);
  if(play){
    // A loose rim shakes the body once per revolution. Resolve wheel travel
    // afterwards so the tyres still follow the road as the shell rocks.
    const angle=p.distance/tyreRadius,shake=play*clamp(Math.abs(p.speed)/9);
    height+=.011*shake*Math.sin(angle);
    bank+=.014*shake*Math.cos(angle);
  }
  const cp=Math.cos(pitch),sp=Math.sin(pitch),sb=Math.sin(bank);
  const wheels=stations.map(([u,v],i)=>
    clamp(p.suspension[i].hub-height-u*cp*sb+v*sp,-.104,.094));
  const contact=(fl.surface+fr.surface+bl.surface+br.surface)*.25;
  return {height,pitch,bank,wheels,contact};
}
