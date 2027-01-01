import {clamp,elevation,mix,smooth} from './site.js';
import {bankDistance,lakeLevel} from './gorica-shore.js';

// The car floats on Jezero Gorica. The hull carries the Fićo a little below
// the top of its wheel arches, lower at the back where the engine sits. The
// tractor lies as deep as its rear axle. Order of the wheels as in
// suspension.js: front left, rear left, front right, rear right.
const draughts={fico:[.39,.46,.39,.46],tractor:[.58,.62,.58,.62]};
const gravity=9.81;
// Metres on land over which the wet car is helped along, so that nobody is
// left hanging on the bank.
const shoreHelp=12;

const surface=(x,z,time)=>lakeLevel+.009*Math.sin(1.15*time+.34*x+.21*z)+.006*Math.sin(1.9*time-.47*x+.3*z);

// The lake freezes and thaws from one frame to the next, also while the menu is
// open. Then the car has to be seated anew.
export const froze=(p,ice)=>!p.ice!==!ice&&bankDistance(p.x,p.z)<2;

// Each wheel stands on the ground or hangs from the floating hull, whichever
// is higher. `places` are the four wheels, `patches` the ground below them.
// The hull bobs about its rest and dips when the car comes in fast.
export function float(p,patches,places,dt,ice=false){
  if(froze(p,ice))p.suspension=null;
  p.ice=ice;
  const fresh=!p.suspension||!p.buoys;
  if(fresh)p.buoys=patches.map(()=>({y:0,v:0,wet:0}));
  let afloat=0,plunge=0;
  patches.forEach((patch,i)=>{
    const buoy=p.buoys[i],[x,z]=places[i],bed=patch.height;
    if(bed>=lakeLevel||bankDistance(x,z)>=0){
      buoy.v=fresh||!dt?0:clamp((bed-buoy.y)/dt,-3,3);
      buoy.y=bed;
      buoy.wet=0;
      return;
    }
    const draught=draughts[p.vehicle==='tractor'?'tractor':'fico'][i],level=surface(x,z,p.clock||0),ride=p.suspension?.[i];
    if(fresh){
      buoy.y=Math.max(bed,level-draught);
      buoy.v=0;
    }else{
      // A car that jumps off the bank falls until it meets the water.
      if(!buoy.wet&&ride.hub>Math.max(level,buoy.y)+.02){
        buoy.y=ride.surface=ride.hub;
        buoy.v=ride.hubVelocity;
      }
      // Water holds back a dive the harder the deeper it goes.
      const sunk=Math.max(0,level-buoy.y),before=buoy.y;
      buoy.v+=dt*(gravity*(sunk/draught-1)-(sunk?buoy.v*(2.4+14*Math.max(0,sunk-draught)):0));
      buoy.y+=buoy.v*dt;
      if(buoy.y<bed){
        buoy.y=bed;
        buoy.v=clamp((bed-before)/dt,-3,3);
      }
    }
    const wet=clamp((level-buoy.y)/draught);
    plunge+=Math.max(0,wet-buoy.wet)*Math.hypot(p.speed,1.5*buoy.v)/4;
    buoy.wet=wet;
    afloat+=wet/4;
    patch.height=buoy.y;
    patch.soft=false;
  });
  // How much water the car throws up. It grows as the wheels go in at speed.
  p.splash=fresh?0:Math.max(0,(p.splash||0)*(1-2.6*dt)-.8*dt)+plunge;
  p.afloat=afloat;
}

// The wheels paddle: about 11 km/h ahead and 6 km/h astern. The water takes
// the speed out of a car that comes in fast and brings a drifting one to rest.
export function paddle(speed,push,dt){
  const next=speed+dt*push,pace=Math.abs(next);
  return Math.sign(next)*Math.max(0,pace-dt*Math.min(9,.08+pace*(.06+.145*pace)));
}

// Grade under the wheels, uphill ahead. By the lake the survey also describes
// the bed under the water, so the wheels have to tell.
export function wheelGrade(p,axle){
  const [fl,bl,fr,br]=p.suspension;
  return (fl.surface+fr.surface-bl.surface-br.surface)/(2*axle);
}
export const nearLake=p=>!!p.suspension&&bankDistance(p.x,p.z)<3;

// Metres of help left after a swim, and how much of it to give on a grade,
// from 0 to 1. No car climbs a wall.
export function comeAshore(p,travel){
  p.landing=p.afloat>.25?shoreHelp:Math.max(0,(p.landing||0)-Math.abs(travel));
}
export const helped=(p,grade=0)=>smooth(0,4,p.landing||0)*smooth(1.5,1.1,Math.abs(grade));

// What the camera takes for the ground: the car's own height `y` near the lake,
// which goes over the lip of the bank more gently than the terrain, and the
// water instead of the bed.
export function standing(p,y){
  const ground=elevation(p.x,p.z),d=bankDistance(p.x,p.z);
  return d<6?mix(ground,y,smooth(6,3,d)):ground;
}
export const overWater=(x,z)=>bankDistance(x,z)<0?Math.max(elevation(x,z),lakeLevel-.4):elevation(x,z);
