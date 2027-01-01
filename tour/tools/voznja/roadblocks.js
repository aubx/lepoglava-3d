import {ridgeLanes} from './plemenscina-side-north.js';
import {vinagoraRoad} from './vinagora-road.js';
import {churchPaths} from './vinagora-terrain.js';
import {plemenscinaSideExits} from './plemenscina-access.js';
import {limit as vojsak} from './plemenscina-road.js';
import * as T from 'three';
import {Batch,frame,paintSurface,surface} from './mesh.js';
import {sopotAccess,kunagora} from './sopot-access.js';
import {jugRoads} from './jug-road.js';
import {jugLanes} from './jug-lanes.js';
import {westLanes} from './kostel-side-west.js';
import {hallRoad,chapelSpur} from './kostel-side-k2.js';
import {kostelAccess} from './kostel-access.js';
import {alignment} from './road-profile.js';
import {mainKostel} from './kostel-road.js';
import {elevation,mix} from './site.js';

// The last surveyed point is on the municipal line, above the junction
// for Druškovec Humski. The barrier follows the final tangent.
const [x,z]=mainKostel.at(-1),[u,v]=mainKostel.at(-2);
const span=Math.hypot(x-u,z-v);
export const kostelExit=[x,z,(x-u)/span,(z-v)/span,6.45,.64,.64];

// Stop short side roads four metres before the end of their asphalt.
// Their grey lines on the local map stop at these same rails.
function closedEnd({points,width},setback=4){
  const [x,z]=points.at(-1),[a,b]=points.at(-2),length=Math.hypot(x-a,z-b);
  const dx=(x-a)/length,dz=(z-b)/length;
  return [x-setback*dx,z-setback*dz,dx,dz,2*width+.19];
}
export const kostelSideExits=kostelAccess.map(road=>road===hallRoad||westLanes.includes(road)?null:closedEnd(road));
// The former Vrhi stub now leads all the way to Pavlovec on S-19. The road
// to the planinarski dom runs out onto the hut's open court with no rail.
export const sopotSideExits=sopotAccess.map((road,i)=>i===1||!i&&kunagora?null:closedEnd(road));
// A guided drive still stops four metres short of the hut's porch.
export const courtEnd=kunagora?closedEnd(sopotAccess[0]):null;
// The steps themselves stop the car. Reserve the same clear distance for a
// map start as at a closed lane, without building rails across either gate.
export const vinagoraSteps=churchPaths.map(path=>closedEnd(path,0));
export const jugExits=['D','T','C','M','W'].map(key=>{
  const road=jugRoads[key];
  const [x,z,dx,dz]=closedEnd(road,0);
  // B-2 leaves DC 507 just before the municipal line. Swing the rail
  // parallel to the branch while retaining the precise boundary centre.
  if(key==='T'){
    const k=.51,scale=Math.hypot(1,k);
    return [x,z,(dx+dz*k)/scale,(dz-dx*k)/scale,(2*road.width+1.46)*scale,0,0,0];
  }
  return [x,z,dx,dz,2*road.width+.72,.37,.37,0];
});
export const jugLocalExits=Object.values(jugLanes).filter(road=>road.limit).map(road=>closedEnd(road,0));

// Centre (x, z), outward tangent (dx, dz), carriageway span and optional
// left and right pavement extensions and advance warning setback, in metres.
export const closures=[
  kostelExit,
  // Kantocija continues as gravel beyond the turn up Pod Lenartom.
  [-127.65,245,.09294,.99567,4.87],
  [1.0,176.634,0.970791621,0.239924215,5.1],
  [133.611,-41.0,-0.52146299,-0.853273901,6.4,0,0,16],
  [184.9,-21.99,0.811796719,-0.58394014,5.8,0,0,14],
  [281.0,200.551,0.976812641,-0.214095921,5.5],
  [140.197,162.93,-0.329711806,-1.07,5.5],
  [156.0,305.98,-0.982609261,0.185685327,6.0],
  [38.0,325.198,0.999998817,-0.00153846,5.5],
  // ŽC 2096 at the Pregrada / Đurmanec boundary, just past the culvert.
  [...vojsak,.847,.532,6.52,1.7,1.7,24],
  ...jugExits,...jugLocalExits,closedEnd(vinagoraRoad,4),
  // The club gate at the end of the football ground lane.
  [172.02,691.4,-.0839,.9965,6.2,0,0,15],
  [-123.42,1992.86,-.976187,.21693,6.4,1.3,1.3],
  [-48.924,506.293,-0.990299302,0.138950682,4.6],
  [1156.45,401,-.045,-.999,4.45],
  // Pavement ends in the Štruka meadow and beyond the last truck gate.
  [439.5,1670.67,-.92496,.38006,6.12,1.46,1.46],
  [178.2,1195.37,-.98106,.19132,6.16],
  ...westLanes.filter(road=>!road.through).map(road=>closedEnd(road)),
  ...ridgeLanes.map(road=>road.exit),
  ...chapelSpur?[closedEnd(chapelSpur)]:[],
];

// The west side of the Pod Lenartom parking apron also joins the outer lane.
// The existing iron gate closes the northern drive. Only the southern
// departure needs a temporary rail.
const orchardGate=[-155.94,2.23,.1349,-.99086,4.78];
const parkingExit=[-157.50,22.5,-.076696,.997054,5.64];
export const churchParkingExits=[
  orchardGate,parkingExit
];

// These side streets have scenery and pavement but no route on the map.
// Stop short of the end of the asphalt, beyond the last usable driveway.
export const leskovaraSideExits=[
  [479.48,883.74,.9901,-.1402,5.08],   // residential lane past No. 31
  [636.4,1248.12,.757,-.653,5.60],     // east fork, beyond both houses
  [783.58,1434.62,.756,-.655,4.76],    // rear lane opposite Tifon
  [949.15,1718.9,.737,-.676,4.66],     // side road north of SPAR
];

const alloys=0x9ca5a3, rubber=0x292c2d, coated=0x646e6a, bone=0xf5f2e7;

// Position removable access bollards inside the railings at both ends of each
// pedestrian deck. Off-centre placement leaves one continuous walking lane.
const footbridgeDecks=[
  [[88.6,206.0],[98.4,195.2]],
  [[50.1,329.8],[58.5,337.0]],
];

const walkable=/^(?:pavers |grass |square |stones |carriageway |asphalt |marking )/;

function gradeAt(scene) {
  // Check only nearby walkable paving. The tessellated turf follows elevation
  // with the same 15 cm bedding offset as the surrounding terrain. A phone
  // has sent most of the centre to the graphics card by now and kept only
  // the surfaces that roadblockSurfaces() named.
  const surfaces=scene.children.filter(mesh=>mesh.isMesh&&walkable.test(mesh.name)&&mesh.geometry.attributes.position.array);
  for(const {geometry} of surfaces)if(!geometry.boundingBox)geometry.computeBoundingBox();
  const ray=new T.Ray(new T.Vector3(),new T.Vector3(0,-1,0)),corners=[new T.Vector3(),new T.Vector3(),new T.Vector3()],hit=new T.Vector3();
  return (x,z)=>{
    const y=elevation(x,z);
    let height=y-.15;
    ray.origin.set(x,y+6,z);
    for(const {geometry} of surfaces){
      const {min,max}=geometry.boundingBox;
      if(x<min.x||x>max.x||z<min.z||z>max.z)continue;
      const p=geometry.attributes.position.array,index=geometry.index.array;
      for(let i=0;i<index.length;i+=3){
        const a=index[i]*3,b=index[i+1]*3,c=index[i+2]*3;
        // A vertical ray can only meet the triangles that span the point.
        if(p[a]>x+.001&&p[b]>x+.001&&p[c]>x+.001||p[a]<x-.001&&p[b]<x-.001&&p[c]<x-.001||
          p[a+2]>z+.001&&p[b+2]>z+.001&&p[c+2]>z+.001||p[a+2]<z-.001&&p[b+2]<z-.001&&p[c+2]<z-.001)continue;
        corners[0].fromArray(p,a);corners[1].fromArray(p,b);corners[2].fromArray(p,c);
        if(ray.intersectTriangle(...corners,false,hit))height=Math.max(height,hit.y);
      }
    }
    return height;
  };
}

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

function warningFace() {
  const image=paintSurface(256,224,(ctx)=>{
    const triangle=(a,b,c,color)=>{
      ctx.fillStyle=color;
      ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.lineTo(...c);ctx.closePath();ctx.fill();
    };
    triangle([128,0],[0,224],[256,224],'#bd282a');
    triangle([128,30],[28,207],[228,207],'#f4cb48');
    ctx.fillStyle='#252421';
    ctx.beginPath();ctx.arc(136,91,11,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle='#252421';ctx.lineCap='round';ctx.lineJoin='round';
    const stroke=(width,...points)=>{
      ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(...points[0]);
      for(const point of points.slice(1))ctx.lineTo(...point);
      ctx.stroke();
    };
    stroke(14,[98,153],[110,114],[128,110]);
    stroke(10,[99,150],[122,156],[107,190]);
    stroke(9,[97,149],[85,172],[78,190]);
    stroke(8,[124,116],[138,135],[155,143]);
    stroke(5,[123,125],[174,178]);
    triangle([166,171],[185,183],[173,193],'#252421');
    triangle([152,194],[175,180],[202,194],'#252421');
  });
  return surface(image,{roughness:.68});
}

function workPlaque() {
  const image=paintSurface(384,80,(ctx,w,h)=>{
    ctx.fillStyle='#eee9db';ctx.fillRect(0,0,w,h);
    ctx.strokeStyle='#393837';ctx.lineWidth=4;ctx.strokeRect(4,4,w-8,h-8);
    ctx.fillStyle='#292824';ctx.font='700 36px sans-serif';ctx.textAlign='center';
    ctx.textBaseline='middle';ctx.fillText('RADOVI NA CESTI',w/2,h/2+1);
  });
  return surface(image,{roughness:.72});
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

function bridgePost(batch,at) {
  batch.tube(at(0,.005,0),at(0,.029,0),.115,.115,rubber,12,'trim');
  batch.tube(at(0,.026,0),at(0,.79,0),.069,.069,coated,12,'trim');
  for(const height of [.41,.69]){
    batch.tube(at(0,height,0),at(0,height+.075,0),.071,.071,0xc52c26,12,'signRed',false);
  }
  batch.tube(at(0,.790,0),at(0,.801,0),.070,.061,alloys,12,'trim');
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
  if(exit!==jugExits[1])cone(batch,footing(first+.24,-1.23),.53);
  cone(batch,footing(last-.24,-1.04),.47);
  if(setback)warningStand(batch,footing(-width/2-.63,-setback));
}

// The surfaces already in the scene that buildRoadblocks() will measure: the
// ones lying under a place whose height it asks for. Those places are the
// same whatever the heights turn out to be.
export function roadblockSurfaces(scene){
  const sites=[];
  place(new Proxy({},{get:()=>()=>{}}),(x,z)=>{sites.push(x,z);return 0;});
  return scene.children.filter(mesh=>{
    if(!mesh.isMesh||!walkable.test(mesh.name))return false;
    const geometry=mesh.geometry;
    if(!geometry.boundingBox)geometry.computeBoundingBox();
    const {min,max}=geometry.boundingBox;
    for(let i=0;i<sites.length;i+=2){
      const x=sites[i],z=sites[i+1];
      if(x>=min.x&&x<=max.x&&z>=min.z&&z<=max.z)return true;
    }
    return false;
  });
}

export function buildRoadblocks(scene,m) {
  scene.updateMatrixWorld(true);
  const group=new T.Group();
  group.name='Privremene cestovne zapreke';
  const batch=new Batch(group,{
    solid:m.solid,trim:m.trim,
    reflectiveRail:retroreflector(),
    reflectiveCone:surface(null,{emissive:0xc2bbb0,emissiveIntensity:.075}),
    signWhite:surface(null,{emissive:0xe9e5d7,emissiveIntensity:.12}),
    signRed:surface(null,{emissive:0xa91719,emissiveIntensity:.16}),
    amberLens:surface(null,{roughness:.38,emissive:0xff9a0b,emissiveIntensity:.66}),
    roadworks:warningFace(),workPlaque:workPlaque(),
  },80);
  place(batch,gradeAt(scene));
  batch.flush();
  scene.add(group);
}

function place(batch,ground){
  for(const exit of [...closures,parkingExit,...leskovaraSideExits,...plemenscinaSideExits.filter(Boolean)])buildBarrier(batch,ground,exit);
  // At the last bend a straight setback from the barrier would put the
  // warning in the driving lane. The garden wall occupies the right verge.
  // Put advance notices on the actual verge of each final bend.
  for(const key of ['D','T','C','M','W']){
    const {points,width}=jugRoads[key],road=alignment(points);
    const at=road.section(road.stations.at(-1)-(key==='T'?61:21));
    const [x,z]=at(-width-1.08);
    warningStand(batch,frame(x,ground(x,z),z,at.yaw));
  }
  const approach=alignment(mainKostel).section(4892),[a,b]=approach(4.13);
  warningStand(batch,frame(a,ground(a,b),b,approach.yaw));
  for(const exit of [...kostelSideExits.filter(Boolean),...sopotSideExits.filter(Boolean)])buildBarrier(batch,ground,exit);
  // The Gajeva access bends between the apartment and the parking court.
  // Place its warning on the approach verge, facing the incoming traffic.
  warningStand(batch,frame(-33.69,ground(-33.69,497.06),497.06,Math.atan2(-15.2,7.3)));
  for(const [[a,b],[c,d]] of footbridgeDecks){
    const span=Math.hypot(c-a,d-b);
    const dx=(c-a)/span,dz=(d-b)/span;
    for(const s of [.66,span-.66]){
      const x=a+dx*s+dz*.23,z=b+dz*s-dx*.23;
      bridgePost(batch,frame(x,ground(x,z),z,Math.atan2(dx,dz)));
    }
  }
}
