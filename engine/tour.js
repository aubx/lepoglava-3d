import {clamp,mix} from './site.js';
import {startZ,churchStop,southStation,startX,routePoints} from '../src/route-data.js';
export {startZ};
// A pace of 1 is the route's own. The brake lowers it towards 0. A held
// accelerator raises it to 2, where open road and speed cushions allow
// the Fićo's top speed and bends allow 1.8 times their usual limit. The
// run-up to a stop line, a red light or the end of the route keeps its
// braking distance.
export const briskPace=2,topSpeed=15.28,turboSpeed=120/3.6,cruiseSpeed=40/3.6;
export const cruisePace=(v,k,boost=0)=>k>1?mix(v,mix(topSpeed,turboSpeed,boost),k-1):v*k;
const length=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]);
export function createPath(controls,open=true) {
  // Arc-length lookup of a cubic Hermite path. Use unit tangents so that
  // sparse rural control points cannot push a turn across a kerb.
  const samples=[];
  let total=0;
  function tangent(i) {
    const b=controls[i],a=controls[i-1]??(open?b:controls.at(-2)),c=controls[i+1]??(open?b:controls[1]);
    const dx=(b[0]-a[0])/(length(a,b)||1)+(c[0]-b[0])/(length(b,c)||1);
    const dz=(b[1]-a[1])/(length(a,b)||1)+(c[1]-b[1])/(length(b,c)||1);
    return [dx/Math.hypot(dx,dz),dz/Math.hypot(dx,dz)];
  }
  for(let i=0;i<controls.length-1;i++){
    const a=controls[i],b=controls[i+1],u=tangent(i),v=tangent(i+1);
    const d=length(a,b),steps=Math.ceil(d*4);
    for(let j=i?1:0;j<=steps;j++){
      const t=j/steps,m=t*t*(3-2*t);
      const x=mix(a[0],b[0],m)+d*t*(1-t)*((1-t)*u[0]-t*v[0]);
      const z=mix(a[1],b[1],m)+d*t*(1-t)*((1-t)*u[1]-t*v[1]);
      const last=samples.at(-1);
      if(last)total+=Math.hypot(x-last.x,z-last.z);
      samples.push({x,z,s:total});
    }
  }
  function position(s) {
    s=clamp(s,0,total);
    let low=0,high=samples.length-1;
    while(high>low+1){
      const mid=(low+high)>>>1;
      if(samples[mid].s<s)low=mid;
      else high=mid;
    }
    const a=samples[low],b=samples[high],t=(s-a.s)/(b.s-a.s);
    return {x:mix(a.x,b.x,t),z:mix(a.z,b.z,t)};
  }
  function tourPose(s) {
    // A lap has road on both sides of the seam. Use the same tangent
    // entering and leaving it so the car finishes exactly as it started.
    const a=position(!open&&s<.68?total+s-.68:s-.68);
    const b=position(!open&&s>total-.68?s+.68-total:s+.68);
    return {...position(s),yaw:Math.atan2(a.x-b.x,a.z-b.z)};
  }
  function station(x,z) {
    let nearest=Infinity,s=0;
    for(const p of samples) {
      const d=(p.x-x)**2+(p.z-z)**2;
      if(d<nearest){s=p.s;nearest=d;}
    }
    return s;
  }
  return {length:total,pose:tourPose,station};
}

export function routeFrom(station=startZ,towardsChurch=true){
  const end=towardsChurch?churchStop:southStation;
  const from=clamp(station,churchStop,southStation);
  if(Math.abs(end-from)<.15)return routeFrom(from,!towardsChurch);
  const path=createPath(routePoints(from,end,towardsChurch?startX:-startX));
  return {...path,panorama:true,arrival:towardsChurch?'crkva':null,speed(p){
    return Math.min(cruisePace(8.3,p.pace??1),Math.sqrt(4.12*Math.max(0,path.length-p.distance)));
  }};
}
export const primaryTour=routeFrom();
export const centreTour=primaryTour;
export const {length:tourLength,pose:tourPose,speed:tourSpeed,station}=primaryTour;
