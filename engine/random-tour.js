import {routeFrom} from './tour.js';
import {roadStation} from '../src/route-data.js';

// Pick a direction along the local guide based on the driver's heading.
export function randomTour(p){
  const road=roadStation(p.x,p.z);
  const towardsChurch=Math.cos(p.yaw)*road.dz+Math.sin(p.yaw)*road.dx>0;
  return routeFrom(road.station,towardsChurch);
}

// The single guided route has no branching alternatives.
export const shadowRide=()=>({path:null});
