import {elevation} from './site.js';

// Test once at rest, after the camera matrices have been updated. Keep the
// original Klet parking bay available even when facing along the lane.
export function valleyView(p,camera){
  if(Math.abs(p.x-1158)<8&&Math.abs(p.z-573)<12)return true;
  const eye=camera.position;
  if(eye.y<16||elevation(p.x,p.z)<12)return false;
  const point=eye.clone();
  // Church, centre and southern valley. Require a clear ray to at least
  // one visible landmark, rather than a list of eligible hillside roads.
  for(const [x,y,z] of [[-53,21,-26],[0,6,190],[85,3,510]]){
    point.set(x,y,z).project(camera);
    if(Math.abs(point.x)>.95||Math.abs(point.y)>1||Math.abs(point.z)>1)continue;
    const dx=x-eye.x,dz=z-eye.z,d=Math.hypot(dx,dz);
    if(d<95||eye.y-y<3)continue;
    let s=10;
    for(;s<d;s+=Math.max(14,d/60)){
      const t=s/d;
      if(elevation(eye.x+dx*t,eye.z+dz*t)>eye.y+(y-eye.y)*t+1)break;
    }
    if(s>=d)return true;
  }
  return false;
}
