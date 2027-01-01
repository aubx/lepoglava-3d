import {Frustum,Matrix4,Sphere,Vector3} from 'three';
import {createPatrolCar} from './police-car.js';
import {createPatrolShadow} from './patrol-shadow.js';
import {radians} from './driving.js';
import {planPatrolRoute,planPatrolOvertake,planPatrolExit} from './patrol-route.js';
import {elevation} from './site.js';
import {localWalls as footprints} from '../src/route-data.js';

const radius=.68;
// Half extents of the body, the roof lamps in its own frame and the camera bounds.
const police={create:createPatrolCar,width:.92,length:2.27,lamp:[.31,1.565,.2],reach:2.85};

// Test the Fićo's three rounded sections against the moving response vehicle.
function hitPatrol({width,length},owner,pose,x,z,yaw){
  const [cos,sin]=[Math.cos(pose.yaw),Math.sin(pose.yaw)];
  const [carCos,carSin]=[Math.cos(yaw),Math.sin(yaw)];
  let best=null;
  for(const offset of [-.99,0,.99]){
    const dx=x+offset*carSin-pose.x,dz=z+offset*carCos-pose.z;
    const u=dx*cos-dz*sin,v=dx*sin+dz*cos;
    const wide=width-Math.abs(u),long=length-Math.abs(v);
    let nx=Math.sign(u||1)*Math.max(0,-wide),nz=Math.sign(v||1)*Math.max(0,-long);
    const gap=Math.hypot(nx,nz);
    if(gap>=radius)continue;
    let depth=radius-gap;
    if(gap){nx/=gap;nz/=gap;}
    else if(wide<long){nx=Math.sign(u||1);depth+=wide;}
    else{nz=Math.sign(v||1);depth+=long;}
    if(!best||depth>best.depth){
      const targetX=nx ? Math.sign(nx)*width : Math.max(-width,Math.min(width,u));
      const targetZ=nz ? Math.sign(nz)*length : Math.max(-length,Math.min(length,v));
      const outwardX=nx*cos+nz*sin,outwardZ=nz*cos-nx*sin;
      const localX=radius*(outwardZ*carSin-outwardX*carCos);
      const localZ=offset-radius*(outwardX*carSin+outwardZ*carCos);
      best={nx:outwardX,nz:outwardZ,depth,localX,localZ,owner,targetX,targetZ};
    }
  }
  return best;
}

// Test sightlines to the roof and either side. A footprint counts only when the
// ray crosses its ground floor, which keeps elevated cameras out of this case.
function behindBuilding(camera,x,y,z){
  const {x:ox,y:oy,z:oz}=camera.position;
  const dx=x-ox,dz=z-oz;
  const minX=Math.min(ox,x),maxX=Math.max(ox,x),minZ=Math.min(oz,z),maxZ=Math.max(oz,z);
  for(const ring of footprints){
    for(let i=0;i<ring.length;i++){
      const [a,b]=ring[i],[c,d]=ring[(i+1)%ring.length];
      if(Math.max(a,c)<minX||Math.min(a,c)>maxX||Math.max(b,d)<minZ||Math.min(b,d)>maxZ)continue;
      const u=c-a,v=d-b,det=dx*v-dz*u;
      if(Math.abs(det)<.001)continue;
      const t=((a-ox)*v-(b-oz)*u)/det;
      if(t<.04||t>.94)continue;
      const along=((a-ox)*dz-(b-oz)*dx)/det;
      if(along<0||along>1)continue;
      const height=oy+(y-oy)*t-elevation(ox+dx*t,oz+dz*t);
      if(height>.3&&height<2.1)return true;
    }
  }
  return false;
}

// A vehicle that stays waits at the scene until it is dismissed.
export function createPoliceResponse(scene,contact,reducedMotion,camera,patrolLight=()=>{},model=null,kind=police){
  const staticHit=contact.hit;
  const staticDamage=contact.damage;
  const frustum=new Frustum(),projection=new Matrix4(),bounds=new Sphere(new Vector3(),kind.reach);
  const owner={},collide=(pose,x,z,yaw)=>hitPatrol(kind,owner,pose,x,z,yaw);
  // Leave room to reverse out of a crash. This larger envelope only affects
  // the responder's driving decisions, never the player's physical contact.
  const buffer={width:kind.width+.45,length:kind.length+2.25};
  const close=(at,p)=>hitPatrol(buffer,owner,at,p.x,p.z,p.yaw);
  const lampPosition=new Vector3();
  let rolled=0;
  let patrol=null,shadow=null,route=null,pose=null,phase='idle';
  let lastIncident=-Infinity,lastUpdate=0,clock=0,duration=0,stopUntil=0,blockedSince=null,nextVisibility=0;
  contact.hit=(x,z,yaw)=>staticHit(x,z,yaw)??(pose?collide(pose,x,z,yaw):null);
  contact.damage=(x,z,speed,hit)=>{
    staticDamage(x,z,speed,hit);
    if(hit?.owner===owner)patrol.damage(hit.targetX,hit.targetZ,speed);
  };

  function canDrive({x,z,yaw}){
    if(contact.ground(x,z).soft)return false;
    const s=Math.sin(yaw),c=Math.cos(yaw);
    for(const offset of [-.62,0,.62]){
      const u=x+s*offset,v=z+c*offset;
      if(staticHit(u,v,yaw)||contact.ground(u,v).soft)return false;
    }
    return true;
  }

  function readCamera(){
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
  }

  function hidden({x,z}){
    const y=contact.ground(x,z).height+1.05;
    bounds.center.set(x,y,z);
    if(!frustum.intersectsSphere(bounds))return true;
    const dx=x-camera.position.x,dz=z-camera.position.z,distance=Math.hypot(dx,dz);
    if(distance<18)return false;
    const sx=2.4*dz/distance,sz=-2.4*dx/distance;
    return behindBuilding(camera,x,y+.8,z)&&behindBuilding(camera,x-sx,y+.8,z-sz)
      &&behindBuilding(camera,x+sx,y+.8,z+sz);
  }

  function place(next,travel=0){
    const {x,z,yaw}=next;
    const before=patrol.root.position.y;
    shadow.place(x,z,yaw);
    if(travel){
      const step=Math.sign(travel)*Math.hypot(travel,patrol.root.position.y-before);
      rolled+=step;
      const wheelbase=kind.shadow?kind.shadow.axle*2:2.69;
      const steer=Math.atan(wheelbase*radians(yaw-pose.yaw)/step);
      patrol.roll(rolled,Math.max(-.55,Math.min(.55,steer)));
    }
    patrol.root.visible=true;
    pose=next;
  }

  // Build off scene so preparing the model cannot dispatch a vehicle or
  // leave a shadow or collision obstacle at the origin.
  function prepare(){
    if(!patrol){
      patrol=model??kind.create();
      shadow=createPatrolShadow(patrol.root,contact.ground,kind.shadow);
      patrol.root.visible=false;
    }
    return patrol.root;
  }

  function drive(path,time,direction,overtake=false){
    const root=prepare();
    if(!root.parent)scene.add(root);
    let distance=0;
    route=path.map((point,index)=>{
      const previous=path[index-1];
      if(previous)distance+=Math.hypot(point.x-previous.x,point.z-previous.z);
      return {...point,distance};
    });
    phase=direction;
    clock=0;lastUpdate=time;blockedSince=null;
    duration=overtake?Math.max(3,distance/21):direction==='reverse'?Math.max(2,distance/3):
      Math.max(2,Math.min(4.5,distance/(direction==='approach'?13.5:9)));
    place(route[0]);
  }

  function respond(p,time,overtake=false){
    if(time-lastIncident<14)return false;
    lastIncident=time;
    readCamera();
    if(!pose||hidden(pose)){
      let path=overtake?planPatrolOvertake(p,next=>!close(next,p)&&canDrive(next),hidden):[];
      overtake=path.length>0;
      if(!overtake)path=planPatrolRoute(p,canDrive,hidden);
      // Someone waiting for help may watch it arrive.
      if(!path.length&&kind.stays)path=planPatrolRoute(p,canDrive,()=>true);
      // Brake to a stop before the driver if the chosen lane is occupied.
      const blocked=path.findIndex(point=>close(point,p));
      if(blocked>=0)path.length=blocked;
      if(path.length>1)drive(path,time,'approach',overtake);
    }else if(phase==='idle'){
      phase='parked';
      stopUntil=time+4.5;
    }
    return true;
  }

  function along(distance){
    const i=route.findIndex((point,index)=>index>0&&point.distance>=distance);
    const a=route[i-1],b=route[i];
    const fraction=(distance-a.distance)/(b.distance-a.distance);
    return {distance,x:a.x+(b.x-a.x)*fraction,z:a.z+(b.z-a.z)*fraction,
      yaw:radians(a.yaw+radians(b.yaw-a.yaw)*fraction)};
  }

  function finishDrive(time){
    route=null;
    phase=phase==='approach'?'parked':'idle';
    stopUntil=time+4.5;
  }

  // A driver may have moved into the planned path. Never close the gap
  // once inside the buffer, but allow a vehicle already there to pull away.
  function blockedByDriver(next,p){
    if(collide(next,p.x,p.z,p.yaw))return true;
    return close(next,p)&&Math.hypot(next.x-p.x,next.z-p.z)<Math.hypot(pose.x-p.x,pose.z-p.z);
  }

  function leave(time,p){
    readCamera();
    const clear=next=>!blockedByDriver(next,p)&&canDrive(next);
    const exit=planPatrolExit(pose,clear,hidden);
    if(exit.length)return drive(exit,time,'departure');
    const retreat=planPatrolExit(pose,clear,hidden,true);
    if(retreat.length)return drive(retreat,time,'reverse');
    // Both ends are blocked. Recheck while the car remains in the way.
    phase='idle';route=null;nextVisibility=time+1;
  }

  function update(time,p,night=0){
    if(!pose)return;
    if(route){
      const nextClock=Math.min(duration,clock+Math.max(0,time-lastUpdate));
      const t=nextClock/duration;
      // Enter at speed and brake for the stop. Pull away from rest afterwards.
      const u=phase==='approach'?(t-Math.max(0,t-.65)**2/.70)/.825:t*t*(3-2*t);
      const end=route.at(-1).distance*Math.min(1,u);
      // A slow frame can cover several metres. Check the intervening
      // positions too so the patrol cannot jump through a moving car.
      let next=pose;
      while(next.distance<end){
        const sample=along(Math.min(end,next.distance+.5));
        if(blockedByDriver(sample,p))break;
        next=sample;
      }
      if(next!==pose)place(next,(next.distance-pose.distance)*(phase==='reverse'?-1:1));
      if(next.distance<end){
        blockedSince??=time;
        if(time-blockedSince>.6){
          if(kind.stays)finishDrive(time);
          else leave(time,p);
        }
      }else{
        clock=nextClock;blockedSince=null;
        if(clock>=duration)finishDrive(time);
      }
      lastUpdate=time;
    }else if(phase==='parked'&&!kind.stays&&(time>=stopUntil||close(pose,p))){
      leave(time,p);
    }else if(phase==='idle'&&time>=nextVisibility){
      nextVisibility=time+1;
      readCamera();
      if(hidden(pose))return dismiss();
      if(close(pose,p))leave(time,p);
    }
    if(phase==='idle')return clearLights();
    const steady=reducedMotion.matches;
    const side=patrol.flash((time-lastIncident)*.5,steady,night);
    if(side===null)return patrolLight(0,0,0,0,patrol.root);
    const [lx,ly,lz]=kind.lamp;
    patrol.root.localToWorld(lampPosition.set(side*lx,ly,lz));
    patrolLight(lampPosition.x,lampPosition.y,lampPosition.z,steady?.36:1,patrol.root);
  }

  // The scene has one emergency light, so an absent vehicle must leave it alone.
  function clearLights(){
    if(!patrol)return;
    patrol.flash(null);
    patrolLight(0,0,0,0,patrol.root.visible?patrol.root:null);
  }

  function dismiss(){
    if(patrol)patrol.root.visible=false;
    clearLights();
    route=null;pose=null;phase='idle';
    if(kind.stays)lastIncident=-Infinity;
  }

  return {prepare,respond,update,dismiss,clearLights,get active(){return phase!=='idle';},get arrived(){return phase==='parked';}};
}
