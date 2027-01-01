// The one-way stretches that end at a no-entry sign, and the roundabout.
// Each line runs in the permitted direction.
import {driveRoads} from './site.js';
import {ring,circle,skreblina} from './circuit.js';

// Škreblina is entered from Kunovićeva only. The ban for drivers coming from
// Gajeva starts at the sign in loop-signs.js, so the first part stays free.
export const skreblinaBan=530.05;
const street=skreblina.filter(([x,z])=>z<skreblinaBan&&x<246).reverse();
// The three ways out of the bus terminal, by the middle of their stop lines.
const terminal=[[214.1,589.2,1.7],[223.1,587.8,3.3],[231.8,586.7,2.8]].map(([x,z,width])=>
  ({points:[[x-.88,z-5.93],[x+.51,z+3.46]],width}));

const lanes=[
  {points:street,width:driveRoads.find(r=>r.points===skreblina).width},
  {points:ring,width:circle.width},
  // The arms of the Ratkaja fork: in between the two islands, out to the
  // STOP line south of the narrow one.
  {points:[[-48.6,423.7],[-62,427]],width:2.8},
  {points:[[-63.6,435],[-53.5,435],[-45.4,437]],width:3},
  // The southern opening of the Tifon forecourt is an exit.
  {points:[[663.5,1432.5],[671,1429.8]],width:5},
  ...terminal,
];

// Whether the nose points against the traffic of a one-way stretch.
export function facesTraffic({x,z,yaw}){
  const fx=-Math.sin(yaw),fz=-Math.cos(yaw);
  for(const {points,width} of lanes){
    let best=width,against=false;
    for(let i=1;i<points.length;i++){
      const [a,b]=points[i-1],[c,d]=points[i],length=Math.hypot(c-a,d-b);
      const dx=(c-a)/length,dz=(d-b)/length,t=(x-a)*dx+(z-b)*dz;
      if(t<0||t>length)continue;
      const distance=Math.abs((x-a)*dz-(z-b)*dx);
      if(distance<best){best=distance;against=dx*fx+dz*fz<-.6;}
    }
    if(against)return true;
  }
  return false;
}

// Turning round or leaving a parking bay takes a few metres. Report a drive
// against the traffic when it goes on for longer, once until the car has
// turned or left the stretch. Backing up does not count.
const allowance=5;
export function wrongWayWatch(){
  let driven=0;
  return (x,z,p)=>{
    if(p.guide||!facesTraffic(p)){driven=0;return false;}
    if(p.speed<.25)return false;
    const before=driven;
    driven+=Math.hypot(p.x-x,p.z-z);
    return before<allowance&&driven>=allowance;
  };
}
