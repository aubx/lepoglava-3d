import {clamp,mix,radi,roadX,southSquare} from './site.js';
import {tuskana,kolara} from './centre-grade.js';
import {gaj,kun,obrt,ringAt,skreblina} from './circuit.js';
import {gajevaSignalStage} from './traffic-signal.js';

export const startZ=14.16;
// A pace of 1 is the route's own. The brake lowers it towards 0. A held
// accelerator raises it to 2, where open road and speed cushions allow
// the Fićo's top speed and bends allow 1.8 times their usual limit. The
// run-up to a stop line, a red light or the end of the route keeps its
// braking distance.
export const briskPace=2,topSpeed=15.28,turboSpeed=120/3.6,cruiseSpeed=40/3.6;
export const cruisePace=(v,k,boost=0)=>k>1?mix(v,mix(topSpeed,turboSpeed,boost),k-1):v*k;
export const bendPace=k=>k>1?1+.8*(k-1):k;
const home=[roadX(startZ)-1.72*Math.hypot(1,(roadX(startZ+2.6)-roadX(startZ-2.6))/5.2),startZ];
const length=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]);
export function rightLane(points,offset) {
  return points.map(([x,z],i)=>{
    const a=points[Math.max(0,i-1)],b=points[Math.min(i+1,points.length-1)];
    const f=(typeof offset==='function'?offset(x,z):offset)/length(a,b);
    return [x-(b[1]-a[1])*f,z+(b[0]-a[0])*f];
  });
}

// In the roundabout the car travels anticlockwise, to the right of each
// raised median. Use explicit entry and exit curves, including the final
// turn from Obrtnička to the square, instead of offsetting a sharp corner.
const controls=[
  home,...rightLane(radi,1.67).filter(p=>p[1]>20),
  ...rightLane(gaj,1.63).slice(1).filter(p=>p[0]<291),
  [294.15,583.14],[299.31,584],[304.3,584.95],[307.45,586.25],[309.73,588.73],
  ...Array.from({length:18},(_,i)=>ringAt((139-11*i)*Math.PI/180,12.31)),
  [328.95,570.9],[328.5,566.9],[328.4,562.7],[328.05,557.63],
  ...rightLane([...kun].reverse(),1.59).filter(p=>p[1]<553&&p[1]>12.36),
  [165.86,7.99],[163.63,6.11],[161.55,4.92],[159.28,4.74],[155.53,5.29],
  ...rightLane([...obrt].reverse(),1.55).filter(p=>p[0]<151&&p[0]>11),
  [13.32,-1.03],[10.49,-1.33],[8.46,-1.34],[6.68,-1.11],[5.06,-.55],[3.68,.56],
  [2.78,1.97],[2.25,3.8],[1.76,8.65],home
];

// Follow the westbound arm past the schools and nursery. The last curve
// leaves the STOP line on Škreblina and joins Gajeva in the right lane.
const schoolControls=[
  ...rightLane([...skreblina].reverse(),1.42).slice(1).filter(p=>p[1]<588),
  [115.82,594.41],[115.02,596.62],[114.87,598.44],[115.11,600.09],
  [116.26,601.38],[118.58,602.77],[121.28,603.78],
  ...controls.slice(controls.findIndex(([x,z])=>x>125&&z>600))
];

// Begin beside the church, head downhill from the fire station, then come
// back via the museum. Keep a turning radius at each of the four junctions.
const centreControls=[
  [-86.09,12.4],...rightLane(tuskana,1.43).filter(p=>p[1]>20&&p[1]<190),
  [-121.42,194.51],[-121.68,196.61],[-121.54,198.24],[-120.79,199.86],
  [-119.49,201.06],[-117.62,201.77],
  ...rightLane(kolara,1.39).slice(2,-2),
  [-44.04,214.26],[-42.21,214.21],[-40.55,213.72],[-39.25,212.65],
  [-38.23,211.11],[-37.57,209.11],
  ...rightLane([...radi].reverse(),1.56).filter(p=>p[1]>66&&p[1]<205),
  [-3.8,63.6],[-3.6,61.9],[-3.9,60.35],[-4.7,59.15],[-5.95,58.35],[-7.85,57.8],
  ...rightLane(southSquare,1.32).slice(1,-2),
  [-83.57,41.86],[-85.47,41.53],[-86.93,40.84],[-87.87,39.67],[-88.11,38.29],
  [-87.62,35.86],[-86.25,30.05],[-84.88,22.72],[-83.18,13.11]
];

// A brisk drive begins to brake for a stop line from farther back.
export const stopReach=p=>Math.max(19,p.speed*p.speed/4.05+1.5);
export function stopAt(p,stop,limit,distance=p.distance){
  if(distance>stop-stopReach(p)&&distance<stop+.1&&!p.stopUntil){
    limit=Math.min(limit,Math.sqrt(4.05*Math.max(stop-distance,0)));
    if(distance>=stop-.02&&p.speed<.18)p.stopUntil=p.clock+1.3;
  }
  if(p.clock<p.stopUntil){
    p.waiting=true;
    return 0;
  }
  return limit;
}

export function signalLimit(p,approach,v){
  // Keep the normal guided speed through the signal's decision zone.
  if(approach>=0)v=Math.min(v,Math.sqrt(topSpeed*topSpeed+4.3*Math.max(0,approach-36)));
  // The Gajeva signal is driven by the very same simulation clock. A brisk
  // drive watches it from as far back as it needs to stop, and carries on
  // through a change only when it clears the line during the amber.
  if(approach>=0&&approach<Math.max(36,p.speed*p.speed/4.3+4)){
    if(gajevaSignalStage(p.clock)===0)p.waiting=false;
    else if(approach>Math.min(p.speed*p.speed/5.15,p.speed*2.2)||p.waiting)p.waiting=true;
    if(p.waiting)v=Math.min(v,Math.sqrt(4.31*Math.max(approach-.08,0)));
  }else p.waiting=false;
  return v;
}

function centrePlan(total,station){
  const turn=station(-121.42,199.5),stop=station(-48.33,213.69);
  const radic=station(-38.95,212.43),museum=station(-4.12,58.17),square=station(-86.25,40.31);
  const limits=[
    [0,31,4.65],[station(-104,98),23,6.42],[station(-118,186),7,3.98],
    [turn,7,2.77],[station(-84,207),22,5.08],[radic,9,2.67],
    [station(-32,187),10,5.37],[museum,8,2.68],[station(-45,51),25,4.25],[square,9,2.48],
    [total-9,9,3.64],
  ];
  const turns=[turn,radic,museum];
  function speed(p){
    const s=p.distance,k=p.pace??1,bend=bendPace(k)**2;
    const metresLeft=Math.max(0,total-s);
    let v=Math.min(cruisePace(cruiseSpeed,k,p.boost),Math.sqrt(metresLeft*4.12));
    for(const [centre,span,limit] of limits){
      const gap=Math.max(0,Math.abs(s-centre)-span);
      v=Math.min(v,Math.sqrt(limit*limit*bend+3.45*gap));
    }
    p.waiting=false;
    p.indicator=turns.some(d=>s>d-16&&s<d+4)?-1:s>square-14&&s<square+3?1:0;
    return stopAt(p,stop,v)*(1-.18*(p.depth||0)-.07*(p.wet||0));
  }
  return {speed,stop,kolaraEntry:station(-108.55,202.97)};
}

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

function buildTour(controls,route='loop') {
  const school=route==='school';
  const {length:total,pose:tourPose,station}=createPath(controls,route!=='loop');
  if(route==='centre')return {length:total,pose:tourPose,station,...centrePlan(total,station)};
  const light=station(154.62,605.31);
  const circle=station(321.99,594.41);
  const firstTurn=station(161.58,4.94);
  const schoolTurn=school?station(115,598):0;
  const stop=school?station(115.82,594.41):0;
  const slow=[
    ...(school?[
      [0,schoolTurn-14,6.65],[station(130.18,433.3),13,4.36],[station(121.24,500.04),20,4.9],[schoolTurn,9,2.4]
    ]:[
      [0,47,4.6],[station(-36,187),12,6.87],[station(-51,319),9,7.36],
      [station(-50.84,404.95),19,6.25],[station(13,548),13,7.1]
    ]),
    [light+4,10,7.22],
    [circle-19,13,4.42],[circle+8,17,5.32],
    [firstTurn,8,2.77],[total-17,8,2.27]
  ];
  // The driver can override the comfortable crossing pace with the
  // accelerator. Hands-free braking still begins before the first axle.
  const cushions=[
    [station(241.48,354.23),5,4.6],[station(224.13,300.96),4,4.48],
    [station(216,275),4,4.48],[station(207.24,232.94),4,4.48]
  ];
  function tourSpeed(p,s=p.distance){
    const k=p.pace??1,bend=bendPace(k)**2;
    let v=Math.min(cruisePace(cruiseSpeed,k,p.boost),Math.sqrt(Math.max(0,total-s)*4.12));
    for(const [centre,span,limit] of slow){
      const gap=Math.max(0,Math.abs(s-centre)-span);
      v=Math.min(v,Math.sqrt(limit*limit*bend+3.45*gap));
    }
    for(const [centre,span,pace] of cushions){
      const gap=Math.max(0,Math.abs(s-centre)-span);
      v=Math.min(v,Math.sqrt(cruisePace(pace,k)**2+3.45*gap));
    }
    v=signalLimit(p,light-s,v);
    if(school)v=stopAt(p,stop,v,s);
    const left=school&&s>schoolTurn-14&&s<schoolTurn+4||s>firstTurn-17&&s<firstTurn+4||s>total-36&&s<total-10;
    p.indicator=s>circle+3&&s<circle+25?1:left?-1:0;
    return v*(1-.18*(p.depth||0)-.07*(p.wet||0));
  }
  return {length:total,pose:tourPose,speed:tourSpeed,station};
}

export const primaryTour=buildTour(controls);
export const schoolTour=buildTour(schoolControls,'school');
export const centreTour=buildTour(centreControls,'centre');
export const {length:tourLength,pose:tourPose,speed:tourSpeed,station}=primaryTour;
