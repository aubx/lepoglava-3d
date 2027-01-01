import {beginBend,endBend,registerBend} from './bend-streams.js';
const spansByMesh=new WeakMap(),noSpans=[];
const tileSize=4;
const tileKey=(x,z)=>Math.floor(x/tileSize)+16384*Math.floor(z/tileSize);

// The sign builders emit world-space vertices. Every part of an assembly
// shares its pivot, including the printed faces, brackets and multiple posts.
export function bendableSign(x,y,z,feet=[[x,z,.06]]) {
  return {x,y:y+.055,z,feet,spans:[]};
}

// Place the hinge a shaft radius above the paving so a folded post lies flat.
export function bendableDelineator(x,y,z,radius) {
  const post=bendableSign(x,y,z,[[x,z,radius]]);
  post.y=y+radius;
  post.restClearance=radius+.008;
  return post;
}

export function recordSignSpan(spans,sign,first,end) {
  const last=spans.at(-1);
  if(last?.sign===sign&&last.end===first)last.end=end;
  else spans.push({sign,first,end});
}

export function attachSignSpans(mesh,spans) {
  if(!spans.length)return;
  spansByMesh.set(mesh,spans);
  for(const {sign,first,end} of spans){
    const part={mesh,first,end};
    sign.spans.push(part);
    registerBend(part);
  }
}

export const signSpans=mesh=>spansByMesh.get(mesh)??noSpans;

function prepare(sign) {
  let height=0;
  for(const part of sign.spans) {
    const {mesh}=part;
    const geo=mesh.geometry;
    // A phone lays the batch beside others in streams they share.
    const base=geo.userData.base??0,first=part.first+base,end=part.end+base;
    beginBend(part);
    part.position=geo.attributes.position.array.slice(first*3,end*3);
    part.normal=geo.attributes.normal.array.slice(first*3,end*3);
    let extent=0;
    for(let i=0;i<part.position.length;i+=3) {
      const x=part.position[i]-sign.x,y=part.position[i+1]-sign.y,z=part.position[i+2]-sign.z;
      height=Math.max(height,y);
      extent=Math.max(extent,x*x+y*y+z*z);
    }
    if(!geo.boundingSphere)geo.computeBoundingSphere();
    const sphere=geo.boundingSphere;
    const pivotDistance=Math.hypot(sphere.center.x-sign.x,sphere.center.y-sign.y,sphere.center.z-sign.z);
    sphere.radius=Math.max(sphere.radius,pivotDistance+Math.sqrt(extent));
  }
  return height;
}

function rotateSign(sign,angle) {
  const {x,y,z,dx,dz}=sign;
  const c=Math.cos(angle),s=Math.sin(angle);
  for(const {mesh,first:from,end:to,position,normal} of sign.spans) {
    const pos=mesh.geometry.attributes.position,norm=mesh.geometry.attributes.normal;
    const base=mesh.geometry.userData.base??0,first=from+base,end=to+base;
    for(let i=0;i<position.length;i+=3) {
      const u=position[i]-x,h=position[i+1]-y,v=position[i+2]-z;
      if(h<=0)continue; // keep the bottom of the post planted
      const along=u*dx+v*dz;
      const shift=along*(c-1)+h*s;
      const at=first+i/3;
      pos.setXYZ(at,x+u+dx*shift,y+h*c-along*s,z+v+dz*shift);
      const nx=normal[i],ny=normal[i+1],nz=normal[i+2];
      const n=nx*dx+nz*dz,ns=n*(c-1)+ny*s;
      norm.setXYZ(at,nx+dx*ns,ny*c-n*s,nz+dz*ns);
    }
    for(const attr of [pos,norm]){
      attr.addUpdateRange(first*3,(end-first)*3);
      attr.needsUpdate=true;
    }
  }
}

export function signContacts(signs,ground,halfWidth,halfLength,rounding) {
  const tiles=new Map(),moving=new Set();
  const carReach=Math.hypot(halfWidth,halfLength)+rounding;
  for(const sign of signs)for(const foot of sign.feet) {
    const [x,z,r]=foot,reach=carReach+r;
    const minX=Math.floor((x-reach)/tileSize),maxX=Math.floor((x+reach)/tileSize);
    const minZ=Math.floor((z-reach)/tileSize),maxZ=Math.floor((z+reach)/tileSize);
    for(let j=minZ;j<=maxZ;j++)for(let i=minX;i<=maxX;i++) {
      const key=i+16384*j;
      if(!tiles.has(key))tiles.set(key,[]);
      tiles.get(key).push({sign,foot});
    }
  }

  function strike(from,x,z,yaw) {
    const entries=tiles.get(tileKey(x,z));
    if(!entries||x===from.x&&z===from.z)return false;
    const c=Math.cos(yaw),s=Math.sin(yaw);
    const oldC=Math.cos(from.yaw),oldS=Math.sin(from.yaw);
    let struck=false;
    for(const {sign,foot:[px,pz,radius]} of entries) {
      if(sign.down)continue;
      const u=(px-x)*c-(pz-z)*s,v=(px-x)*s+(pz-z)*c;
      const bodyU=Math.max(-halfWidth,Math.min(halfWidth,u));
      const bodyV=Math.max(-halfLength,Math.min(halfLength,v));
      const reach=(radius+rounding)**2;
      if((u-bodyU)**2+(v-bodyV)**2>=reach)continue;
      const oldU=(px-from.x)*oldC-(pz-from.z)*oldS;
      const oldV=(px-from.x)*oldS+(pz-from.z)*oldC;
      if(Math.max(0,Math.abs(oldU)-halfWidth)**2+Math.max(0,Math.abs(oldV)-halfLength)**2<reach)continue;
      // Follow the motion of the body at the strike, including the sweep
      // of a turning rear bumper. Reverse travel needs no special case.
      const dx=x-from.x+bodyU*(c-oldC)+bodyV*(s-oldS);
      const dz=z-from.z-bodyU*(s-oldS)+bodyV*(c-oldC);
      const length=Math.hypot(dx,dz);
      if(length<.00001)continue;
      sign.dx=dx/length;
      sign.dz=dz/length;
      from.contact?.damage?.(u,v,Math.abs(from.speed)*.38);
      sign.down=true;
      const height=prepare(sign);
      const clearance=sign.restClearance??.08;
      let slope=0;
      for(const distance of [height*.55,height*.82,height]) {
        const surface=ground(sign.x+sign.dx*distance,sign.z+sign.dz*distance).height;
        slope=Math.max(slope,(surface+clearance-sign.y)/distance);
      }
      const rest=sign.restClearance===undefined ? .484 : .5;
      sign.angle=Math.max(.20,Math.PI*rest-Math.atan(slope));
      moving.add(sign);
      struck=true;
    }
    return struck;
  }

  function update(time) {
    let refreshShadow=false;
    for(const sign of moving) {
      sign.started??=time;
      const t=Math.min(1,(time-sign.started)/.24);
      if(t<=0)continue;
      rotateSign(sign,sign.angle*(1-(1-t)**3));
      if(t<1)continue;
      for(const part of sign.spans) {
        if(part.mesh.castShadow)refreshShadow=true;
        endBend(part,true);
        delete part.position;
        delete part.normal;
      }
      moving.delete(sign);
    }
    return refreshShadow;
  }
  return {strike,update};
}
