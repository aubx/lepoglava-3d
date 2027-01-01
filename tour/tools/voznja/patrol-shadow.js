import * as T from 'three';
import {contactMaterial} from './parked.js';

// The patrol's wheels are near x=±.78 and z=±1.35 in police-car.js; other
// response vehicles pass their own half track, half wheelbase and outline.
// A small ground-conforming grid uses the same soft shadow as parked cars.
export function createPatrolShadow(root,ground,{track=.78,axle=1.35,width=2.55,length=5.24}={}) {
  const columns=4,rows=6,stride=columns+1;
  const count=stride*(rows+1),positions=new Float32Array(count*3);
  const road=new Float32Array(count*2),patches=new Float32Array(count*4);
  const rear=new Float32Array(count),indices=[];
  let vertex=0;
  for(let row=0;row<=rows;row++)for(let col=0;col<=columns;col++){
    const u=(col/columns-.5)*width,v=(row/rows-.5)*length;
    road.set([u,v],vertex*2);
    patches.set([width,length,track,-axle],vertex*4);
    rear[vertex]=axle;
    if(row<rows&&col<columns)indices.push(vertex,vertex+stride,vertex+1,vertex+1,vertex+stride,vertex+stride+1);
    vertex++;
  }
  const geometry=new T.BufferGeometry();
  const position=new T.BufferAttribute(positions,3).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('position',position);
  geometry.setAttribute('roadPoint',new T.BufferAttribute(road,2));
  geometry.setAttribute('contactPatch',new T.BufferAttribute(patches,4));
  geometry.setAttribute('rearContact',new T.BufferAttribute(rear,1));
  geometry.setIndex(indices);
  const shadow=new T.Mesh(geometry,contactMaterial());
  shadow.name='Sjena policijskog vozila';
  shadow.userData.contactShadow=true;
  shadow.userData.noCollision=true;
  shadow.frustumCulled=false;
  shadow.renderOrder=1;
  root.add(shadow);
  const point=new T.Vector3(),inverse=new T.Quaternion();
  let previous=null;
  function place(x,z,yaw){
    if(previous&&previous.x===x&&previous.z===z&&previous.yaw===yaw)return;
    previous={x,z,yaw};
    const c=Math.cos(yaw),s=Math.sin(yaw);
    const height=(u,v)=>ground(x+c*u+s*v,z-s*u+c*v).height;
    const fl=height(-track,-axle),fr=height(track,-axle),rl=height(-track,axle),rr=height(track,axle);
    const center=height(0,0);
    const valid=[fl,fr,rl,rr].every(Number.isFinite);
    const pitch=valid?Math.atan(((fl+fr)-(rl+rr))*.5/(2*axle)):0;
    const bank=valid?Math.atan(((fr+rr)-(fl+rl))*.5/(2*track)):0;
    root.position.set(x,(valid?(fl+fr+rl+rr)*.25:Number.isFinite(center)?center:0)+.014,z);
    root.rotation.set(pitch,yaw,bank,'YXZ');
    inverse.copy(root.quaternion).invert();
    for(let i=0;i<count;i++){
      const u=road[i*2],v=road[i*2+1],px=x+c*u+s*v,pz=z-s*u+c*v;
      const surface=ground(px,pz).height;
      // Reject discontinuities such as a nearby retaining wall.
      point.set(u,0,v).applyQuaternion(root.quaternion);
      const plane=root.position.y+point.y;
      const floor=Number.isFinite(surface)&&Math.abs(surface-plane)<.35?surface:plane;
      point.set(px-root.position.x,floor+.006-root.position.y,pz-root.position.z).applyQuaternion(inverse);
      position.setXYZ(i,point.x,point.y,point.z);
    }
    position.needsUpdate=true;
  }
  return {place,shadow};
}
