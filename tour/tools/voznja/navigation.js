import {hallRoad,eastKostel} from './kostel-side-k2.js';
import {westLanes} from './kostel-side-west.js';
import {ridgeLanes} from './plemenscina-side-north.js';
import {jugFootprints} from './jug-places.js';
import {southernDestinations,southernRide} from './jug-map.js';
import {jugStreams} from './jug-river-grade.js';
import {mainSopot,schoolSopot,chapelSopot} from './sopot-road.js';
import {sopotAccess,kunagora} from './sopot-access.js';
import {sopotLane,sopotSpurs,sopotCourse} from './sopot-river-grade.js';
import {kunagoraArrival,sopotFootprints} from './sopot-places.js';
import {poolShore} from './kostel-pool-site.js';
import {plemenscina} from './plemenscina-road.js';
import {easternFootprints,easternOffset,easternSection,gorickaToVojsak} from './plemenscina-places.js';
import {anaRoute,anaApproach,businExits,businRoads,plemenscinaLanes,plemenscinaSideExits} from './plemenscina-access.js';
import {vineyardOutlines} from './plemenscina-fields.js';
import {studenacMouths} from './plemenscina-shop.js';
import {countyStreams} from './plemenscina-bridge-ground.js';
import {goricka} from './vineyard.js';
import {clinicDrive,clinicTurn} from './clinic-roads.js';
import {nearestRoad} from './driving.js';
import {primaryTour,schoolTour,rightLane} from './tour.js';
import {followGuide,scenicRide,industrialTour,kostelTour,sopotTour} from './panorama.js';
import {joinLanes} from './random-tour.js';
import {churchKostel,mainKostel} from './kostel-road.js';
import {drawSurveyWoods,drawSurveyTowers} from './survey-map.js';
import {kostelAccess} from './kostel-access.js';
import {reachCourse} from './river-profile.js';
import {northCourse} from './kostel-river-grade.js';
import {northFootprints} from './kostel-places.js';
import {kindergartenSpar,belosevic} from './valley-roads.js';
import {island,shoreline} from './gorica-shore.js';
import {circle,ring,ratkaj} from './circuit.js';
import {closures,churchParkingExits,courtEnd,kostelSideExits,sopotSideExits,vinagoraSteps} from './roadblocks.js';
import {driveRoads,sideRoads} from './site.js';
import {footprints} from './footprints.js';

const width=130,height=164;
const background='#152c39',mint='#88e9d2',branch='#8ca9b9',closed='#c3a871';
const barriers=[...closures,...churchParkingExits,...businExits,...vinagoraSteps];

// Find where a mapped lane intersects the actual rail rather than projecting
// a nearby barrier onto another arm of a junction.
function roadEnd(points,[x,z,dx,dz,span,left=0,right=0]) {
  for(let i=1;i<points.length;i++){
    const [a,b]=points[i-1],[c,d]=points[i];
    const from=(a-x)*dx+(b-z)*dz,to=(c-x)*dx+(d-z)*dz;
    if(from*to>0||Math.abs(to-from)<.85*Math.hypot(c-a,d-b))continue;
    const t=from/(from-to);
    if(!Number.isFinite(t))continue;
    const point=[a+(c-a)*t,b+(d-b)*t];
    const lateral=(point[0]-x)*dz-(point[1]-z)*dx;
    if(lateral>=-span/2-left&&lateral<=span/2+right)return {at:i-1+t,point,dx,dz,outward:to>from};
  }
  return null;
}

function availableRoad({name,points,route,width},limits=barriers) {
  let first={at:0,point:points[0]},last={at:points.length-1,point:points.at(-1)};
  for(const barrier of limits){
    const end=roadEnd(points,barrier);
    if(!end)continue;
    if(end.outward&&end.at<=last.at)last=end;
    if(!end.outward&&end.at>=first.at)first=end;
  }
  if(first.at>=last.at)return null;
  return {
    name,route,width,source:points,points:[first.point,...points.slice(Math.floor(first.at)+1,Math.ceil(last.at)),last.point],
    ends:[first,last].filter(end=>end.dx!==undefined),
  };
}

export const availableRoads=[
  ...driveRoads.filter(road=>road.points!==ring),
  ...sideRoads.filter(road=>!road.unmapped).map(({points})=>({points})),
].map(road=>road===kunagora?{...availableRoad(road,[courtEnd]),ends:[]}:
  availableRoad(road,eastKostel.includes(road)?kostelSideExits.filter(Boolean):barriers)).filter(Boolean);

function bounds(lines) {
  let west=Infinity,east=-Infinity,north=Infinity,south=-Infinity;
  for(const points of lines)for(const [x,z] of points){
    west=Math.min(west,x);east=Math.max(east,x);
    north=Math.min(north,z);south=Math.max(south,z);
  }
  return {west,east,north,south};
}

const localScale=height/460;
const followScale=height/550;
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));

function overviewView(extent,w,h,large) {
  const {west,east,north,south}=extent;
  const top=large?12:23,bottom=large?12:9;
  const scale=Math.min((w-24)/(east-west),(h-top-bottom)/(south-north));
  return {x:(west+east)/2,z:(north+south)/2-(top-bottom)/2/scale,scale};
}

function projection(view,w,h) {
  return (x,z)=>[w/2+(x-view.x)*view.scale,h/2+(z-view.z)*view.scale];
}

const greens=[
  [[-97,-52],[-69,-61],[-33,-73],[-20,-55],[-23,-26],[-40,-3],[-81,-17]],
  [[-122,45],[-102,48],[-112,88],[-121,111],[-147,104],[-139,70]],
  [[-117,242],[-96,246],[-107,304],[-141,315],[-145,290]],
  [[-80,339],[-64,351],[-57,385],[-64,426],[-77,443],[-92,413]],
  [[108,438],[114,445],[108,493],[112,525],[102,532],[95,491]],
  [[136,451],[156,454],[155,493],[143,534],[132,527],[135,487]],
  [[211,320],[220,334],[236.75,352.11],[244,373],[229,375],[214,355],[206,338]],
];

function compass(ctx) {
  ctx.fillStyle='#213e4c';
  ctx.beginPath();ctx.arc(116.5,13.5,8,0,Math.PI*2);ctx.fill();
  ctx.fillStyle=mint;
  ctx.beginPath();ctx.moveTo(116.5,6.6);ctx.lineTo(119,11);ctx.lineTo(114,11);ctx.fill();
  ctx.fillStyle='#e7f2f1';ctx.font='700 7.8px system-ui, sans-serif';ctx.textAlign='center';
  ctx.fillText('N',116.5,18.3);
}

// Each destination picks a point and a direction of travel. Project onto
// the carriageway so the car and map pin follow future road realignments.
export const destinations=[
  ['trg','Glavni trg',-3,17,180],
  ['lenart','Pod Lenartom',-143.5,228.92,301],
  ['centar','Radićeva',-47,279,170.36],
  ['skola','Škole',123,456,181],
  ['ambulanta','Ambulanta',325,453,67],
  ['krug','Kružni tok',290,582,87],
  ['dvorac','Gorica',729,547,133],
  ['vinogradi','Vinogradi',1157,549,186],
  ['plodine','Plodine',376,810,160],
  ['gupca','M. Gupca',623,897,65],
  ['gorica','Gorička',1006,931,90],
  ['kolarija','Kolarija',-118.5,730,187.33],
  ['struka','J. Štruka',747.15,1944.46,323.3],
  ['tifon','Tifon',637,1388,134],
  ['spar','SPAR',908.5,1855,235],
  ['vrtic','Vrtić',558,2101,144],
  ['dubrava','Dubrava',1136,1853,24],
  ['kostelgradska','Kostelgradska',-11.78,-88.85,353],
  ['bazen','Bazen',4.4,-171.9,22],
  ['kostel','Kostel',-231.43,-1972.75,7],
  ['kostelgrad','Kostelgrad',-574.89,-2458.15,338.8],
  ['mirko','Sv. Mirko',-461.11,-2420.73,254],
  ['kostelsko','Kostelsko',-2056.3,-2603.98,39],
  ['ratkaja','Ratkaja',-82.34,496.14,189],
  ['sopot','Sopot',-1525.32,646.18,195.45],
  ['mihovil','Sv. Mihovil',-1551.28,995.33,157.08],
  ['sopotskola','PŠ Sopot',-1434.34,1132.01,15.16],
  ['busin','Bušin',...easternSection(109)(0),84],
  ['plemenscina','Plemenšćina',...easternSection(2006)(0),322],
  ...(kunagora?[['kunagora','Planinarski dom',-180.65,-411,355],['leonard','Sv. Leonard',-499.31,27.14,175]]:[]),
  ['vojsak','Vojsak',...easternSection(4368)(0),302],
  ...hallRoad?[
    ['stefan','Sv. Štefan',68.35,-3401.93,53],
    ['novaki','Novaki',1492,-3802,300],
  ]:[],
  ...eastKostel.map(({points,s})=>s===2852?['bregi','Bregi Kostelski',...points[2].slice(0,2),49]:
    ['zadruzni','Zadružni dom',...points[2].slice(0,2),14]),
  ...westLanes.map(({id,name,points})=>{
    const [x,z]=points[3],[a,b]=points[4];
    return [id,name,x,z,Math.atan2(a-x,z-b)*180/Math.PI];
  }),
  ...ridgeLanes.map(({id,name,points})=>{
    const [[a,b],[x,z],[u,v]]=points;
    return [id,name,x,z,Math.atan2(u-a,b-v)*180/Math.PI];
  }),
].map(([id,label,x,z,bearing])=>{
  const road=nearestRoad(x,z,-bearing*Math.PI/180);
  const offset=road.width<2.1?0:road.width*.47;
  const pose={x:road.x-road.dz*offset,z:road.z+road.dx*offset,yaw:road.heading};
  const source=driveRoads[road.index].points;
  // Keep the summit panorama on the full downhill route from its original start.
  if(id==='kunagora')return {id,label,source,pose:kunagoraArrival,panoramaPose:pose};
  return {id,label,source,pose};
}).concat(southernDestinations,businRoads.map(({key,name,points})=>{
  const [[x,z],[a,b]]=points.slice(1);
  return {id:key.toLowerCase(),label:name,source:points,pose:{x,z,yaw:Math.atan2(x-a,z-b)}};
}));

// One label per area. Only the button moves into open space, the anchor
// and driving lane remain at the surveyed location.
const labels={
  kostelsko:[14,8],kostelgrad:[52,7],vojsak:[84,10],
  sopot:[18,25],trg:[45,22],plemenscina:[82,30],
  vinagora:[15,37],vinagorski:[19,49],vrhi:[45,61],valentinovo:[84,48],
  stipernica:[15,73],cigrovec:[50,76],benkovo:[86,81],
  marinci:[21,88],gorjakovo:[52,93],igraliste:[82,93],
};
export const landmarks=destinations.filter(d=>labels[d.id]).map(d=>{
  const [left,top]=labels[d.id];
  return {...d,left,top};
});

// Reuse the town guides for their junctions, signal phases and stop positions.
export function panoramaFrom(id){
  const destination=destinations.find(d=>d.id===id);
  if(!destination)return null;
  if(destination.legs)return southernRide(destination);
  const {source,panoramaPose:pose=destination.pose}=destination;
  if(id==='struka')return industrialTour(pose);
  const north=source===mainKostel||source===churchKostel;
  const west=source===ratkaj||source===mainSopot||source===schoolSopot||source===chapelSopot;
  if(!north&&!west){
    const guided=followGuide(primaryTour,pose)??followGuide(schoolTour,pose);
    if(guided)return guided;
  }
  const road=availableRoads.find(r=>r.source===source);
  if(!road)return null;
  // The Gorička pavement and the county road meet on a single tangent.
  // Run a continuous right-hand lane through the former closure, in both
  // directions. The return ends before the roundabout's give-way line.
  const east=source===goricka||source===plemenscina;
  const points=east?gorickaToVojsak:road.points;
  const width=road.width;
  const fx=-Math.sin(pose.yaw),fz=-Math.cos(pose.yaw);
  let nearest=Infinity,index=0,sign=1;
  for(let i=1;i<points.length;i++){
    const [x,z]=points[i-1],[a,b]=points[i],dx=a-x,dz=b-z;
    const length=Math.hypot(dx,dz);
    if(length<.01)continue;
    const t=Math.max(0,Math.min(1,((pose.x-x)*dx+(pose.z-z)*dz)/(length*length)));
    const dot=(dx*fx+dz*fz)/length;
    const score=Math.hypot(pose.x-x-dx*t,pose.z-z-dz*t)+4*(1-Math.abs(dot));
    if(score<nearest){nearest=score;index=i;sign=dot<0?-1:1;}
  }
  const along=sign>0?points:[...points].reverse();
  const start=sign>0?index:points.length-index;
  let lane=rightLane(along,east?easternOffset:width<2.1?0:width*.47).slice(start);
  if(id==='ambulanta'){
    const approach=lane.filter(([x])=>x<=clinicTurn[0]);
    const arrival=rightLane(clinicDrive.points,1);
    return scenicRide(joinLanes([[pose.x,pose.z],...approach],arrival,clinicTurn,7),8,5.4);
  }
  // Continue past the kindergarten instead of stopping in the junction.
  if(source===kindergartenSpar&&sign<0)lane=joinLanes(lane,rightLane([...belosevic].reverse(),1.01),source[0],2.4);
  while(lane.length&&(lane[0][0]-pose.x)*fx+(lane[0][1]-pose.z)*fz<1)lane.shift();
  if(!lane.length)return null;
  lane.unshift([pose.x,pose.z]);
  // The stop bar precedes the zebra at the town hall.
  if(id==='lenart')return scenicRide(lane,10.15);
  // The K-2 map ride descends through Sveta Ana and pulls up before
  // entering the county road. Novaki faces the opposite way, toward DC206.
  if(source===hallRoad?.points&&sign>0)
    return scenicRide(joinLanes(lane,anaRoute.toReversed(),source.at(-1),5),6,6.8);
  if(north)return kostelTour(id,lane);
  if(west)return sopotTour(id,lane);
  if(east)return scenicRide(lane,sign>0?5:21,9.45);
  return scenicRide(lane);
}

// Labels are real buttons for touch and keyboard use. Draw the leader and
// anchor into the cached base only once, behind the current position arrow.
function anchor(project,{id,pose}){
  return id==='kostelgrad'?project(-477,-2226):project(pose.x,pose.z);
}

function anchors(ctx,project,w,h,pins) {
  ctx.save();
  ctx.strokeStyle='#c1a8cd';
  ctx.lineWidth=.65;
  for(const {pose,id,left,top} of pins){
    const [x,y]=anchor(project,{id,pose});
    ctx.setLineDash([1.2,1.8]);
    ctx.beginPath();
    ctx.moveTo(x,y);
    ctx.lineTo(left*w/100,top*h/100);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();ctx.arc(x,y,2.1,0,Math.PI*2);
    ctx.fillStyle='#c1a8cd';ctx.fill();
  }
  ctx.restore();
}

export function mountDestinations(container,jump,more) {
  function buttonFor({id,label,pose}){
    const button=document.createElement('button');
    button.type='button';
    button.dataset.jump=id;
    button.textContent=label;
    button.addEventListener('click',()=>jump(pose,id));
    return button;
  }
  const buttons=new Map(destinations.map(d=>[d.id,buttonFor(d)]));
  const sorted=destinations.slice().sort((a,b)=>a.label.localeCompare(b.label,'hr'));
  function show(pins){
    const visible=new Set(pins.map(pin=>pin.id));
    for(const {id,left,top} of pins){
      const button=buttons.get(id);
      button.style.left=left+'%';button.style.top=top+'%';
      if(button.parentNode!==container)container.append(button);
    }
    let next=null;
    for(let i=sorted.length-1;i>=0;i--){
      const {id}=sorted[i];
      if(visible.has(id))continue;
      const button=buttons.get(id);
      if(button.parentNode!==more||button.nextSibling!==next)more.insertBefore(button,next);
      next=button;
    }
  }
  show(landmarks);
  return show;
}

// Work in percentages of the square so the canvas and HTML buttons use
// the same projection. Keep the centre selectable even in a dense village.
export function localPins(view,previous=[]){
  const project=projection(view,height,height);
  const kept=new Map(previous.map(({id,offset},index)=>[id,{offset,index}]));
  const candidates=destinations.map(d=>{
    const [x,y]=anchor(project,d).map(n=>n*100/height);
    return {d,x,y,distance:Math.hypot(x-50,y-50)};
  }).filter(({x,y})=>x>=1&&y>=1&&x<=99&&y<=99).sort((a,b)=>
    (kept.get(a.d.id)?.index??previous.length)-(kept.get(b.d.id)?.index??previous.length)||a.distance-b.distance);
  const pins=[];
  for(const {d,x,y} of candidates){
    const half=Math.max(10,3+d.label.length*1.23);
    const dx=x<50?-1:1,dy=y<50?-1:1;
    const offsets=[[0,10],[half+4,0],[0,-10],[-half-4,0],
      [half,13],[-half,13],[half,-13],[-half,-13],[0,20],[0,-20]].map(([u,v])=>[u*dx,v*dy]);
    const preferred=kept.get(d.id)?.offset;
    if(preferred)offsets.unshift(preferred);
    for(const offset of offsets){
      const [u,v]=offset;
      const left=clamp(x+u,half,100-half),top=clamp(y+v,7,93);
      if(pins.some(p=>Math.abs(p.left-left)<half+p.half&&Math.abs(p.top-top)<13))continue;
      if(candidates.some(p=>Math.abs(p.x-left)<half&&Math.abs(p.y-top)<6))continue;
      pins.push({...d,left,top,half,offset});
      break;
    }
  }
  return pins;
}

function mapFeatures(lines) {
  return lines.map(points=>({points,...bounds([points])}));
}

function detailedRoads(features,view) {
  const roads=view.scale/localScale>.62?[...features.roads,...features.spurs]:features.roads;
  return features.full&&view!==features.full?[...roads,features.ring]:roads;
}

function roadPoint(features,view,x,z,reach) {
  let best=reach*reach,hit;
  for(const road of detailedRoads(features,view)){
    if(x<road.west-reach||x>road.east+reach||z<road.north-reach||z>road.south+reach)continue;
    for(let i=1;i<road.points.length;i++){
      const [a,b]=road.points[i-1],[c,d]=road.points[i],dx=c-a,dz=d-b;
      const length2=dx*dx+dz*dz;
      if(!length2)continue;
      const t=clamp(((x-a)*dx+(z-b)*dz)/length2,0,1);
      const px=a+t*dx,pz=b+t*dz;
      const gap=(px-x)**2+(pz-z)**2;
      if(gap>=best)continue;
      // Leave space for the car body before a rail at a closed road end.
      if(road.ends.some(({point:[ex,ez]})=>(px-ex)**2+(pz-ez)**2<2.5**2))continue;
      best=gap;
      hit={x:px,z:pz,yaw:Math.atan2(-dx,-dz)};
    }
  }
  return hit;
}

function mapBase(ctx,view,w,h,features,large) {
  const project=projection(view,w,h);
  // A zoom redraw projects thousands of road and parcel corners. Send
  // the coordinates straight to the canvas without an array per point.
  function line(points){
    ctx.beginPath();
    for(let i=0;i<points.length;i++){
      const point=points[i];
      ctx.lineTo(w/2+(point[0]-view.x)*view.scale,h/2+(point[1]-view.z)*view.scale);
    }
  }
  const reachX=(w/2+6)/view.scale,reachZ=(h/2+6)/view.scale;
  const west=view.x-reachX,east=view.x+reachX,north=view.z-reachZ,south=view.z+reachZ;
  const visible=feature=>feature.east>=west&&feature.west<=east
    &&feature.south>=north&&feature.north<=south;
  const roads=detailedRoads(features,view).filter(visible);
  const detail=clamp(view.scale/localScale,0,1);
  const major=large?1.12:1.5+.95*detail,minor=large?.65:.95+.6*detail;

  ctx.fillStyle=background;ctx.fillRect(0,0,w,h);
  ctx.lineJoin=ctx.lineCap='round';
  if(detail>.62){
    drawSurveyWoods(ctx,project,west,north,east,south);
    ctx.fillStyle='#324c3a';
    for(const plot of features.plots)if(visible(plot)){line(plot.points);ctx.fill();}
  }
  for(const [color,areas] of features.areas){
    ctx.fillStyle=color;
    for(const area of areas){
      if(!visible(area)||Math.max(area.east-area.west,area.south-area.north)*view.scale<.75)continue;
      line(area.points);ctx.fill();
    }
  }
  if(detail>.26){
    ctx.strokeStyle='#35788b';
    ctx.lineWidth=1.1+1.35*detail;
    for(const run of features.river){
      if(visible(run)){line(run.points);ctx.stroke();}
    }
  }
  for(const road of roads){
    line(road.points);
    ctx.strokeStyle=background;ctx.lineWidth=(road.route?major:minor)+1.4;ctx.stroke();
  }
  for(const road of roads){
    line(road.points);
    ctx.strokeStyle=road.route?mint:branch;ctx.lineWidth=road.route?major:minor;ctx.stroke();
  }
  // Only the overview needs an enlarged roundabout symbol.
  if(!features.full||view===features.full){
    const [ringX,ringY]=project(circle.x,circle.z);
    const ringR=clamp(circle.radius*view.scale+1.15,1.8,4.7);
    ctx.beginPath();ctx.arc(ringX,ringY,ringR,0,Math.PI*2);
    ctx.fillStyle=background;ctx.fill();
    ctx.strokeStyle=mint;ctx.lineWidth=major;ctx.stroke();
  }
  if(large&&view.scale>=4*features.full.scale){
    ctx.fillStyle=closed;
    for(const road of roads)for(const {point} of road.ends){
      const [x,y]=project(...point);
      ctx.beginPath();ctx.arc(x,y,1.05,0,Math.PI*2);ctx.fill();
    }
  }
  if(detail>.62)drawSurveyTowers(ctx,project,west,north,east,south);
}

function followView(overview) {
  const zoomScale=Math.max(overview.scale,followScale);
  let shown=false,started;
  return (p,now)=>{
    if(shown&&Math.abs(p.speed)>.35)started??=now;
    shown=true;
    if(started===undefined)return overview;
    const t=clamp((now-started)/1100,0,1);
    if(t===0)return overview;
    if(t===1)return {x:p.x,z:p.z,scale:zoomScale};
    const progress=t*t*(3-2*t);
    const scale=overview.scale*(zoomScale/overview.scale)**progress;
    // Move the marker towards the centre in screen space as the roads zoom.
    const blend=(1-progress)*overview.scale/scale;
    return {
      x:p.x+(overview.x-p.x)*blend,
      z:p.z+(overview.z-p.z)*blend,
      scale,
    };
  };
}

function cachedBase(canvas,w,h,features,large) {
  const image=document.createElement('canvas');
  const pixelX=canvas.width/w,pixelY=canvas.height/h;
  // A little extra space lets the map pan without repainting the streets.
  const cacheW=large?w:w*1.4,cacheH=large?h:h*1.4;
  image.width=Math.ceil(cacheW*pixelX);image.height=Math.ceil(cacheH*pixelY);
  const ctx=image.getContext('2d',{alpha:false});
  let cached;
  function crop(view) {
    const ratio=cached.scale/view.scale;
    const sw=w*ratio,sh=h*ratio;
    const sx=(view.x-cached.x)*cached.scale+(cacheW-sw)/2;
    const sy=(view.z-cached.z)*cached.scale+(cacheH-sh)/2;
    return {sx,sy,sw,sh,ratio};
  }
  return (target,view)=>{
    let rect=cached&&crop(view);
    const changedDetail=large&&cached&&((view===features.full)!==(cached===features.full)
      ||(view.scale/localScale>.62)!==(cached.scale/localScale>.62));
    if(!rect||changedDetail||rect.sx<0||rect.sy<0||rect.sx+rect.sw>cacheW||rect.sy+rect.sh>cacheH
      ||rect.ratio<.89||rect.ratio>1.12||(!large&&view.scale===followScale&&rect.ratio!==1)){
      cached=view;
      ctx.setTransform(pixelX,0,0,pixelY,0,0);
      mapBase(ctx,view,cacheW,cacheH,features,large);
      rect=crop(view);
    }
    const {sx,sy,sw,sh}=rect;
    target.drawImage(image,sx*pixelX,sy*pixelY,sw*pixelX,sh*pixelY,0,0,canvas.width,canvas.height);
  };
}

function routePreview() {
  let guide,change,section,path;
  return p=>{
    if(!p.guide){guide=path=null;return path;}
    const nextSection=Math.floor(p.distance/4);
    if(guide===p.guide&&change===p.routeChange&&section===nextSection)return path;
    guide=p.guide;change=p.routeChange;section=nextSection;
    path=new Path2D();
    const end=Math.min(guide.length,p.distance+700);
    for(let s=p.distance;s<end;s+=9){
      const {x,z}=guide.pose(s);
      path.lineTo(x,z);
    }
    const {x,z}=guide.pose(end);
    path.lineTo(x,z);
    return path;
  };
}

function panel(canvas,features,large) {
  const ctx=canvas.getContext('2d',{alpha:false});
  const w=large?height:width,h=height;
  const overview=overviewView(features.extent,w,h,large);
  const viewOf=large?()=>features.view:followView(overview);
  const backgroundAt=cachedBase(canvas,w,h,features,large);
  const route=routePreview();
  let previous='',previousRoute;
  return (p,now=performance.now())=>{
    if(!p||![p.x,p.z,p.yaw].every(Number.isFinite))return;
    const view=viewOf(p,now);
    const [x,y]=projection(view,w,h)(p.x,p.z);
    const px=clamp(x,6,w-6),py=clamp(y,6,h-6);
    const path=route(p);
    const key=[Math.round(px*5),Math.round(py*5),Math.round(p.yaw*22),
      Math.round(view.x*view.scale*5),Math.round(view.z*view.scale*5),view.scale].join(',');
    if(key===previous&&path===previousRoute)return;
    previous=key;previousRoute=path;
    backgroundAt(ctx,view);
    ctx.save();
    ctx.scale(canvas.width/w,canvas.height/h);
    if(path){
      ctx.save();
      ctx.translate(w/2,h/2);ctx.scale(view.scale,view.scale);ctx.translate(-view.x,-view.z);
      ctx.lineJoin=ctx.lineCap='round';
      ctx.strokeStyle=background;ctx.lineWidth=(large?3.2:5)/view.scale;ctx.stroke(path);
      ctx.strokeStyle='#ffd45e';ctx.lineWidth=(large?2:3.2)/view.scale;ctx.stroke(path);
      ctx.restore();
    }
    if(large)anchors(ctx,projection(view,w,h),w,h,features.pins);
    else compass(ctx);
    if(large&&(x<0||y<0||x>w||y>h)){ctx.restore();return;}
    ctx.translate(px,py);ctx.rotate(-p.yaw);
    if(large)ctx.scale(.76,.76);else ctx.scale(1.35,1.35);
    ctx.beginPath();ctx.moveTo(0,-5);ctx.lineTo(3.7,3.8);ctx.lineTo(0,2.4);ctx.lineTo(-3.7,3.8);ctx.closePath();
    ctx.lineJoin='round';ctx.lineWidth=3.15;ctx.strokeStyle='#0a1a22';ctx.stroke();
    ctx.lineWidth=1.35;ctx.strokeStyle='#f8fcf8';ctx.stroke();
    ctx.fillStyle='#ff3434';ctx.fill();
    ctx.restore();
  };
}

export function createNavigation(map,large) {
  const roads=[...availableRoads].sort((a,b)=>Number(!!a.route)-Number(!!b.route));
  const spurs=[
    ...kostelAccess.flatMap((road,i)=>eastKostel.includes(road)||!kostelSideExits[i]?[]:[availableRoad(road,[kostelSideExits[i]])]),
    ...sopotAccess.flatMap((road,i)=>sopotSideExits[i]&&(i||!kunagora)?[availableRoad(road,[sopotSideExits[i]])]:[]),
    ...[sopotLane,...sopotSpurs].map(points=>({points,ends:[]})),
  ];
  for(const [i,[s,,width,path]] of plemenscinaLanes.entries()){
    if(anaApproach&&s===3522)continue;
    if(businRoads.some(road=>road.lane===plemenscinaLanes[i]))continue;
    spurs.push(availableRoad({points:[easternSection(s)(0),...path],width:width/2},[plemenscinaSideExits[i]].filter(Boolean)));
  }
  // Golčeci continues the short paved driveway at the blue hydrant.
  const golceci=ridgeLanes.find(road=>road.id==='golceci');
  if(golceci)spurs.push({points:[easternSection(2970.5)(0),golceci.points[0]],ends:[]});
  const [[south,,,p],[north,,,q]]=studenacMouths;
  spurs.push(availableRoad({points:[easternSection(south)(0),...p,...q.toReversed(),easternSection(north)(0)]},[]));
  const located=road=>({...road,...bounds([road.points])});
  const river=[...reachCourse(0)].reverse().slice(0,-1).concat(northCourse);
  const reaches=course=>Array.from({length:Math.ceil((course.length-1)/36)},(_,i)=>
    course.slice(i*36,i*36+37).map(({x,z})=>[x,z]));
  const features={
    extent:bounds(roads.map(road=>road.points)),
    roads:roads.map(located),
    spurs:spurs.map(located),
    plots:mapFeatures(vineyardOutlines),
    river:mapFeatures([...reaches(river),...reaches(sopotCourse),...countyStreams,
      ...jugStreams.flatMap(stream=>reaches(stream.sections))]),
    areas:[
      ['#23483f',mapFeatures(greens)],
      ['#367b93',mapFeatures([shoreline,poolShore])],
      ['#23483f',mapFeatures([island])],
      ['#2d4956',mapFeatures(footprints.concat(northFootprints,sopotFootprints,easternFootprints,jugFootprints))],
    ],
  };
  const update=panel(map,features,false);
  if(!large)return update;
  const full=overviewView(features.extent,height,height,true);
  const sheet={...features,full,ring:located({points:ring,route:true,ends:[]}),pins:landmarks,view:full};
  let overview;
  update.overview=(p,view=full)=>{
    overview??=panel(large,sheet,true);
    if(sheet.view!==view){
      sheet.view=view;
      sheet.pins=view===full?landmarks:localPins(view,sheet.pins.filter(pin=>pin.offset));
    }
    overview(p);
    return sheet.pins;
  };
  update.fullView=full;
  update.mapSize=height;
  update.roadPoint=(view,x,z,reach)=>roadPoint(sheet,view,x,z,reach);
  return update;
}
