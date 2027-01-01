import {jugMainAt,jugStreet} from './jug-grade.js';
import {churchDeck,fromGate,gateClearance} from './vinagora-church-site.js';
import {mainSopot} from './sopot-road.js';
import {plemenscina} from './plemenscina-road.js';
import {plemenscinaSurvey} from './plemenscina-grade.js';
import {hallRoad} from './kostel-side-k2.js';
import {mainKostel} from './kostel-road.js';
import {clamp, driveRoads, elevation, mix, roadX, smooth} from './site.js';
import {TileTable} from './tile-table.js';

export const radians=a=>Math.atan2(Math.sin(a),Math.cos(a));
export const ease=(a,b,k,dt)=>mix(a,b,1-Math.exp(-k*dt));
import {startZ,briskPace,topSpeed,turboSpeed,primaryTour,schoolTour,centreTour} from './tour.js';
import {southernTour} from './panorama.js';
import {shadowRide} from './random-tour.js';
export {startZ};
import {axle,ledgeAhead,springStep} from './suspension.js';
import {comeAshore,helped,nearLake,paddle,wheelGrade} from './swimming.js';
import {bankDistance,islandDistance} from './gorica-shore.js';
export {axle};
import {broken,impactWear,scrapeWear,symptoms,wear} from './wear.js';
import {engineState,tourThrottle} from './engine.js';
export const farming=p=>p.vehicle==='tractor';
// The tractor is geared for the field: about 25 km/h forwards and a walking
// pace backwards.
const farmTop=7.4,farmReverse=2.6;
// Every stretch of road between two surveyed points is one row of five
// numbers: where it starts, its direction and its length. As objects the
// 24,000 stretches took a phone 2.3 MB, and the lists of them kept for each
// tile about as much again.
const row=5;
const stretches=driveRoads.reduce((sum,road)=>sum+Math.max(0,road.points.length-1),0);
const rows=new Float64Array(stretches*row),roadOf=new (driveRoads.length>65535?Uint32Array:Uint16Array)(stretches);
const widths=Float64Array.from(driveRoads,road=>road.width);
// Keep every segment that could come within 16 m of its road edge in a
// tile. A segment outside this list cannot beat a closer edge, even after
// the non-negative heading penalty. Retain source order for junction ties.
// tileStart says where each tile's stretches begin in tileRows.
const roadTileSize=32,edgeReach=16;
const tiles=(()=>{
  const spans=new Int32Array(stretches*4);
  let at=0;
  for(const [index,road] of driveRoads.entries())for(let i=1;i<road.points.length;i++,at++){
    const [a,b]=road.points[i-1],[x,z]=road.points[i];
    const d=Math.hypot(x-a,z-b);
    rows.set([a,b,(x-a)/d,(z-b)/d,d],at*row);
    roadOf[at]=index;
    const pad=road.width+edgeReach;
    spans.set([Math.floor((Math.min(a,x)-pad)/roadTileSize),Math.floor((Math.max(a,x)+pad)/roadTileSize),
      Math.floor((Math.min(b,z)-pad)/roadTileSize),Math.floor((Math.max(b,z)+pad)/roadTileSize)],at*4);
  }
  return new TileTable(spans);
})();
const tileStart=tiles.starts,tileRows=tiles.list;
// The tile under a point, or -1 where no road comes near.
function roadTile(x,z){
  const tile=tiles.tile(Math.floor(x/roadTileSize),Math.floor(z/roadTileSize));
  return tile>=0&&tileStart[tile]<tileStart[tile+1]?tile:-1;
}
// For the tests: the rows, the road of each and the stretches of each tile.
export const roadRows={rows,roadOf,widths,tileRows,
  tile:(x,z)=>tiles.items(Math.floor(x/roadTileSize),Math.floor(z/roadTileSize))};

// Work in the road's own tangent plane. The union of the carriageways lets
// the driver cross an intersection and turn into a different street.
export function nearestRoad(x,z,yaw=0) {
  const fx=-Math.sin(yaw),fz=-Math.cos(yaw),tile=roadTile(x,z);
  return (tile>=0?roadTangent(tileRows,tileStart[tile],tileStart[tile+1],x,z,fx,fz,edgeReach):undefined)??
    roadTangent(null,0,stretches,x,z,fx,fz,Infinity);
}
// The stretches named in list from one place to another, or every stretch
// in that range when there is no list.
function roadTangent(list,from,to,x,z,fx,fz,best){
  let tangent;
  for(let k=from;k<to;k++) {
    const seg=list?list[k]:k,i=seg*row,index=roadOf[seg];
    const a=rows[i],b=rows[i+1],dx=rows[i+2],dz=rows[i+3],d=rows[i+4],width=widths[index];
    const t=clamp((x-a)*dx+(z-b)*dz,0,d);
    const px=a+dx*t,pz=b+dz*t;
    // Most of the town is too far away to beat the best so far.
    const reach=best+width,sx=x-px,sz=z-pz;
    if(reach>0&&sx*sx+sz*sz>reach*reach)continue;
    const m=Math.hypot(sx,sz);
    const dot=dx*fx+dz*fz;
    const cost=m-width+(1-Math.abs(dot))*1.65;
    if(cost>=best)continue;
    const sign=dot<0?-1:1;
    best=cost;
    tangent={x:px,z:pz,dx:dx*sign,dz:dz*sign,width,index,
      heading:Math.atan2(-dx*sign,-dz*sign),lateral:sign*((z-pz)*dx-(x-px)*dz)};
  }
  return tangent;
}

function clearance(x,z) {
  const tile=roadTile(x,z);
  if(tile>=0){
    const best=edgeClearance(tileRows,tileStart[tile],tileStart[tile+1],x,z);
    if(best> -edgeReach)return best;
  }
  return edgeClearance(null,0,stretches,x,z);
}
function edgeClearance(list,from,to,x,z){
  let max=-Infinity;
  for(let k=from;k<to;k++){
    const seg=list?list[k]:k,i=seg*row;
    const a=rows[i],b=rows[i+1],dx=rows[i+2],dz=rows[i+3],d=rows[i+4],width=widths[roadOf[seg]];
    const t=clamp((x-a)*dx+(z-b)*dz,0,d);
    const dx1=x-a-dx*t,dz1=z-b-dz*t;
    max=Math.max(max,width-Math.sqrt(dx1*dx1+dz1*dz1));
  }
  return max;
}

// Three overlapping discs follow the actual car body, including both bumpers.
export function bodyClearance(x,z,yaw) {
  const dx=Math.sin(yaw)*0.98,dz=Math.cos(yaw)*0.98;
  return Math.min(clearance(x+dx,z+dz),clearance(x,z),clearance(x-dx,z-dz))-.716;
}

export function mainPose(z=startZ,sign=1) {
  const angle=Math.atan((roadX(z+2.6)-roadX(z-2.6))/5.2);
  return {x:roadX(z)-sign*1.72/Math.cos(angle),z,yaw:(sign>0 ? Math.PI:0)+angle};
}
export function parkingPose(z=startZ,sign=1){
  return {...mainPose(z,sign),speed:0,steer:0,distance:0,bank:0,pitch:0,brake:0,brakeSlip:0,lights:false,indicator:0,
    waiting:false,stopUntil:0,indicatorTurn:false,brakeDelay:0,recoil:0,impact:0,soft:0,guide:0,route:'',gear:1,suspension:null,ledge:null,cushion:null,thud:0,thudCooldown:0,
    lateralSpeed:0,drift:0,drivePower:0,boost:0,pace:1,resume:false,slowing:0,trim:0,trimRate:0,trimYaw:0,bog:0,slip:0,
    buoys:null,afloat:0,landing:0,splash:0};
}
// Apply the same clearance when restoring a parked car or backing out.
function bodyHit(p,x,z,yaw){
  return p.contact?.hit(x,z,yaw,farming(p)?0:gateClearance(x,z));
}
export function faceBack(p) {
  const road=nearestRoad(p.x,p.z,p.yaw);
  const x=road.x+road.dz*road.width*.46, z=road.z-road.dx*road.width*.46;
  const yaw=radians(road.heading+Math.PI);
  const target=bodyClearance(p.x,p.z,p.yaw)>=0&&!bodyHit(p,x,z,yaw)
    ?{x,z,yaw}:{x:p.x,z:p.z,yaw:radians(p.yaw+Math.PI)};
  Object.assign(p,parkingPose(),target,{lights:p.lights});
}
// Something solid can go up around a standing car, such as the Advent cabin
// on the square. It could never drive out, so move it to the nearest free place.
export function makeRoom(p) {
  const {yaw}=p;
  if(p.guide||!bodyHit(p,p.x,p.z,yaw))return;
  for(let reach=.5;reach<9;reach+=.5)for(let i=0;i<16;i++){
    const x=p.x+reach*Math.sin(i*Math.PI/8),z=p.z+reach*Math.cos(i*Math.PI/8);
    if(bodyHit(p,x,z,yaw))continue;
    Object.assign(p,{x,z,speed:0,lateralSpeed:0,suspension:null});
    return;
  }
}
export function streetName(p) {
  if(churchDeck(p.x,p.z)!=null&&fromGate(p.x,p.z)[0]>0)return 'Cinktor crkve u Vinagori';
  if(islandDistance(p.x,p.z)>0)return 'Otok ljubavi';
  if(bankDistance(p.x,p.z)<0)return 'Jezero Gorica';
  const {index,x,z}=nearestRoad(p.x,p.z,p.yaw);
  const road=driveRoads[index];
  if(road.districts){
    const hit=jugMainAt(x,z);
    if(hit?.road===road)return jugStreet(road,hit.s);
  }
  if(Math.hypot(p.x-x,p.z-z)>16){
    if(road.key)return road.name.split(' · ')[0];
    if(x< -683&&z>368)return 'Sopot';
    if(x< -169&&z>555)return 'Vrhi Pregradski';
    return 'Pregrada';
  }
  if(road===hallRoad){
    if(x>=1603.2||x>1300&&z> -3533.02)return 'Gornja Plemenšćina · Pl-11';
    if(x>60&&x<153&&z> -3478)return 'Sv. Štefan · K-2';
    if(x>740)return 'Novaki · K-2';
    if(x> -550)return 'Bregi Kostelski · K-2';
  }
  if(driveRoads[index].points===mainSopot&&x> -683)return 'Vrhi Pregradski · ŽC 2151';
  if(driveRoads[index].points===plemenscina){
    // Along the ridge the RPJ boundary runs down the road itself. Use
    // stable locality names rather than switching on every small bend.
    const {s}=plemenscinaSurvey(x,z);
    const place=s<879?'Bušin':s<1262?'Klenice':s<3131?'Donja Plemenšćina':s<4287?'Gornja Plemenšćina':'Vojsak';
    return place+' · ŽC2096';
  }
  const north=driveRoads[index].points===mainKostel;
  if((index===0||north)&&z>=-13&&z<56.6)return 'Trg Gospe Kunagorske';
  if(north&&z< -655)return x< -1115?'Kostelsko · DC206':'Kostel · DC206';
  return driveRoads[index].name;
}

function speedTowards(v,target,limit){
  return v+clamp(target-v,-limit,limit);
}

export function beginTour(p,route='loop',selected) {
  const guide=selected??(route==='south'?southernTour():route==='school'?schoolTour:
    route==='centre'||route==='kolara'?centreTour:primaryTour);
  const distance=route==='kolara'?centreTour.kolaraEntry:0;
  Object.assign(p,parkingPose(),guide.pose(distance),{guide,distance,route,lights:p.lights,choice:null,steered:0,picking:false,centring:false,veer:null,shadow:null,panoramaCheckAt:distance,panoramaObstacle:Infinity});
}

// Continue a guided route from a saved distance after the page reloads.
export function resumeTour(p,route,distance,selected) {
  beginTour(p,route,selected);
  p.distance=clamp(distance,p.distance,p.guide.length);
  Object.assign(p,p.guide.pose(p.distance));
  p.panoramaCheckAt=p.distance;
}

// A guided drive stays on its route while the driver sets the pace and
// the place in the lane. The brake slows the car and holds a full stop. The
// accelerator moves off again and adds speed for as long as it is held.
const trimReach=1;
function trimmedPose(guide,s,offset){
  const q=guide.pose(s);
  q.x+=Math.cos(q.yaw)*offset;q.z-=Math.sin(q.yaw)*offset;
  return q;
}
// The shifted car has to stay on the carriageway and clear of solid
// objects, both here and a little farther along the route. Keep a hand's
// width from the road edge wherever the lane itself has that much.
function trimFits(p,offset){
  const reach=Math.max(3,p.speed*1.2);
  for(const step of [0,.5,1]){
    const s=Math.min(p.guide.length,p.distance+reach*step);
    const lane=p.guide.pose(s),q=trimmedPose(p.guide,s,offset);
    if(bodyClearance(q.x,q.z,q.yaw)<Math.min(.15,bodyClearance(lane.x,lane.z,lane.yaw))-.02)return false;
    if(p.contact?.hit(q.x,q.z,q.yaw)&&!p.contact.hit(lane.x,lane.z,lane.yaw))return false;
  }
  return true;
}
// The ride that knows the junctions ahead: the random ride itself, or one
// that keeps level with a fixed route.
function scout(p){
  const {guide,distance}=p;
  if(guide.steer)return {path:guide,at:distance};
  const last=p.shadow;
  if(last?.guide===guide&&!last.path&&Math.abs(distance-last.distance)<15)return null;
  if(last?.guide===guide&&last.path){
    const here=guide.pose(distance),guess=last.at+distance-last.distance;
    let best=Infinity,at=guess;
    for(let s=Math.max(0,guess-3);s<=guess+3;s+=.25){
      const q=last.path.pose(s),d=Math.hypot(q.x-here.x,q.z-here.z);
      if(d<best){best=d;at=s;}
    }
    if(best<1.3&&Math.abs(radians(last.path.pose(at).yaw-here.yaw))<.35){
      Object.assign(last,{at,distance});
      return last;
    }
  }
  p.shadow={guide,distance,...shadowRide(guide,distance)};
  return p.shadow.path?p.shadow:null;
}
export function wayAhead(p){
  const ride=p.guide&&scout(p),next=ride?ride.path.ahead(ride.at,p.speed):null;
  if(!next||ride.path===p.guide||next.kept)return next;
  // The fixed route may drive past the street that leads to this junction.
  if(!next.reached)return null;
  // Otherwise it ends before the junction and takes none of its ways.
  for(const way of next.ways)way.planned=false;
  return next;
}
// Pick the way at the next junction. The drive goes on by itself from there.
// A fixed route that is left behind becomes a random one.
export function pickWay(p,side,exact=false){
  const ride=p.guide&&scout(p),before=ride&&p.guide.pose(p.distance);
  const choice=ride?ride.path.steer(ride.at,side,p.speed,exact):null;
  p.choice=choice??{missing:true,far:true,turn:side};
  if(!choice?.street)return false;
  p.centring=true;
  if(choice.kept)return true;
  if(p.guide!==ride.path)Object.assign(p,{guide:ride.path,distance:ride.at,route:'random',shadow:null});
  // The new path may bend or lie a little aside where the car stands. Keep
  // the car in place and take up the difference as it rolls.
  const after=p.guide.pose(p.distance),veer=p.veer;
  p.veer={x:before.x-after.x+(veer?.x??0),z:before.z-after.z+(veer?.z??0),yaw:radians(before.yaw-after.yaw)+(veer?.yaw??0)};
  // Look for obstacles along the new road ahead.
  p.panoramaCheckAt=p.distance;p.panoramaObstacle=Infinity;
  p.routeChange=(p.routeChange||0)+1;
  return true;
}
function assist(p,input,dt){
  const side=Math.abs(input.steer||0)>.6?Math.sign(input.steer):0;
  if(side!==p.steered)p.picking=!!side&&pickWay(p,side);
  p.steered=side;
  const slowing=input.stop?2:input.back>0?1:0;
  const turbo=!slowing&&input.turbo&&!farming(p)&&symptoms(p).top>=topSpeed&&(p.pace>0||input.forward>0);
  const throttle=slowing?0:turbo?1:input.forward||0;
  p.boost=slowing?0:speedTowards(p.boost??0,turbo?1:0,dt/1.5);
  p.slowing=slowing;
  if(slowing){
    p.resume=false;
    // Standing with the brake on is a full stop, also from walking pace. The
    // speedometer shows zero a little earlier. At a red light a tap on the
    // brake changes nothing.
    p.pace=p.speed>.3||p.waiting?Math.max(0,p.pace-dt*(slowing>1||p.pace>1?1.7:.7)):0;
  }else{
    if(throttle&&p.pace<1)p.resume=true;
    // A light touch of the brake is not a request to crawl.
    else if(!p.resume&&p.pace<.2)p.pace=0;
    if(p.resume){
      p.pace=Math.min(1,p.pace+dt*1.2);
      p.resume=p.pace<1;
    }else if(p.pace>=1)p.pace=speedTowards(p.pace,1+(briskPace-1)*Math.min(1,throttle),dt*.6);
  }
  // A press that picks a street leaves the car in the middle of its lane.
  const wheel=p.picking?0:clamp(input.steer||0,-1,1),sideways=Math.min(.6,.15*p.speed);
  p.trimRate=wheel*sideways;
  if(wheel)p.centring=false;
  if(p.centring)p.trimRate=-clamp(1.5*p.trim,-sideways,sideways);
  if(p.trim&&!trimFits(p,p.trim))p.trimRate=-Math.sign(p.trim)*Math.min(.9,.25*p.speed);
  else if(wheel&&wheel*p.trim>=0&&!trimFits(p,p.trim+Math.sign(wheel)*.1))p.trimRate=0;
}

// A fast, deliberate stop scrubs the tyres. The tractor reaches the same
// effect at a lower road speed with its larger, slower-turning tyres.
function brakeSlip(p,speed,deceleration){
  const farm=farming(p);
  return smooth(farm?1.8:3.3,farm?5.4:10,speed)*smooth(5.5,11,deceleration);
}

function tour(p,dt) {
  let target=p.guide.speed(p);
  if(p.looseWheels&&!farming(p))target=Math.min(target,symptoms(p).top);
  if(farming(p))target=Math.min(target,6.6);
  // The scene contact field is static. Probe each section once, using the
  // current stopping distance to keep at least 2 m clear of an obstacle.
  if(p.guide.panorama&&p.contact?.hit){
    const limit=Math.min(p.distance+Math.max(24,p.speed*p.speed/4+6),p.guide.length);
    while(p.panoramaCheckAt<=limit&&p.panoramaCheckAt<p.panoramaObstacle){
      const q=p.guide.pose(p.panoramaCheckAt);
      if(p.contact.hit(q.x,q.z,q.yaw))p.panoramaObstacle=p.panoramaCheckAt;
      p.panoramaCheckAt+=.25;
    }
    const gap=p.panoramaObstacle-p.distance-2;
    target=Math.min(target,Math.sqrt(Math.max(0,gap)*4));
    if(gap<=.05&&p.speed<.18){
      Object.assign(p,{guide:0,route:'',speed:0,brake:1,indicator:0,waiting:false});
      return 'panorama';
    }
  }
  const last=p.speed;
  // The route's own limits fall gently enough to follow. Brake harder when
  // a brisk car is caught well above one, as by a signal that changes.
  const hardStop=p.slowing>1;
  const pedalDeceleration=farming(p)?(hardStop?8.5:5.2):(hardStop?12:9)+2*smooth(topSpeed,turboSpeed,last);
  const braking=p.slowing?pedalDeceleration:last>1.12*target+.3?4.9:2.68;
  // During a long run-up the speed envelope can still be faster than
  // the car even as the driver reduces the pace. Brake on the first frame.
  if(p.slowing){
    target=0;
    p.brakeSlip=brakeSlip(p,last,pedalDeceleration);
  }
  p.speed=speedTowards(last,target,dt*(target>last?1.95+.85*clamp(p.pace-1):braking));
  // The driver can stop during acceleration before the pace reaches zero.
  // Hold as soon as the speedometer reads zero, until the driver adds gas.
  if(p.slowing&&p.speed*3.6<.5)p.speed=p.pace=0;
  p.brake=p.slowing?1:p.speed<last||p.waiting||!p.pace?.74:0;
  p.distance=Math.min(p.guide.length,p.distance+p.speed*dt);
  // Return to the lane before the route ends in its exact parking pose.
  const reach=trimReach*clamp((p.guide.length-p.distance-2)/12);
  const trim=clamp(p.trim+p.trimRate*dt,-reach,reach);
  p.trimYaw=ease(p.trimYaw,-Math.atan2((trim-p.trim)/dt,Math.max(1.5,p.speed)),6,dt);
  p.trim=trim;
  const next=trimmedPose(p.guide,p.distance,trim);
  next.yaw+=p.trimYaw;
  if(p.veer){
    const {veer}=p,turn=Math.exp(-p.speed*dt/1.2),drift=Math.exp(-p.speed*dt/5);
    veer.x*=drift;veer.z*=drift;veer.yaw*=turn;
    next.x+=veer.x;next.z+=veer.z;next.yaw+=veer.yaw;
    if(Math.abs(veer.x)+Math.abs(veer.z)+Math.abs(veer.yaw)<1e-4)p.veer=null;
  }
  const angularSpeed=radians(next.yaw-p.yaw)/dt;
  Object.assign(p,next);
  p.steer=ease(p.steer,-Math.atan(angularSpeed*axle/Math.max(.5,p.speed)),5,dt);
  if(p.guide.length-p.distance<.05) {
    if(p.guide.panorama){
      Object.assign(p,parkingPose(),p.guide.pose(p.guide.length),{lights:p.lights});
      return 'panorama';
    }
    if(p.guide===centreTour){
      Object.assign(p,parkingPose(),centreTour.pose(centreTour.length),{lights:p.lights});
      return 'centre';
    }
    Object.assign(p,parkingPose(),{lights:p.lights});
    return 'home';
  }
  return '';
}

function brushObstacles(p,x,z,yaw) {
  const tree=p.contact?.brush?.(p,x,z,yaw);
  const sign=p.contact?.signs?.strike(p,x,z,yaw);
  if(!tree&&!sign)return '';
  const speed=Math.abs(p.speed);
  // Young trees and signs give way, so they cost less than a solid wall.
  wear(p,.35*impactWear(speed));
  p.speed*=tree?.81:.90;
  p.impact=Math.min(3.2,speed*.48);
  return speed>.42?'sign':'';
}

function move(p,dt,input) {
  // A broken car ignores the driver and rolls to a stop.
  const dead=broken(p),{power,top}=symptoms(p),farm=farming(p);
  const throttle=dead?0:input.forward||0,reverse=dead?0:input.back||0,emergency=!dead&&!!input.stop;
  const wheel=dead?0:input.steer||0;
  // Shift with the accelerator lets a sound Fićo run to 120 km/h. Once it is
  // released the car slows back to its usual top speed instead of snapping to it.
  const turbo=!farm&&!!input.turbo&&throttle>0&&top>=topSpeed;
  const most=turbo?turboSpeed:Math.max(topSpeed,p.speed);
  p.recoil=Math.max(0,p.recoil-dt);
  // Lugged rear tyres bite into grass and snow that leave the Fićo's
  // road tyres spinning.
  const grip=farm?1-(p.wet||0)*.06-(p.depth||0)*.12:1-(p.wet||0)*.13-(p.depth||0)*.36-p.soft*.18;
  const bog=farm?0:p.bog||0;
  // How much of the car the lake carries, and how much a wet car is helped
  // up the bank after a swim.
  const water=p.afloat||0,before=p.speed,help=helped(p);
  const both=throttle>0&&reverse>0;
  // A straight two-pedal stop still brakes. Break rear traction only while
  // steering on the move, keeping it through brief countersteer transitions.
  const powerSlide=!farm&&both&&!emergency&&p.speed>1.2&&(Math.abs(wheel)>.05||p.drift>.18);
  p.drivePower=emergency?0:powerSlide?throttle:both?0:
    throttle&&p.speed>=-.02?throttle:reverse&&p.speed<=.02?reverse:0;
  const driftTarget=powerSlide ? smooth(1.2,3.8,p.speed)*smooth(.05,.6,Math.abs(wheel))*Math.min(throttle,reverse) : 0;
  p.drift=ease(p.drift||0,driftTarget,driftTarget>p.drift?4:2.8,dt);
  const opposing=throttle>0&&p.speed<-.02 || reverse>0&&p.speed>.02;
  const v=Math.abs(p.speed);
  const cornering=6.6*mix(1,grip,.55);
  const lock=Math.min(.59,Math.atan(cornering*axle/Math.max(1,v*v)));
  p.steer=ease(p.steer,wheel*lock,Math.abs(wheel)>.01?8.2:10.4,dt);
  const braking=dead||emergency||(!powerSlide&&(opposing||both));
  // A brief turbo input adds a little speed before full power comes in.
  p.boost=turbo&&!braking&&!powerSlide?Math.min(1,p.boost+dt/1.5):0;
  p.brake=braking?1:0;
  // The gearbox changes at the same road speeds as the engine note. For an
  // instant the clutch takes the drive away and the nose settles.
  // The tractor stays in one gear on the move.
  const cog=farm?1:engineState(p.speed,throttle,p.cog||1).gear;
  if(cog>(p.cog||1)&&cog>1&&throttle>0&&!braking)p.shift=.2;
  p.cog=cog;
  p.shift=Math.max(0,(p.shift||0)-dt);
  const clutch=1-.9*Math.sin(Math.PI*clamp(p.shift/.2));
  // Driven rear wheels on a slippery surface push the tail wide. Closing
  // the throttle in a bend moves weight off the rear engine's axle and
  // tightens the line for a moment.
  const drive=!braking&&p.gear>0&&p.speed>0?p.drivePower:0;
  const demand=Math.min(cornering,v*v*Math.abs(Math.tan(p.steer))/axle);
  p.load=ease(p.load||0,drive,4.6,dt);
  const loose=clamp((1-grip)*2.4)*drive*smooth(1.2,4,demand)*smooth(1.5,4,v);
  const tuck=Math.max(0,p.load-drive)*smooth(2.6,5.4,demand);
  if(braking) {
    const deceleration=dead?4:farm?(emergency?11.2:7.7):(emergency?13:9)+1.5*smooth(topSpeed,turboSpeed,v);
    if(!dead)p.brakeSlip=brakeSlip(p,v,deceleration);
    p.speed=speedTowards(p.speed,0,deceleration*dt*grip);
    if(opposing)p.brakeDelay=.26;
  } else if(powerSlide) {
    // Both pedals balance a little engine power against the brake. This can
    // sustain a slide but cannot start the car or accelerate it from rest.
    p.brake=1;
    p.brakeDelay=0;
    p.speed=speedTowards(p.speed,0,(.35+.035*v)*dt);
  } else {
    p.brakeDelay=Math.max(0,p.brakeDelay-dt);
    const dir=throttle>0?1:reverse>0?-1:0;
    if(dir && (dir===p.gear||p.brakeDelay===0)){
      p.gear=dir;
      // Dry turf lets the Fićo crawl even after the tyres start spinning.
      // Mud and snow absorb more of its drive. The tractor is governed.
      const softWetness=clamp((p.wet||0)+(p.depth||0));
      const bogTorqueLoss=dir>0?mix(.55,.86,softWetness):mix(.42,.62,softWetness);
      const roadPower=3.5*(1-.57*smooth(3,14,v));
      const boostPower=mix(5.8,4.2,smooth(topSpeed,turboSpeed,v));
      const motor=farm?(dir>0?throttle*2.9*(1-smooth(6.3,farmTop,v)):-reverse*1.9*(1-smooth(1.6,farmReverse,v)))
        :(dir>0?throttle*mix(roadPower,boostPower,p.boost)*clutch:-reverse*2.1)*(1-bogTorqueLoss*bog);
      const drag=farm?.05+.02*v:mix(.005,.002,p.boost)*v+p.soft*.28+bog*bog*mix(1.65,2.4,softWetness);
      let next=p.speed+dt*(motor*power*grip-drag*p.speed);
      // Fresh damage lowers the ceiling gradually instead of snapping to it.
      if(dir>0&&!turbo&&next>top)next=Math.max(top,p.speed-(v>topSpeed?4:1.5)*dt);
      p.speed=clamp(next,-4.9,most);
    }else{
      // Closing the tractor's throttle leaves it in gear against the engine.
      p.speed=speedTowards(p.speed,0,(farm?1.4:.72+.012*Math.min(v,topSpeed)**2+p.soft*1.6+bog*3)*dt);
      if(!dir)p.brakeDelay=0;
    }
  }
  // Afloat, the wheels only paddle, in whichever direction a pedal asks for.
  if(water)p.speed=mix(p.speed,paddle(before,power*(throttle*(turbo?2.7:1.55)-.62*reverse)*(emergency?0:1),dt),water);
  if(Math.abs(p.speed)>.12) {
    const dx=Math.sin(p.yaw),dz=Math.cos(p.yaw);
    // The stone court bridges a hollow in the hillside. Read the actual
    // wheel levels here, limiting the short stair runs to a low-gear grade.
    const slope=p.suspension&&churchDeck(p.x,p.z)!=null?clamp(wheelGrade(p,axle),-.177,.177):
      nearLake(p)?wheelGrade(p,axle)*(1-water):(elevation(p.x-dx,p.z-dz)-elevation(p.x+dx,p.z+dz))*.5;
    // The tractor's low gears carry it up a vineyard bank in either
    // direction. The climb only takes the edge off its pace.
    const climbing=p.drivePower>0&&p.gear*slope>0&&p.gear*p.speed>0?farm?1:helped(p,slope):0;
    const next=clamp(p.speed-9.81*slope*mix(1,.18,climbing)*dt,-4.9,most);
    // The brakes hold the car on a hill, but a descent lengthens the stop.
    p.speed=braking&&next*p.speed<=0?0:next;
  }
  if(farm){
    p.speed=clamp(p.speed,-farmReverse,farmTop);
    p.bog=p.slip=0;
  }else{
    // Road tyres sink a little deeper with every metre of grass, sooner
    // when it is wet or under snow, and spinning them digs the car in.
    const mud=.4+.9*(p.wet||0)+.6*(p.depth||0);
    if(p.soft>=.75)p.bog=Math.min(1,bog+dt*(1-help)*mud*(.06*Math.abs(p.speed)+(v<1.5?.16*p.drivePower:0)));
    else if(p.soft<.5)p.bog=Math.max(0,bog-dt*.9);
    p.slip=braking?0:Math.max(bog*5,water*6)*p.drivePower;
    p.spin=(p.spin||0)+p.gear*p.slip*dt;
  }
  const yawLimit=cornering/Math.max(2,Math.abs(p.speed));
  const driftYaw=emergency?0:p.drift;
  const loosen=1+.38*driftYaw+(emergency?0:.13*loose+.13*tuck);
  // In the water the front wheels work as rudders, also while the car gathers way.
  const way=Math.abs(p.speed)<.7&&p.drivePower?.7*p.gear*p.drivePower:p.speed;
  const turn=dt*mix(clamp(-p.speed*Math.tan(p.steer)/axle*loosen,-yawLimit*loosen,yawLimit*loosen),
    -way*Math.tan(p.steer)/axle*.72,water);
  // Tyres working sideways scrub off speed in a tight bend.
  if(!braking){
    const sideways=p.speed*turn/dt;
    p.speed=speedTowards(p.speed,0,.0105*sideways*sideways*dt);
  }
  const mid=p.yaw+turn*.5,yaw=p.yaw+turn;

  // The body can turn before its momentum follows. The tyres pull the car
  // back onto its heading, with less sideways grip under braking.
  const brakeSlide=emergency?.72:opposing&&!powerSlide?.53:0;
  const moving=smooth(.3,2.4,Math.abs(p.speed));
  const snow=p.depth||0,wetRoad=(p.wet||0)*(1-snow)*(1-p.soft);
  // The Fićo holds its line a little better on wet pavement and slides longer on snow.
  const lateralGrip=farm?grip:grip*(1+.04*wetRoad-.10*snow);
  const gripAvailable=mix(lateralGrip*(1-brakeSlide*moving)*(1-(emergency?0:.48*p.drift))*(1-.14*loose)*(1-.16*tuck),.13,water);
  const cosTurn=Math.cos(turn),sinTurn=Math.sin(turn);
  const slip=p.lateralSpeed*cosTurn+p.speed*sinTurn;
  p.speed=clamp(p.speed*cosTurn-p.lateralSpeed*sinTurn,-4.9,most);
  const lateralStep=9*gripAvailable*dt;
  const correction=clamp(ease(0,-slip,12*gripAvailable,dt),-lateralStep,lateralStep);
  p.lateralSpeed=(slip+correction)*mix(moving,1,water);
  const travel=p.speed*dt,lateral=p.lateralSpeed*dt;
  const x=p.x-Math.sin(mid)*travel+Math.cos(yaw)*lateral;
  const z=p.z-Math.cos(mid)*travel-Math.sin(yaw)*lateral;
  const steerAngle=Math.abs(p.steer);
  if(steerAngle>Math.min(.19,lock*.65)&&Math.sign(p.steer)===p.indicator)p.indicatorTurn=true;
  if(p.indicatorTurn&&steerAngle<Math.min(.045,lock*.2)){p.indicatorTurn=false;p.indicator=0;}
  if(travel===0)return '';
  // The wheel is free. Curbs and painted boundaries do not steer or stop
  // the car. A glancing impact can slide along the solid surface.
  const hit=bodyHit(p,x,z,yaw)??ledgeAhead(p,x,z,yaw);
  if(hit){
    const {nx,nz}=hit;
    const dx=x-p.x,dz=z-p.z;
    const normal=dx*nx+dz*nz;
    const impactSpeed=Math.hypot(p.speed,p.lateralSpeed);
    const normalSpeed=Math.abs(normal)/dt;
    const along=clamp(normalSpeed/impactSpeed);
    const tx=p.x+dx-normal*nx+.004*nx,tz=p.z+dz-normal*nz+.004*nz;
    if(normalSpeed>1.55 && (p.clock>=(p.nextDent??0))){
      p.contact.damage?.(hit.localX,hit.localZ,normalSpeed,hit);
      p.nextDent=p.clock+.28;
      // A square hit is charged once below, at its full speed.
      if(along<.77)wear(p,impactWear(normalSpeed));
    }
    if(along<.77&&!bodyHit(p,tx,tz,p.yaw)&&!ledgeAhead(p,tx,tz,p.yaw)){
      wear(p,scrapeWear(Math.hypot(dx-normal*nx,dz-normal*nz)));
      p.scrape=Math.max(p.scrape,Math.abs(p.speed)*(1-along));
      const event=brushObstacles(p,tx,tz,p.yaw);
      p.x=tx;p.z=tz;
      const damping=Math.exp(-dt*(1.9+along*6));
      p.speed*=damping;
      p.lateralSpeed*=damping;
      p.distance+=travel*(1-along);
      return event;
    }
    const strike=impactSpeed;
    p.brake=1;
    p.brakeDelay=0;
    p.speed=0;
    p.lateralSpeed=0;
    if(p.recoil===0&&strike>.42){
      p.impact=strike;
      wear(p,impactWear(strike));
      p.recoil=.32;
      p.speed=-Math.sign(travel)*Math.min(1.43,strike*.17);
      p.pitch-=Math.sign(travel)*clamp(strike*.005,.008,.042);
      p.bank+=clamp((Math.cos(p.yaw)*nx-Math.sin(p.yaw)*nz)*strike*.003,-.03,.03);
      return 'bump';
    }
    return '';
  }
  const event=brushObstacles(p,x,z,yaw);
  p.x=x;p.z=z;p.yaw=radians(yaw);p.distance+=travel;
  return event;
}

function stopGuide(p){
  p.guide=0;
  p.drift=0;
  p.indicator=0;
  p.waiting=false;
}

export function advance(p,input,seconds) {
  p.clock=(p.clock||0)+Math.min(seconds,.25);
  if(p.guide&&broken(p))stopGuide(p);
  p.cushionImpact=0;
  p.thud=0;
  p.scrape=0;
  p.brakeSkid=0;
  if(p.guide){
    p.drivePower=0;
    assist(p,input,Math.min(seconds,.25));
    p.cog=farming(p)?1:engineState(p.speed,tourThrottle(p,input),p.cog||1).gear;
  }
  const count=Math.ceil(Math.min(seconds,.25)*100);
  if(!count)return '';
  const dt=Math.min(.01,seconds/count);
  const approachSpeed=Math.abs(p.speed);
  let result='';
  for(let i=0;i<count;i++){
    const before=p.speed,heading=p.yaw;
    p.brakeSlip=0;
    const event=p.guide?tour(p,dt):move(p,dt,input);
    if(!p.speed)p.brakeSlip=0;
    const g=clamp((p.speed-before)/dt,-8,5);
    // The shell is a mass on its springs: it dives, squats and leans a
    // little past the steady attitude and rocks back once after a stop.
    const sideways=clamp(radians(p.yaw-heading)/dt*p.speed,-7.8,7.8);
    p.pitchRate=(p.pitchRate||0)+((g*.0027-p.pitch)*74-6.9*(p.pitchRate||0))*dt;
    p.pitch+=p.pitchRate*dt;
    p.bankRate=(p.bankRate||0)+((sideways*.00603-p.bank)*96-9.6*(p.bankRate||0))*dt;
    p.bank+=p.bankRate*dt;
    springStep(p,dt);
    comeAshore(p,p.speed*dt);
    if(p.guide&&broken(p))stopGuide(p);
    if(event==='sign')result='bump';
    else if(event) {result=event;break;}
  }
  // Use braking force and the speed at the start of the frame for both
  // tyre effects. Ordinary guided braking and impacts do not generate them.
  if(!result&&!p.afloat&&!farming(p)&&!broken(p)&&(p.guide?p.slowing:p.brake>=.95)){
    const deceleration=(approachSpeed-Math.abs(p.speed))/(count*dt);
    p.brakeSkid=smooth(6.5,10.5,approachSpeed)*smooth(3.2,6.2,deceleration);
  }
  return result;
}
