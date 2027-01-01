import * as T from 'three';
import {frame,paintSurface,surface} from './mesh.js';
import {mix} from './site.js';
export {buildBarrier,retroreflector};
const alloys=0x9ca5a3, rubber=0x292c2d, coated=0x646e6a, bone=0xf5f2e7;

function retroreflector() {
  const film=paintSurface(128,96,(ctx,w,h)=>{
    ctx.fillStyle='#eeeae0';ctx.fillRect(0,0,w,h);
    ctx.fillStyle='#bb282b';
    for(let i=-1;i<=1;i++){
      const x=i*w;
      ctx.beginPath();
      ctx.moveTo(x,0);ctx.lineTo(x+w*.5,0);
      ctx.lineTo(x+w*.5+49,h);ctx.lineTo(x+49,h);
      ctx.fill();
    }
    // A restrained microprismatic pattern, subtle enough for distant mipmaps.
    ctx.fillStyle='#ffffff18';
    for(let y=1;y<h;y+=5)for(let x=1+(y%2)*2;x<w;x+=5)ctx.fillRect(x,y,1,1);
  });
  film.wrapS=T.RepeatWrapping;
  return surface(film,{roughness:.48,emissive:0xffffff,emissiveMap:film,emissiveIntensity:.095});
}

function warningStand(batch,at) {
  batch.box(at(0,.045,0),[.35,.09,.63],rubber,at.yaw,'trim');
  batch.box(at(0,.45,0),[.053,.88,.054],alloys,at.yaw,'trim');
  batch.box(at(0,.493,-.047),[.59,.130,.026],alloys,at.yaw,'trim');
  batch.quad('workPlaque',at(.291,.430,-.061),at(-.291,.430,-.061),
    at(-.291,.556,-.061),at(.291,.556,-.061),bone);
  const a=at(-.41,.63,-.043),b=at(.41,.63,-.043),c=at(0,1.35,-.043);
  batch.face('trim',[a,b,c],alloys,[0,0,1,0,.5,1]);
  batch.face('roadworks',[at(.41,.63,-.050),at(-.41,.63,-.050),at(0,1.35,-.050)],bone,
    [0,0,1,0,.5,1]);
}

function cone(batch,at,height) {
  batch.box(at(0,.025,0),[.34,.054,.34],rubber,at.yaw+.24,'trim');
  const bands=[[.047,.139],[.43,.091],[.61,.069],[.96,.032]];
  for(let i=1;i<bands.length;i++){
    const [a,r]=bands[i-1],[b,s]=bands[i],orange=i!==2;
    batch.tube(at(0,a*height,0),at(0,b*height,0),r,s,orange?0xe45122:bone,12,
      orange?'solid':'reflectiveCone',i===bands.length-1);
  }
}

function noEntry(batch,at) {
  const h=1.135,r=.242;
  batch.box(at(0,.94,0),[.044,.43,.043],coated,at.yaw,'trim');
  batch.tube(at(0,h,-.108),at(0,h,.108),r+.005,r+.005,alloys,32,'trim',false);
  for(const side of [-1,1]){
    for(let i=0;i<32;i++){
      const a=i*Math.PI/16,b=(i+1)*Math.PI/16,z=side*.110;
      const rim=t=>at(r*Math.cos(t),h+r*Math.sin(t),z);
      batch.face('signRed',[at(0,h,z),rim(side*a),rim(side*b)],0xc21d24,[.5,.5,0,0,1,0]);
    }
    batch.box(at(0,h,side*.112),[.324,.080,.003],bone,at.yaw,'signWhite');
  }
}

function lamp(batch,at) {
  batch.box(at(0,1.071,0),[.10,.10,.079],rubber,at.yaw,'trim');
  batch.box(at(0,1.178,0),[.188,.141,.085],0x835123,at.yaw,'solid');
  for(const side of [-1,1]){
    batch.tube(at(0,1.182,side*.041),at(0,1.182,side*.054),.073,.067,0xffa41b,14,'amberLens');
    batch.tube(at(0,1.182,side*.055),at(0,1.182,side*.061),.050,.043,0xffc545,14,'amberLens');
  }
}

function stand(batch,at) {
  batch.box(at(0,.042,0),[.297,.106,.70],rubber,at.yaw,'trim');
  batch.box(at(0,.096,0),[.256,.038,.61],0x343738,at.yaw,'trim');
  batch.box(at(0,.577,0),[.056,.962,.056],alloys,at.yaw,'trim');
  for(const z of [-.235,.235]){
    batch.box(at(0,.116,z),[.129,.013,.043],0x474948,at.yaw,'trim');
  }
}

// Span between consecutive stand positions, grading each end to its own feet.
function rail(batch,at,left,right,y0,y1,level,height) {
  const half=height*.5,d=.048;
  const p=(u,v,z)=>at(u,mix(y0,y1,(u-left)/(right-left))+level+v,z);
  const a=p(left,-half,d),b=p(right,-half,d),c=p(right,half,d),e=p(left,half,d);
  const f=p(left,-half,-d),g=p(right,-half,-d),h=p(right,half,-d),j=p(left,half,-d);
  const cycles=(right-left)/.70,uv=[0,0,cycles,0,cycles,1,0,1];
  batch.quad('reflectiveRail',a,b,c,e,bone,uv);
  batch.quad('reflectiveRail',g,f,j,h,bone,uv);
  batch.quad('trim',e,c,h,j,alloys);
  batch.quad('trim',f,g,b,a,alloys);
  batch.quad('trim',f,a,e,j,alloys);
  batch.quad('trim',b,g,h,c,alloys);
}

function buildBarrier(batch,ground,exit) {
  const [x,z,dx,dz,width,leftExtension=0,rightExtension=0,setback]=exit;
  const yaw=Math.atan2(dx,dz),at=frame(x,0,z,yaw);
  const heightAt=(u,v)=>{
    const [px,,pz]=at(u,0,v);
    return ground(px,pz);
  };
  const footing=(u,v)=>frame(...at(u,heightAt(u,v),v),yaw);
  const first=-width/2-leftExtension,last=width/2+rightExtension;
  const span=last-first,sections=Math.ceil(span/2.95);
  for(let n=0;n<sections;n++){
    const left=first+span*n/sections,right=first+span*(n+1)/sections;
    const y0=heightAt(left,0),y1=heightAt(right,0);
    rail(batch,at,left,right,y0,y1,.884,.226);
    rail(batch,at,left,right,y0,y1,.491,.163);
  }
  for(let n=0;n<=sections;n++){
    const u=first+.10+(span-.20)*n/sections;
    const support=footing(u,0);
    stand(batch,support);
    for(const side of [-1,1])for(const y of [.491,.884]){
      batch.box(support(0,y,side*.050),[.038,.036,.009],alloys,yaw,'trim');
    }
    if(n===0||n===sections)lamp(batch,support);
  }
  noEntry(batch,footing(0,0));
  cone(batch,footing(first+.24,-1.23),.53);
  cone(batch,footing(last-.24,-1.04),.47);
  if(setback)warningStand(batch,footing(-width/2-.63,-setback));
}
