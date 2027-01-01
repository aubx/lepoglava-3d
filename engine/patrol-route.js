import {nearestRoad} from './driving.js';
import {driveRoads} from './site.js';

function segments(points){
  const result=[];
  let station=0;
  for(let i=1;i<points.length;i++){
    const [x,z]=points[i-1],[endX,endZ]=points[i];
    const length=Math.hypot(endX-x,endZ-z);
    if(!length)continue;
    result.push({x,z,dx:(endX-x)/length,dz:(endZ-z)/length,length,station});
    station+=length;
  }
  return result;
}

const roads=new Map();
function roadSegments(index){
  if(!roads.has(index))roads.set(index,segments(driveRoads[index].points));
  return roads.get(index);
}

function join(line,x,z,fx,fz){
  let best=null;
  for(const seg of line){
    const t=Math.max(0,Math.min(seg.length,(x-seg.x)*seg.dx+(z-seg.z)*seg.dz));
    const distance=Math.hypot(seg.x+t*seg.dx-x,seg.z+t*seg.dz-z);
    const dot=seg.dx*fx+seg.dz*fz;
    const cost=distance+(1-Math.abs(dot))*1.65;
    if(!best||cost<best.cost)best={station:seg.station+t,sign:dot<0?-1:1,distance,cost};
  }
  return best;
}

// Offset each vertex along the bisector so both segments share a lane endpoint.
function lane(line,offset){
  const vertices=line.map((seg,i)=>{
    const prev=line[Math.max(0,i-1)];
    const scale=offset/Math.max(.5,1+prev.dx*seg.dx+prev.dz*seg.dz);
    return [seg.x+(prev.dz+seg.dz)*scale,seg.z-(prev.dx+seg.dx)*scale];
  });
  const last=line.at(-1);
  vertices.push([last.x+last.dx*last.length+last.dz*offset,last.z+last.dz*last.length-last.dx*offset]);
  return segments(vertices);
}

function sample(line,station,sign){
  const seg=line.find(s=>station<=s.station+s.length);
  if(station<0||!seg)return null;
  const t=station-seg.station;
  return {x:seg.x+t*seg.dx,z:seg.z+t*seg.dz,yaw:Math.atan2(-sign*seg.dx,-sign*seg.dz)};
}

function approach(line,origin,start,stop,p,canDrive,hidden){
  const first=origin.station+origin.sign*start;
  const delta=origin.sign*(stop-start);
  const count=Math.ceil(Math.abs(delta)/1.8);
  const route=[];
  for(let i=0;i<=count;i++){
    const pose=sample(line,first+delta*i/count,Math.sign(delta));
    if(!pose)return [];
    if(i===0&&(Math.hypot(pose.x-p.x,pose.z-p.z)<18||!hidden(pose)))return [];
    if(!canDrive(pose))return [];
    route.push(pose);
  }
  return route;
}

// Pass a driver who keeps going at the far edge of the road and pull up in
// front. Stop well beyond the distance the car covers meanwhile, as it may
// still gain speed. The caller leaves room round the driver in canDrive.
export function planPatrolOvertake(p,canDrive,hidden){
  const road=nearestRoad(p.x,p.z,p.yaw),line=roadSegments(road.index);
  const origin=join(line,road.x,road.z,road.dx,road.dz);
  const edge=Math.min(2.2,road.width-1.05),lead=Math.min(60,6*Math.max(0,p.speed||0));
  for(const side of road.lateral>0?[1,-1]:[-1,1]){
    const path=lane(line,edge*origin.sign*side);
    const anchor=join(path,p.x,p.z,road.dx,road.dz);
    for(const share of [1,.7,.4])for(const distance of [35,42,28,21]){
      const route=approach(path,anchor,-distance,12+lead*share,p,canDrive,hidden);
      if(route.length)return route;
    }
  }
  return [];
}

export function planPatrolRoute(p,canDrive,hidden){
  const road=nearestRoad(p.x,p.z,p.yaw);
  let candidates=[road.index,...driveRoads.keys()].filter((index,i)=>i===0||index!==road.index);
  // The patrol does not fit on a single-lane link. Send it along a wider road
  // that the link leads to, starting with those ahead of the driver, and stop
  // it short of the mouth so that the way out stays clear.
  const narrow=driveRoads[road.index].width<2.5,reach=narrow?16:4;
  if(narrow){
    const fx=-Math.sin(p.yaw),fz=-Math.cos(p.yaw);
    candidates=candidates.filter(index=>driveRoads[index].width>=2.5&&roadSegments(index).length).map(index=>{
      const {distance,station}=join(roadSegments(index),p.x,p.z,fx,fz);
      const at=sample(roadSegments(index),station,1);
      return {index,distance,ahead:!!at&&(at.x-p.x)*fx+(at.z-p.z)*fz>distance*.6};
    }).filter(({distance})=>distance<reach).sort((a,b)=>b.ahead-a.ahead||a.distance-b.distance).map(({index})=>index);
  }
  const preferredStop=6+Math.max(0,Math.min(12,(p.speed||0)*1.1));
  for(const index of candidates){
    if(driveRoads[index].width<2.5)continue;
    const line=roadSegments(index);
    if(!line.length)continue;
    const primary=index===road.index;
    const fx=primary?road.dx:-Math.sin(p.yaw),fz=primary?road.dz:-Math.cos(p.yaw);
    const origin=join(line,primary?road.x:p.x,primary?road.z:p.z,fx,fz);
    if(!primary&&origin.distance>reach)continue;
    for(const direction of [1,-1]){
      for(const side of [1,-1]){
        const path=lane(line,1.45*origin.sign*side);
        const near=join(path,p.x,p.z,fx,fz);
        // The driver leaves the link further along, where the nose points.
        const anchor=narrow?join(path,p.x+fx*near.distance*1.15,p.z+fz*near.distance*1.15,fx,fz):near;
        for(const stop of narrow?[-6*direction,-5*direction]:direction===1?[preferredStop,6,4]:[7,5,-4]){
          for(const distance of [35,42,28,21]){
            const route=approach(path,anchor,-direction*distance,stop,p,canDrive,hidden);
            if(route.length)return route;
          }
        }
      }
    }
  }
  return [];
}

export function planPatrolExit(p,canDrive,hidden,reverse=false){
  const road=nearestRoad(p.x,p.z,p.yaw);
  const line=roadSegments(road.index);
  const origin=join(line,road.x,road.z,road.dx,road.dz);
  const path=lane(line,-road.lateral*origin.sign);
  const anchor=join(path,p.x,p.z,road.dx,road.dz);
  const route=[p];
  // Back out in the same lane, keeping the nose pointed the original way.
  const travel=reverse?-anchor.sign:anchor.sign;
  for(let distance=1.8;distance<=(reverse?14.4:45);distance+=1.8){
    const pose=sample(path,anchor.station+travel*distance,anchor.sign);
    if(!pose||!canDrive(pose))break;
    route.push(pose);
    if(distance>9&&hidden(pose))return route;
  }
  // Even a short retreat can give a boxed-in driver room to turn.
  return route.length>=(reverse?3:7)?route:[];
}
