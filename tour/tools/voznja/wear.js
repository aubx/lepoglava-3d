// The Fićo's condition falls from 100 to 0. It lives on the pose as p.health,
// outside parkingPose(), so moving the car never repairs it.
const maxSpeed=15.28;
const stages=[
  {stage:0,power:1,top:maxSpeed},
  {stage:1,power:.75,top:11},
  {stage:2,power:.5,top:7},
  {stage:3,power:0,top:0}
];
export const health=p=>p.health??100;
export const broken=p=>health(p)<=0;
export function symptoms(p){
  const left=health(p);
  return stages[left>60?0:left>30?1:left>0?2:3];
}
// Closing speed in m/s. A walking-pace touch still leaves a mark, while a
// flat-out crash takes a little over a third of the whole car.
export const impactWear=speed=>speed>.42?.25+.8*Math.max(0,speed-1)**1.5:0;
// Metres slid along a solid surface, so slow scrapes add up too.
export const scrapeWear=metres=>.5*Math.abs(metres);
// The tractor's cast frame shrugs off knocks that would crumple the Fićo.
export function wear(p,amount){p.health=Math.max(0,health(p)-amount*(p.vehicle==='tractor'?.4:1));}
// Kunovićeva is signed 40. Damage builds with the speed above that limit.
export const safeCushionSpeed=40/3.6,looseWheelSpeed=45/3.6;
export const excessCushionSpeed=speed=>Math.max(0,speed-safeCushionSpeed);
export function hitCushion(p,speed){
  const excess=excessCushionSpeed(speed)*3.6;
  if(!excess||p.vehicle==='tractor'||broken(p))return;
  const damage=.24*excess**2;
  if(speed>looseWheelSpeed)p.looseWheels=true;
  wear(p,damage);
  if(damage>=1||broken(p))p.cushionImpact=speed;
}
// Play in the Fićo's wheel bearings, from 0 on a sound car to 1. It grows as
// the condition drops, and a flat-out cushion shakes the wheels loose at once.
export function wheelPlay(p){
  if(p.vehicle==='tractor')return 0;
  return p.looseWheels?1:Math.min(1,Math.max(0,(80-health(p))/70));
}
// Repairs cover the vehicle left behind as well.
export function restore(p){p.health=100;p.garage=null;p.looseWheels=false;}
// Each vehicle keeps its own condition while the other one is driven.
export function switchVehicle(p,vehicle){
  const to=vehicle==='tractor'?'tractor':'',from=p.vehicle==='tractor'?'tractor':'';
  if(from===to)return false;
  const garage={...p.garage,[from||'fico']:health(p)};
  p.health=garage[to||'fico']??100;
  p.garage=garage;
  p.vehicle=to;
  Object.assign(p,{speed:Math.max(-1,Math.min(2,p.speed||0)),lateralSpeed:0,drift:0,bog:0,slip:0,cog:1,shift:0,brakeDelay:0,load:0});
  return true;
}
// Condition of the Fićo, also while it waits for the tractor to bring it back.
export const ficoHealth=p=>p.vehicle==='tractor'?p.garage?.fico??100:health(p);
