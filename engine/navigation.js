import {startZ,churchStop,southStation,southBend,roadEnds,belostenca,roadStations,roadHalfWidth,streetLabel,localWalls,localPark,drivePoseAt,roadStation,routePoints} from '../src/route-data.js';
import {routeFrom} from './tour.js';

const width=130,height=164;
const background='#152c39',mint='#88e9d2',branch='#8ca9b9',closed='#c3a871';
export const availableRoads=[
  {name:streetLabel,points:[...routePoints(roadStations[0]+4,19),...southBend.slice(1,-1),roadEnds[1].point],width:roadHalfWidth,ends:roadEnds.slice(0,2)},
  {name:'Ulica Ivana Belostenca',points:[roadEnds[2].point,[belostenca.x,belostenca.z],[0,belostenca.z]],width:belostenca.width/2,ends:[roadEnds[2]]},
  {name:streetLabel,points:routePoints(churchStop,southStation),width:roadHalfWidth,route:true,ends:[]},
];

function bounds(lines) {
  let west=Infinity,east=-Infinity,north=Infinity,south=-Infinity;
  for(const points of lines)for(const [x,z] of points){
    west=Math.min(west,x);east=Math.max(east,x);
    north=Math.min(north,z);south=Math.max(south,z);
  }
  return {west,east,north,south};
}

const localScale=height/460;
const followScale=height/95;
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

function compass(ctx) {
  ctx.fillStyle='#213e4c';
  ctx.beginPath();ctx.arc(116.5,13.5,8,0,Math.PI*2);ctx.fill();
  ctx.fillStyle=mint;
  ctx.save();ctx.translate(116.5,11);ctx.rotate(.74);
  ctx.beginPath();ctx.moveTo(0,-4.4);ctx.lineTo(2.5,0);ctx.lineTo(-2.5,0);ctx.fill();ctx.restore();
  ctx.fillStyle='#e7f2f1';ctx.font='700 7.8px system-ui, sans-serif';ctx.textAlign='center';
  ctx.fillText('N',116.5,18.3);
}

export const destinations=[
  {id:'dom-kulture',label:'Dom kulture',station:startZ,pose:drivePoseAt(startZ),left:74,top:84},
  {id:'crkva',label:'Crkva i samostan',station:churchStop,pose:drivePoseAt(churchStop,1),left:54,top:15},
  {id:'belostenca',label:'Belostenca',station:southStation,pose:drivePoseAt(southStation),left:46,top:92},
];
export const landmarks=destinations;
export function panoramaFrom(id){
  const destination=destinations.find(d=>d.id===id);
  return destination?routeFrom(destination.station,id!=='crkva'):null;
}

// Labels are real buttons for touch and keyboard use. Draw the leader and
// anchor into the cached base only once, behind the current position arrow.
function anchor(project,{id,pose}){
  return project(pose.x,pose.z);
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

const detailedRoads=features=>features.roads;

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
      hit=road.route?drivePoseAt(roadStation(px,pz).station):{x:px,z:pz,yaw:Math.atan2(-dx,-dz)};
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
  if(large&&view.scale>=4*features.full.scale){
    ctx.fillStyle=closed;
    for(const road of roads)for(const {point} of road.ends){
      const [x,y]=project(...point);
      ctx.beginPath();ctx.arc(x,y,1.05,0,Math.PI*2);ctx.fill();
    }
  }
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
  const features={
    extent:bounds(availableRoads.map(r=>r.points)),
    roads:availableRoads.map(road=>({...road,...bounds([road.points])})),
    river:[],areas:[['#23483f',mapFeatures(localPark)],['#2d4956',mapFeatures(localWalls)]],
  };
  const update=panel(map,features,false);
  if(!large)return update;
  const full=overviewView(features.extent,height,height,true);
  const sheet={...features,full,pins:landmarks,view:full};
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
