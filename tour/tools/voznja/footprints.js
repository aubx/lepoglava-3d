import parcels from './buildings.json' with {type:'json'};
import {garage,yardPoint} from './keglevica-grade.js';

// The side steps and open walks beside the church (46 and 56) have no
// walls. The old footprint on the square (77) has also been paved over.
// On Pod Lenartom the old garden shed (133) has gone and 118, 135, 171 and 173
// are open flights up to the front doors.
export const openParcels=new Set([46,56,77,118,133,135,171,173]);
// The Ratkaja climb is rebuilt from the more recent cadastral survey.
export const sopotRidgeIds=new Set([417,419,428,430,431,432,438,499,508,510,515,523,524,528]);
const {u,v,span,depth}=garage;
export const footprints=[
  ...parcels.filter((_,id)=>!openParcels.has(id)&&!sopotRidgeIds.has(id)),
  // Detached hipped store behind No. 21.
  [[-165.21,177.33],[-164.72,181],[-160.73,180.47],[-161.22,176.8]],
  [yardPoint(u,v),yardPoint(u+span,v),yardPoint(u+span,v-depth),yardPoint(u,v-depth)]
];

// Convert each building plan to the same corners used by the local
// street map and the orbiting chase camera.
export function planCorners([x,z,yaw,w,d]){
  const c=Math.cos(yaw),s=Math.sin(yaw);
  return [[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>
    [x+(w*u*c+d*v*s)*.5,z+(d*v*c-w*u*s)*.5]);
}
