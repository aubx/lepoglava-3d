import {crossings,driveRoads} from './site.js';

export function gajevaSignalStage(seconds){
  const cycle=((seconds%45)+45)%45;
  return cycle<30?0:cycle<33?1:cycle<34.6?2:cycle<42?3:cycle<44?2:4;
}

const crossing=crossings.find(row=>row.id===8);
const [dx,dz]=crossing.axis;
const stop=2.7;
const halfLane=driveRoads[crossing.lane].width;

export function ranGajevaRed(x,z,yaw,clock,p){
  const elapsed=p.clock-clock;
  if(p.guide||p.speed<.25||!(elapsed>0&&elapsed<=.25)||Math.abs(p.x-crossing.x)>8||Math.abs(p.z-crossing.z)>8)return false;
  const nose=1.48;
  const beforeX=x-crossing.x-nose*Math.sin(yaw),beforeZ=z-crossing.z-nose*Math.cos(yaw);
  const afterX=p.x-crossing.x-nose*Math.sin(p.yaw),afterZ=p.z-crossing.z-nose*Math.cos(p.yaw);
  const before=beforeX*dx+beforeZ*dz,after=afterX*dx+afterZ*dz;
  const direction=Math.sign(after-before);
  if(direction*before>=-stop||direction*after< -stop)return false;
  const fraction=(-stop*direction-before)/(after-before);
  const edgeX=beforeX+(afterX-beforeX)*fraction,edgeZ=beforeZ+(afterZ-beforeZ)*fraction;
  if(Math.abs(edgeZ*dx-edgeX*dz)>halfLane)return false;
  return gajevaSignalStage(clock+elapsed*fraction)>=2;
}
