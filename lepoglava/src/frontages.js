import { Batch, frame, surface } from '../../tour/tools/voznja/mesh.js';
import { stone as fieldstone } from '../../tour/tools/voznja/facade-maps.js';
import { casting, tiles } from '../../tour/tools/voznja/castings.js';
import { createStreetKit } from '../../tour/tools/voznja/streetkit.js';
import { crossingFigure } from '../../tour/tools/voznja/sign-figures.js';
import { clipped, clippedDome, shrub } from '../../tour/tools/voznja/garden-hedge.js';
import { plantBatch, placeTree } from './vegetation.js';
import { paint } from './visual-materials.js';
import { churchParking, corridorGround, crossings, hillsideHeight, pavementEdge } from './corridor.js';
import { bannerLamps, offsetAt, roadElevation, roadStation, roadStations } from './route-data.js';
import { addApproachBuildings } from './approach-buildings.js';

const chalk=0xece9db;
const land=(x,z,h)=>[x,roadElevation(x,z)+h,z];
const at=(s,d,h)=>{
  const {x,y,z}=offsetAt(s,d);
  return [x,y+h,z];
};
const uv=points=>points.flatMap(([x,,z])=>[x,-z]);

// Cut paint and patched asphalt at the same grade breaks as the road.
function band(b,kind,from,to,left,right,h,colour){
  let a=from;
  for(const end of [...roadStations.filter(s=>s>from&&s<to),to]){
    const n=Math.ceil((end-a)/1.8);
    const step=(end-a)/n;
    for(let i=0;i<n;i++){
      const lo=a+i*step,hi=lo+step;
      const pts=[at(lo,left,h),at(hi,left,h),at(hi,right,h),at(lo,right,h)];
      b.face(kind,pts,colour,uv(pts));
    }
    a=end;
  }
}

// Parking edges from OSM 603477607, 1498761217 and 1498761295. Distance
// along each row and bay depths are shared with the parked vehicle survey.
export function forecourts(b,access){
  // Every apron has a closed perimeter down to the soil. At the two
  // public entrances follow the lawn, not the road half a metre above it.
  function area(a,c,d,e,edges='',slope=false,level=null){
    const point=(i,j)=>a.map((v,k)=>(v+(c[k]-v)*i)*(1-j)+(e[k]+(d[k]-e[k])*i)*j);
    const steps=(u,v)=>Math.ceil(Math.hypot(u[0]-v[0],u[1]-v[1])/(slope?1.2:2));
    const m=Math.max(steps(a,c),steps(e,d)),n=Math.max(steps(a,e),steps(c,d));
    function q(i,j){
      const [x,z]=point(i/m,j/n);
      if(level)return [x,level(x,z),z];
      const top=roadElevation(x,z)+.05;
      if(!slope)return [x,top,z];
      const blend=Math.min(1,Math.max(0,(j/n-.08)/.65));
      return [x,top+(corridorGround(x,z).height+.069-top)*blend,z];
    }
    function lip(u,v,inner,other,kerb){
      const drop=([x,y,z])=>[x,Math.min(y-.15,corridorGround(x,z).height-.26),z];
      b.quad('solid',u,v,drop(v),drop(u),0x81796c);
      if(!kerb)return;
      const inset=([x,y,z],[dx,,dz],r,h)=>{
        const k=r/Math.hypot(dx-x,dz-z);
        return [x+(dx-x)*k,y+h,z+(dz-z)*k];
      };
      const row=(r,h)=>[inset(u,inner,r,h),inset(v,other,r,h)];
      // Lightly chamfer the precast edging, with a dark bedding joint
      // against the soil. All end faces close back onto the actual paving.
      const [a,c]=row(0,.024),[d,e]=row(.102,.024),[f,g]=row(.122,.002);
      b.quad('solid',a,c,e,d,0xc0b8a9);
      b.quad('solid',d,e,g,f,0x948e84);
      b.quad('solid',u,v,c,a,0x827a6a);
      b.quad('solid',u,a,d,f,0x978e81);
      b.quad('solid',v,c,e,g,0x978e81);
    }
    for(let i=0;i<m;i++)for(let j=0;j<n;j++){
      const pts=[q(i,j),q(i+1,j),q(i+1,j+1),q(i,j+1)];
      b.face('forecourt',pts,0xb6b1a7,uv(pts));
      const [A,B,C,D]=pts;
      if(!i)lip(A,D,B,C,edges.includes('L'));
      if(i===m-1)lip(B,C,A,D,edges.includes('R'));
      if(!j)lip(A,B,D,C,edges.includes('F'));
      if(j===n-1)lip(D,C,A,B,edges.includes('B'));
    }
  }
  function row(a,c,n,depth) {
    const dx=c[0]-a[0],dz=c[1]-a[1],size=Math.hypot(dx,dz);
    const p=(s,d)=>[a[0]+(dx*s-dz*d)/size,a[1]+(dz*s+dx*d)/size];
    area(a,c,p(size,depth),p(0,depth));
    for(let i=0;i<=n;i++){
      const k=i*size/n;
      for(let j=0;j<3;j++){
        const d=.12+(depth-.24)*j/3,end=d+(depth-.24)/3;
        const pts=[p(k-.042,d),p(k+.042,d),p(k+.042,end),p(k-.042,end)].map(q=>land(...q,.064));
        b.face('marking',pts,chalk,uv(pts));
      }
    }
  }
  row([6.31,-25.5],[7.5,-44.4],7,5.75);
  band(b,'forecourt',-44.8,-25.5,4.96,6.42,.054,0xaaa79c);
  area([-5.1,-26.44],[-5.1,-29.68],[-29,-28.3],[-29,-25.06]);
  // The last bay belongs to the pedestrian route to the glazed lobby.
  row([-20.7,-204.6],[-12.45,-214.7667],5,5.56);
  row([-7.9,-190.3],[-1.3,-176.2],5,5.32);
  const aisleEnd=[4.1,-204.7], aisleStart=[-7.6,-190.9];
  // The spur, the footpath and the exposed lawn strips divide ONE
  // edge. Cut the aisle into matching sections, including their heights.
  const {entry,side:[far,near],foyer,cottage,bend}=access;
  const along=(a,c,t)=>a.map((v,i)=>v+(c[i]-v)*t);
  const aisle=t=>along(aisleStart,aisleEnd,t);
  const bays=t=>along([-16.4,-201.06],[-6.5,-213.26],t);
  const intersect=x=>{
    const [u,v]=near(0,x),[j,k]=near(1,x);
    const gap=([a,b])=>(a-u)*(k-v)-(b-v)*(j-u);
    return gap(aisleStart)/(gap(aisleStart)-gap(aisleEnd));
  };
  const spur=.49, left=intersect(1.19), right=intersect(-1.19);
  for(const [a,c,lawn] of [[0,spur,false],[spur,left,true],[left,right,false],[right,1,true]]){
    area(bays(a),bays(c),aisle(c),aisle(a),lawn?'B':'');
  }
  area(aisleStart,aisle(spur),[10.8,-187.4],[6.6,-182.3],'LRB');
  area([-17.4,-191.4],[-14,-196.4],[-7.6,-190.9],[-11.3,-186.5]);
  area([-4.4,-170.56],[-2.4,-156.62],[3.2,-157.4],[1.2,-171.3]);
  // The paved service court runs right up to the end facade. A normal
  // approach to each of the other doors first crosses a full-width landing.
  area([3.2,-157.4],[1.2,-171.3],entry(-1.68,-3.04),entry(-1.68,10.36),'LR',true);
  function landing(at,half,length=1.92) {
    area(at(-.08,-half),at(-.08,half),at(length,half),at(length,-half));
  }
  for(const at of [far,near])landing(at,1.78);
  // One level path joins the two side entrances. The turn toward the
  // parking aisle is made in front of the bottom step, never against its side.
  area(far(.14,1.78),far(1.92,1.78),near(1.92,-1.78),near(.14,-1.78),'LR');
  area(near(1.92,-1.19),near(1.92,1.19),aisle(left),aisle(right),'LR');
  landing(foyer,1.82);
  area(foyer(1.92,-1.82),foyer(1.92,1.82),[-6.5,-213.26],[-12.45,-214.7667],'LR');
  area([-12.45,-214.7667],[-6.5,-213.26],[-6.5,-213.24],[-8.12,-211.22]);
  // The covered porches share a walk inside the raised garden. Return
  // around the stone end at -117, never cut a route through the hedge.
  const [south,north]=access.twins;
  const garden=(s,d)=>{const {x,z}=offsetAt(s,d);return [x,z];};
  // Every section uses the same height field, including the first tread.
  // Never blend from road height at an entrance above street level.
  const yardLevel=(x,z)=>Math.max(roadElevation(x,z)+.068,corridorGround(x,z).height+.068);
  const path=(a,c,d,e,edges)=>area(a,c,d,e,edges,true,yardLevel);
  for(const at of access.twins) {
    path(at(-.09,-1.05),at(-.09,1.05),at(1.66,1.05),at(1.66,-1.05),'LR');
    path(at(1.66,-1.05),at(1.66,1.05),at(3.13,1.05),at(3.13,-1.05),at===north?'RB':'B');
  }
  path(south(1.66,1.05),south(3.13,1.05),north(3.13,-1.05),north(1.66,-1.05),'LR');
  // Join the two perpendicular edging runs at each inside corner.
  // The two bevels end on different sides of the common paving vertex.
  for(const [at,sign] of [[south,-1],[south,1],[north,-1]]){
    const edge=(distance,across,h)=>{
      const [x,z]=at(1.66+distance,sign*(1.05-across));
      return [x,yardLevel(x,z)+h,z];
    };
    const corner=edge(0,0,.024);
    const [a,c]=[edge(.102,0,.024),edge(0,.102,.024)];
    const [d,e]=[edge(.122,0,.002),edge(0,.122,.002)];
    const cap=sign===-1?[corner,a,c]:[corner,c,a];
    b.face('solid',cap,0xc0b8a9,uv(cap));
    b.face('solid',sign===-1?[a,d,e,c]:[c,e,d,a],0x948e84,uv([a,d,e,c]));
  }
  // The white drive visible past the sign follows the monastery's
  // eastern flank. Its continuation behind the wings is not visible.
  const gate=garden(-248,4.96),corner=garden(-243,4.96);
  const postern=garden(-248,15),turn=garden(-244,15);
  const driveLeft=garden(-248,39),driveRight=garden(-244,39);
  // The garden is terraced but this drive descends over three metres.
  // Between 12 and 22 m the rendered verge interpolates two samples.
  // Follow that same slope instead of projecting the street over it.
  function driveLevel(x,z){
    const {station,lateral:d}=roadStation(x,z);
    if(d<6.2)return roadElevation(x,z)+.051;
    const edge=w=>{
      const p=offsetAt(station,w);
      return corridorGround(p.x,p.z).height;
    };
    if(d<12)return edge(12)*(d-5.67)/6.33+roadElevation(x,z)*(12-d)/6.33+.083;
    const verge=d<22 ? edge(12)*(22-d)/10+edge(22)*(d-12)/10 : -Infinity;
    return Math.max(verge,hillsideHeight(x,z))+.078;
  }
  area(gate,corner,turn,postern,'LR',true,driveLevel);
  area(postern,turn,driveRight,driveLeft,'LR',true,driveLevel);
  area(driveLeft,driveRight,garden(-242,49),garden(-249,49),'LRB',true,driveLevel);
  const heel=garden(-114.55,-10.07),toe=garden(-116.16,-8.6);
  path(heel,toe,south(3.13,-1.05),south(1.66,-1.05),'LR');
  path(garden(-114.55,-4.98),garden(-116.16,-4.98),toe,heel,'LR');
  const inn=access.inn;
  area(inn(-.08,-1.12),inn(-.08,1.12),inn(2.37,1.12),inn(2.37,-1.12),'LR',true);
  // Connect both workshop thresholds to the service drive. The first
  // row of each apron matches the door sill, the last follows the yard.
  function ramp(f,a,c) {
    const start=[f(-2.25,.408,0),f(2.25,.408,0)];
    const end=[a,c].map(([x,z])=>land(x,z,.05));
    let prev=start;
    for(let i=1;i<=8;i++){
      const row=start.map((p,j)=>p.map((v,k)=>v+(end[j][k]-v)*i/8));
      const pts=[...prev,row[1],row[0]];
      b.face('forecourt',pts,0xb6b1a7,uv(pts));
      for(const j of [0,1]) {
        const lower=([x,y,z])=>[x,y-1.1,z];
        b.quad('solid',prev[j],row[j],lower(row[j]),lower(prev[j]),0x827a6a);
      }
      prev=row;
    }
  }
  // Use one apron between the two doors and join its western edge to
  // the measured driveway. The short east ramp widens into the yard.
  const west=garden(-124.5,17), curb=garden(-117,17);
  area(west,[20,-126],[20,-117],curb);
  area([20,-126],[26,-126],[26,-117],[20,-117]);
  area([26,-126],[32,-121],[32,-115],[26,-117]);
  ramp(access.works[0],[20,-126],[26,-126]);
  ramp(access.works[1],[32,-121],[32,-115]);
  for(const [at,reach] of [[cottage,6.54],[bend,2.28]]){
    area(at(reach,-1.05),at(reach,1.05),at(-.08,1.05),at(-.08,-1.05),'LR',true);
  }
  // The footway is continuous across each dropped entry. Pave only
  // behind its back edge, with the marked parking bays at the same grade.
  for(const [a,c,side,reach] of [[-195,-189,1,13],[-189,-171,1,12.2],
    [-171,-157,1,12],[-124.5,-117,1,17],[-222,-214,-1,12]]){
    const steps=Math.ceil(c-a);
    for(let i=0;i<steps;i++){
      const lo=a+(c-a)*i/steps,hi=a+(c-a)*(i+1)/steps;
      const pts=[at(lo,side*(pavementEdge(lo,side)-.015),.052),at(hi,side*(pavementEdge(hi,side)-.015),.052),
        at(hi,side*reach,.052),at(lo,side*reach,.052)];
      if(side<0)pts.reverse();
      b.face('forecourt',pts,0xb6b1a7,uv(pts));
      const skirt=(a,c)=>b.quad('solid',a,c,[c[0],c[1]-.48,c[2]],[a[0],a[1]-.48,a[2]],0x928978);
      if(!i)skirt(pts[0],pts[3]);
      if(i===steps-1)skirt(pts[1],pts[2]);
      skirt(pts[side<0?0:3],pts[side<0?1:2]);
    }
  }
}

function roadSigns(b,ground,contact,shops) {
  // Put the shop lettering beside the pictogram on one small shared map.
  const size=b.materials.solid.userData.compact?64:128;
  const sign=paint(size*2,size,c=>{
    c.scale(size/128,size/128);
    c.fillStyle='#eee'; c.fillRect(0,0,128,128);
    c.fillStyle='#16569e'; c.fillRect(4,4,120,120);
    c.fillStyle='#fff'; c.beginPath(); c.moveTo(64,10); c.lineTo(120,111); c.lineTo(8,111); c.fill();
    crossingFigure(c,64,11,101,'#18212a','#fff');
    c.textAlign='center';
    for(const [i,[text,bg,fg]] of [
      ['Pivac','#bf4538','#fff5dc'],['MIRNOVEC','#24242a','#ef7a67'],
      ['PIROTEHNIKA','#24242a','#ffe8a6'],['MH-SYSTEM','#2d3034','#f0cd54']
    ].entries()){
      c.fillStyle=bg;c.fillRect(128,i*32,128,32);
      c.fillStyle=fg;c.font=i?'bold 19px sans-serif':'italic bold 29px serif';
      c.fillText(text,192,i*32+24,118);
    }
  });
  b.materials.zebra=surface(sign,{roughness:.5});
  for(const [i,x,y,z,w,h] of [[0,-4.26,2.08,.088,2.61,1.16],[1,9.65,4.05,.22,2.39,.31],
      [2,9.65,3.766,.22,2.09,.194],[3,2.42,2.34,.04,1.77,.45]]){
    const t=1-i/4-.008,l=t-.234;
    b.panel('zebra',shops,x,y,z,w,h,0xffffff,[.504,l,1,l,1,t,.504,t]);
  }
  for(const s of crossings) {
    if(s===crossings[0]) for(const x of [.21,1.39,2.57])
      band(b,'marking',s-2.58,s-2.18,-Math.min(x+.79,2.94),-x,.035,chalk);
    if(s===crossings[1]) for(const x of [.21,1.39,2.57])
      band(b,'marking',s+2.18,s+2.58,x,Math.min(x+.79,2.94),.035,chalk);
    for(let n=0;n<6;n++)band(b,'marking',s-1.49,s+1.49,n-2.75,n-2.25,.038,chalk);
    for(const side of [-1,1]){
      const p=offsetAt(s+side*(s===crossings[2]?4.2:3.1),side*(side<0?6.48:s===crossings[2]?5.62:4.08)),y=ground(p.x,p.z).height;
      const f=frame(p.x,y,p.z,Math.atan2(p.dx,p.dz)+(side<0?Math.PI:0));
      contact.post(p.x,p.z,.045);
      b.tube(f(0,-.08,0),f(0,2.77,0),.044,.031,0x888f94,8);
      b.box(f(0,2.43,.04),[.68,.68,.045],0x7f8586,f.yaw);
      b.panel('zebra',f,0,2.43,.065,.676,.676,0xffffff,[0,0,.497,0,.497,1,0,1]);
      for(const h of [2.24,2.62])b.box(f(0,h,-.025),[.42,.037,.048],0x686b67,f.yaw);
    }
  }
  // Thin concentric faces share the road furniture batch. The grey
  // backs face the reverse approach, clear of the pedestrian corridor.
  for(const [s,d,restricted] of [[-124.96,4.03,false],[-242.1,5.86,true]]){
    const p=offsetAt(s,d);
    const f=frame(p.x,ground(p.x,p.z).height,p.z,Math.atan2(p.dx,p.dz));
    contact.post(p.x,p.z,.042);
    b.tube(f(0,-.08,0),f(0,2.6,0),.038,.031,0x898783,7);
    for(const [z,r,col] of [[.018,.342,0x837c74],[.05,.34,0xbc3027],[.061,.27,restricted?0xf3efe1:0x17428d]])
      b.tube(f(0,2.36,z),f(0,2.36,z+.012),r,r,col,22,'solid',true);
    if(restricted)b.box(f(0,1.78,.04),[.71,.32,.044],0xd5d3c8,f.yaw);
    else for(const k of [-1,1]) b.tube(f(-.198,2.36-.198*k,.076),f(.198,2.36+.198*k,.076),.038,.038,0xbf392e,6);
  }
  function post(s,d){
    const {x,z}=offsetAt(s,d),y=ground(x,z).height;
    const tube=(lo,hi,r,col)=>b.tube([x,y+lo,z],[x,y+hi,z],r,r,col,7);
    contact.post(x,z,.05);
    tube(0,.044,.10,0x934032);
    tube(.044,.865,.045,0xbb493b);
    for(const h of [.61,.735])tube(h,h+.047,.047,0xe6e1d3);
  }
  for(let i=0;i<13;i++)post(-172-i*2.1,-4.58);
  for(let i=0;i<3;i++)post(-124.38,4.96+i*1.24);
  for(let i=0;i<2;i++)post(-128.2-i*1.37,7.99);
  post(-186.8,8.05);post(-188.3,8.05);
}

// Keep the taller shrubs on the garden sides of the two stair axes.
// The shared paved return runs along the inner face of the hedge.
export const porchGarden=[
  [-138.65,-8.8,2.13,2.8,'forsythia'],
  [-141,-8.05,2.28,2.36,'redShrub'],
  [-141.2,-10.64,4.83,3.05,'hazel'],
  [-159.65,-8.32,2.33,3.22,'laurel'],
];

function roadside(scene,b,ground,compact,shadows,maps,contact){
  const lamps=[];
  for(const [s,d] of [[-49,4.32],[-87,4.32],[-159,4.32],[-237,5.55],...bannerLamps]){
    const p=offsetAt(s,d),y=ground(p.x,p.z).height;
    const yaw=Math.atan2(p.dx,p.dz)+Math.PI;
    contact.post(p.x,p.z,.105);
    lamps.push({type:'tallLamp',x:p.x,y,z:p.z,yaw,single:true});
    const f=frame(p.x,y,p.z,yaw);
    b.streetLight(f(1.15,6.64,0),{radius:15,power:.91});
  }
  const kit=createStreetKit(lamps);
  kit.name='Rasvjeta Ulice hrvatskih pavlina';
  for(const mesh of kit.children)mesh.geometry.userData.batch=true;
  scene.add(kit);

  const plants=plantBatch(scene,compact,!shadows,maps.bark_brown_02);
  // Raised hedge and stone retaining wall facing the shops, tapering
  // to a bare wall where the footpath rounds the bend.
  // All faces, including the two ends, use the same section at each
  // station. Keep the hedge seated on a flat bed before sloping to turf.
  function section(s) {
    const d=-pavementEdge(s,-1)-.012;
    const foot=at(s,d,-.16), shoulder=at(s,d,.56), top=at(s,d,.63);
    const back=at(s,d-.35,.63), bed=at(s,d-1.28,.56);
    return {foot,shoulder,top,back,bed};
  }
  function closeEnd(s) {
    const {foot,shoulder,top,back,bed}=section(s);
    const heel=[bed[0],foot[1],bed[2]];
    b.quad('stone',foot,heel,bed,shoulder,0xa79d89,[0,0,1.28,0,1.28,.72,0,.72]);
    const lip=[bed[0],top[1],bed[2]];
    b.quad('solid',shoulder,top,lip,bed,0xb9ae9a);
    const inner=section(s+(s===-117?-.18:.18));
    const rim=[inner.bed[0],inner.top[1],inner.bed[2]];
    b.quad('solid',back,lip,rim,inner.back,0xbeb39f);
    b.quad('solid',lip,rim,inner.bed,bed,0x897f6c);
    b.quad('solid',inner.back,rim,inner.bed,[inner.back[0],inner.bed[1],inner.back[2]],0x907f6b);
    b.quad('stone',bed,inner.bed,[inner.bed[0],inner.foot[1],inner.bed[2]],heel,0x958a77,[0,.72,.18,.72,.18,0,0,0]);
    contact.line(foot[0],foot[2],heel[0],heel[2]);
  }
  closeEnd(-117);
  closeEnd(-211);
  for(const [start,end,hedge] of [[-166,-117,true],[-211,-166,false]]){
    const stations=[start,...[-203,-177,-165].filter(s=>s>start&&s<end),end];
    for(let j=1;j<stations.length;j++) {
      const lo=stations[j-1],hi=stations[j],n=Math.ceil((hi-lo)/3.7);
      for(let i=0;i<n;i++){
        const a=lo+i*(hi-lo)/n,c=lo+(i+1)*(hi-lo)/n;
        const u=section(a),v=section(c);
        contact.line(u.foot[0],u.foot[2],v.foot[0],v.foot[2]);
        contact.line(u.back[0],u.back[2],v.back[0],v.back[2]);
        b.quad('stone',u.foot,v.foot,v.shoulder,u.shoulder,0xbdb7aa,[a,0,c,0,c,.72,a,.72]);
        b.quad('solid',u.shoulder,v.shoulder,v.top,u.top,0x92897b);
        b.quad('solid',u.top,v.top,v.back,u.back,0xc6bbaa);
        const lower=([x,y,z])=>[x,y-.16,z];
        b.quad('solid',u.back,v.back,lower(v.back),lower(u.back),0x897f6c);
        if(hedge) {
          const point=s=>offsetAt(s,-pavementEdge(s,-1)-.8);
          const p=point(a),q=point(c===-117?c-.25:c);
          clipped(plants,[p.x,p.z],[q.x,q.z],1.09,{width:.89,kind:'privet',level:.47});
        }
      }
    }
  }
  // Hedge behind the parking row continues around the lawn, leaving
  // breaks at the service path. The path joins the paved shop apron.
  for(const [x,z,u,v] of [[14.2,-44,12,-57],[11,-61,10,-79],[10,-79,9,-98],
    [9,-98,8,-112],[-9,-77,-10,-89]]){
    clipped(plants,[x,z],[u,v],1.22,{width:.96,kind:'privet'});
  }
  for(const [x,z,h] of [[-8.5,-74,12],[-8.9,-80,13],[15,-53,13],[18,-57,11.5],
    [-168,-289,9],[-177,-294,10],[-184,-302,9],[-192,-305,12],[-192,-327,11],[-209,-330,12]]){
    contact.post(x,z,.18);
    placeTree(plants,x,z,h,h*.49,'lime',0);
  }
  // Rear rows break the skyline where the trees are visible between
  // houses. Reserve the church silhouette and the two drives.
  for(const [x,z,h] of [[-6,56,11],[-3,61,9],[3,72,13],[15,85,11],[23,96,10],[35,103,12],[17,-54,10],[21,-62,8],[23,-75,8],[28,-83,9],[26,-93,8],
    [-11,-70,9],[-14,-74,8],[-19,-78,9],[-31,-93,10],[-35,-116,9],
    [-40,-122,10],[-33,-165,13],[-41,-176,8],[-44,-181,9],[-52,-175,11],
    [-76,-212,12],[-91,-225,14],[-100,-231,9],[-112,-239,13],[-130,-250,10],
    [-148,-259,9],[-157,-268,8],[-169,-279,12],[-157,-309,9],[-170,-317,10],
    [-122,-348,12],[-108,-353,10],[-105,-341,13],[-94,-351,14]]){
    contact.post(x,z,.17);
    placeTree(plants,x,z,h,h*.73,'oak',0);
  }
  for(const [s,d,h,kind] of [[-105,8,7,'lime'],[-112,-11,6,'oak'],[-171,-12,10.4,'parkWillow'],
    [-247,-13.6,8,'lime'],[-258,-13,10,'oak'],[-269,-13.1,11,'oak'],
    [-281,-13,12,'lime'],[-318,-8,10,'lime'],[-320,16,11,'oak'],[-330,12,8,'spruce']]){
    const p=offsetAt(s,d);
    contact.post(p.x,p.z,.18);
    placeTree(plants,p.x,p.z,h,h*(kind==='spruce'?.36:kind==='parkWillow'?.96:.74),kind,compact?0:1);
  }
  // Short retaining wall and square stone end at the monastery drive.
  for(let i=0;i<5;i++){
    const a=offsetAt(-242.1-i*.11,10+i*2),c=offsetAt(-242.21-i*.11,12+i*2);
    const top=p=>[p.x,corridorGround(p.x,p.z).height+.63,p.z];
    const u=top(a),v=top(c);
    const yaw=Math.atan2(u[2]-v[2],v[0]-u[0]);
    const f=frame((u[0]+v[0])/2,(u[1]+v[1])/2,(u[2]+v[2])/2,yaw);
    const length=Math.hypot(u[0]-v[0],u[2]-v[2]);
    contact.line(a.x,a.z,c.x,c.z);
    b.box(f(0,-.55,0),[length+.018,1.05,.39],0xc2b7a3,yaw);
    b.box(f(0,.01,0),[length+.03,.115,.48],0xaaa18d,yaw);
  }
  // The mapped boundary wall continues from the gate past the inn.
  // Offset OSM 318868067 to keep the back of the walk unobstructed.
  const ends=[[-140.55,-293.02],[-107.57,-270.25]];
  const edge=(i,h)=>land(...ends[0].map((v,k)=>v+(ends[1][k]-v)*i/10),h);
  for(let i=0;i<10;i++){
    const a=edge(i,0),c=edge(i+1,0);
    const length=Math.hypot(c[0]-a[0],c[2]-a[2]),yaw=Math.atan2(a[2]-c[2],c[0]-a[0]);
    contact.line(a[0],a[2],c[0],c[2]);
    const f=frame(...edge(i+.5,0),yaw);
    b.box(f(0,.64,0),[length+.01,1.9,.38],0xd0c8b7,yaw);
    b.box(f(0,1.61,0),[length+.04,.12,.51],0x907869,yaw);
    b.box(edge(i,.72),[.47,2,.48],0xbcb19c,yaw);
  }
  function bush(s,d,h,width,kind) {
    const {x,z}=offsetAt(s,d);
    const level=corridorGround(x,z).height-roadElevation(x,z);
    shrub(plants,x,z,h,width,kind,{level,detail:compact?0:1});
  }
  for(const planting of porchGarden)bush(...planting);
  bush(-208,8.3,1.55,1.45,'thuja');

  // Both Look Around and Street View show low, separate shrubs between
  // the chapel lights and the eastern drive. Keep the lamp bases clear.
  for(const [s,d,w,h] of [[-280,8.36,2.24,1.22],[-276,8,2.4,1.18],[-273,7.61,2.63,1.14],
    [-270.34,7.34,2.44,1.12],[-267,7.12,2.1,1.06],[-262,7.21,2.13,.97],[-259,7.12,2.16,.94]]){
    const {x,z}=offsetAt(s,d);
    const level=corridorGround(x,z).height-roadElevation(x,z)-.07;
    clippedDome(plants,x,z,h,w,{kind:'privet',level,tone:0x708338});
  }
  // Follow the same cross sections as the parking slab. The foot of
  // the bank is dark masonry with a broken, pale stone coping.
  const {start,end,depth}=churchParking;
  for(let i=0;i<13;i++){
    const a=start+(end-start)*i/13,c=start+(end-start)*(i+1)/13;
    const foot=at(a,-depth,-.16),toe=at(c,-depth,-.16);
    const u=at(a,-depth,1.18),v=at(c,-depth,1.18);
    const back=at(a,-depth-.47,1.18),far=at(c,-depth-.47,1.18);
    contact.line(foot[0],foot[2],toe[0],toe[2]);
    b.quad('stone',foot,toe,v,u,0x83796b,[a,0,c,0,c,1.34,a,1.34]);
    b.quad('solid',u,v,far,back,0x938776);
    b.quad('solid',back,far,at(c,-depth-.47,-.15),at(a,-depth-.47,-.15),0x726958);
    if(i===0||i===12){
      const s=i===0?a:c;
      contact.line(...[at(s,-depth,0),at(s,-depth-.47,0)].flatMap(([x,,z])=>[x,z]));
      b.quad('solid',at(s,-depth,-.16),at(s,-depth,1.18),at(s,-depth-.47,1.18),at(s,-depth-.47,-.16),0x83796b);
    }
    const mid=(a+c)*.5;
    if(i%3!==1) {
      const p=offsetAt(mid,-depth-.22);
      b.box(at(mid,-depth-.22,1.23),[1.32,.22,.46],0xbdb09a,Math.atan2(-p.dz,p.dx));
    }
    if(!compact||i%2===0)bush(mid,-depth-1.42,3.9+Math.sin(i*3.8),4.3,i%4===0?'redShrub':'hazel');
  }
  plants.flush();
}

export function addFrontages(scene,maps,ground,compact,shadows,contact) {
  const access=addApproachBuildings(scene,maps,ground,compact,shadows,contact);
  const solid=surface(null);
  solid.userData.compact=compact;
  const groundFinish=map=>{
    const finish=surface(map||null,{roughness:.89},false);
    Object.assign(finish.userData,{ground:true,patina:false});
    return finish;
  };
  const forecourt=groundFinish(maps.asphalt_04);
  const stone=surface(shadows?fieldstone(128):null);
  if(stone.map)stone.color.setRGB(.85,.83,.80);
  if(forecourt.map)forecourt.color.setRGB(2.6,2.77,3.1);
  const b=new Batch(scene,{solid,marking:groundFinish(null),stone,forecourt},185);
  forecourts(b,access);
  for(const side of [-1,1]){
    const d=side*3;
    band(b,'marking',-343,-24,d-.044,d+.044,.034,0xe2dfd3);
    if(!compact)for(let s=-29;s>-334;s-=1.29){
      const p=offsetAt(s,side*3.28);
      const y=ground(p.x,p.z).height-p.y;
      band(b,'marking',s-.014,s,d*1.069,d*1.122,y+.003,0x736d63);
    }
  }
  band(b,'marking',-329,-24,-.014,.014,.028,0x857f74);
  for(let s=-28;s>=-282;s-=8){
    if(crossings.some(x=>Math.abs(s+1.5-x)<4))continue;
    band(b,'marking',s,s+2.93,-.079,-.016,.033,s>-90?0xd4cfc5:0xbdb9b2);
  }
  for(const [s,d] of [[-6.2,-1.31],[-34,-1.04],[-68,1.06],[-104,-1.38],[-151,1.13],[-206,-.75],[-258,1.1]]){
    const p=offsetAt(s,d);
    casting(b,[p.x,p.z],0,tiles.round,.59,.59,.039,[.48,.42,.36]);
  }
  for(let s=-33;s>-310;s-=26.5)for(const d of [-2.94,2.94]){
    const p=offsetAt(s,d);
    casting(b,[p.x,p.z],Math.atan2(p.dz,p.dx),tiles.grate,.39,.51,.04);
  }
  roadSigns(b,ground,contact,access.shops);
  roadside(scene,b,ground,compact,shadows,maps,contact);
  b.flush();
}
