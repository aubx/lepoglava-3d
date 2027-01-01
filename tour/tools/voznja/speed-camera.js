// The fixed speed camera on Janka Leskovara and the frontage it stands
// behind. The Ministry of the Interior lists it on the D206 by No. 43. The
// owner's Look Around view and Kamera 4–8 show it on the concrete lamp
// column at the slatted fence, with a lens towards each direction. Eight
// bearings place the column within a decimetre. OpenStreetMap (ODbL), node
// 12356605723, gives the 50 km/h limit. The game leaves out the 10 km/h that
// the police take off a reading, because the Fićo tops out at 55 and would
// never earn a ticket. The reach of the radar is an estimate.
import {block} from './frontage.js';
import {span} from './leskovara-wire.js';
import {sedge} from './lesk-yard-planting.js';
import {frame,paintSurface,surface} from './mesh.js';
import {elevation,randomSequence,TAU} from './site.js';

const at=(x,z,yaw=0,lift=0)=>frame(x,elevation(x,z)+lift,z,yaw);
// Along the street from the column, heading south.
const along=[.433,.901];
export const speedCamera={x:455.07,z:1134.15,limit:50,reach:15.5,
  place:'Ul. Janka Leskovara 43',road:'D206'};
const {x:poleX,z:poleZ}=speedCamera;

// The housing hangs behind the column. Its two glass faces lean forward, so
// each lens looks down at the cars that approach it.
const facing=.21,mount=[455.317,1134.10],middle=3.75,lean=.13,reachOut=.235;
const lens=[-.045,.17,reachOut+lean*.17];
const housing=end=>at(...mount,end>0?facing:facing+Math.PI,middle);
export function speedCameraLens(inbound){
  const [u,h,w]=lens,end=inbound?1:-1;
  return housing(end)(u*end,h,w);
}

// The outline of the housing: a slot with round ends, counterclockwise.
const steps=9;
function slot(wide,high){
  const r=wide/2,straight=high/2-r,points=[];
  for(let i=0;i<=steps;i++){const a=Math.PI*i/steps;points.push([r*Math.cos(a),straight+r*Math.sin(a)]);}
  for(let i=0;i<=steps;i++){const a=Math.PI*(1+i/steps);points.push([r*Math.cos(a),-straight+r*Math.sin(a)]);}
  return points;
}

const shell=0xdfe1de,rim=0xeceeeb,black=0x0b0d0f;
function twinCamera(b){
  const f=housing(1),[c,s]=[Math.cos(f.yaw),Math.sin(f.yaw)];
  // White body, waisted in the middle and flared towards both faces.
  const half=[[reachOut,.262,.68,1],[.2,.262,.68,1],[.11,.249,.65,.5],[0,.242,.635,0]];
  const sections=[...half,...half.slice(0,-1).reverse().map(([w,...rest])=>[-w,...rest])]
    .map(([w,wide,high,tilt])=>({wide,high,points:slot(wide,high),
      ring:slot(wide,high).map(([u,h])=>f(u,h,w+Math.sign(w)*tilt*lean*h))}));
  const normal=({points,wide,high},i)=>{
    const [u,h]=points[i],straight=high/2-wide/2,v=Math.sign(h)*Math.max(0,Math.abs(h)-straight);
    const d=Math.hypot(u,v)||1;
    return [c*u/d,v/d,-s*u/d];
  };
  for(let k=1;k<sections.length;k++){
    const near=sections[k-1],far=sections[k],n=near.points.length;
    for(let i=0;i<n;i++){
      const j=(i+1)%n;
      b.quad('trim',far.ring[i],far.ring[j],near.ring[j],near.ring[i],shell,undefined,
        [normal(far,i),normal(far,j),normal(near,j),normal(near,i)]);
    }
  }
  for(const end of [1,-1]){
    const g=housing(end),eye=lens[0]*end;
    const flat=(points,w,ink,kind='trim')=>b.face(kind,points.map(([u,h])=>g(u,h,reachOut+w+lean*h)),ink,points.flat());
    const disc=(r,u,h)=>Array.from({length:14},(_,i)=>[u+r*Math.cos(TAU*i/14),h+r*Math.sin(TAU*i/14)]);
    flat(slot(.262,.68),0,rim);
    flat(slot(.208,.625),.004,black,'paint');
    // The lens glints near the top, above the flash and the radar window.
    flat(disc(.034,eye,lens[1]),.008,0xb9c0c4);
    flat(disc(.023,eye,lens[1]),.011,0x26323c,'paint');
    flat(disc(.008,eye-.006,lens[1]+.008),.014,0xf2f5f6);
    flat(disc(.030,-eye*.2,-.02),.007,0x1c2023);
    flat(disc(.024,-eye*.2,-.026),.010,black,'paint');
    flat([[-.078,-.235],[.078,-.235],[.078,-.12],[-.078,-.12]],.007,0x15181a);
  }
  // Cable gland on the crown.
  b.tube(f(-.05,.30,-.02),f(-.05,.335,-.02),.017,.013,0x2b2e30,6,'trim');
}

function signs(b){
  if(typeof document==='undefined')return 'trim';
  const id='leskovara camera signs';
  b.materials[id]??=surface(paintSurface(512,256,ctx=>{
    ctx.lineJoin=ctx.lineCap='round';
    const triangle=(inset,ink)=>{
      const t=[[128,8+2*inset],[250-1.73*inset,219-inset],[6+1.73*inset,219-inset]];
      ctx.fillStyle=ink;ctx.beginPath();t.forEach(p=>ctx.lineTo(...p));ctx.closePath();ctx.fill();
    };
    ctx.fillStyle='#e9e6dd';ctx.fillRect(0,0,256,256);
    triangle(4,'#b8262c');triangle(24,'#f3f1ea');
    // The figure strides over five bars that spread towards the viewer.
    ctx.strokeStyle=ctx.fillStyle='#1d1f20';
    ctx.beginPath();ctx.arc(127,88,8,0,TAU);ctx.fill();
    const line=(w,...p)=>{ctx.lineWidth=w;ctx.beginPath();p.forEach(q=>ctx.lineTo(...q));ctx.stroke();};
    line(15,[127,107],[127,133]);line(7,[122,104],[108,117],[104,131]);line(7,[132,104],[146,116],[151,130]);
    line(9,[124,136],[116,159],[106,183]);line(9,[130,136],[139,159],[149,183]);
    ctx.lineCap='butt';
    for(const [a,c] of [[92,77],[110,103],[128,128],[146,153],[164,179]])line(10,[a,166],[c,187]);
    // SPINA, the massage studio at the slate house.
    ctx.lineCap='round';
    ctx.fillStyle='#d8dcdb';ctx.fillRect(256,0,256,256);
    ctx.strokeStyle='#3c4649';
    ctx.lineWidth=2.6;
    ctx.beginPath();ctx.moveTo(382,22);ctx.bezierCurveTo(369,18,366,34,374,41);
    ctx.bezierCurveTo(358,52,352,68,354,88);ctx.moveTo(384,24);ctx.bezierCurveTo(394,36,378,46,384,58);
    ctx.bezierCurveTo(388,68,382,74,390,84);ctx.stroke();
    ctx.beginPath();ctx.moveTo(318,95);ctx.bezierCurveTo(345,76,366,108,390,88);
    ctx.bezierCurveTo(408,76,428,84,438,97);ctx.stroke();
    ctx.fillStyle='#4a5356';ctx.textAlign='center';ctx.textBaseline='alphabetic';
    ctx.font='54px Georgia, serif';ctx.fillText('SPINA',384,150,196);
    ctx.font='12px Arial, sans-serif';
    ctx.fillText('STUDIO ZA MASAŽU I',384,170,180);ctx.fillText('MANUALNE TEHNIKE',384,187,180);
    ctx.fillStyle='#2f3638';ctx.fillRect(256,199,256,5);
    ctx.beginPath();for(const p of [[424,230],[446,214],[446,224],[466,224],[466,236],[446,236],[446,246]])ctx.lineTo(...p);
    ctx.fill();
    ctx.font='600 22px Arial, sans-serif';ctx.textAlign='left';ctx.fillText('ULAZ',330,238);
  }),{roughness:.8});
  return id;
}

const cement=0xc3c2ba,zinc=0xb4b9ba,cable=0x202224;
const columnHeight=7.75;
// A spun concrete column with a street lamp on a short arm.
function lampColumn(b,x,z,arm,yaw){
  const f=at(x,z,yaw),radius=h=>.145-.045*h/columnHeight;
  b.tube(f(0,-.35,0),f(0,columnHeight,0),radius(0),radius(columnHeight),cement,12);
  // Tie wires left from hanging cables and boards.
  for(const h of [.95,2.4,4.15,4.23,5.2,6.25])
    b.tube(f(0,h,0),f(0,h+.007,0),radius(h)+.003,radius(h)+.003,0x6c6d69,10,'trim',false);
  const h=6.78,end=[0,h+.22,arm];
  b.box(f(0,h,.11),[.17,.2,.09],zinc,yaw,'trim');
  b.tube(f(0,h,.1),f(...end),.03,.026,zinc,7,'trim');
  b.tube(f(0,h+.2,arm-.1),f(0,h+.26,arm+.16),.05,.1,0xd4d6d2,8,'trim');
  b.tube(f(0,h+.26,arm+.16),f(0,h+.27,arm+.52),.1,.045,0xd4d6d2,8,'trim');
  b.box(f(0,h+.18,arm+.26),[.15,.035,.36],0xefe9d4,yaw,'trim');
  b.streetLight(f(0,h+.16,arm+.26));
  return f;
}

function cameraColumn(b){
  const street=Math.atan2(-along[1],along[0]);
  const f=lampColumn(b,poleX,poleZ,1.35,street),radius=h=>.145-.045*h/columnHeight;
  const from=frame(...f(0,0,0),facing);
  // Two pairs of bands hold the plate between column and housing.
  for(const h of [3.62,3.86])for(const d of [0,.045])
    b.tube(f(0,h+d,0),f(0,h+d+.018,0),radius(h)+.007,radius(h)+.007,0xc9cdce,12,'trim',false);
  b.box(from(.135,middle-.02,.0),[.07,.34,.17],zinc,facing,'trim');
  b.tube(from(.1,middle,0),from(.19,middle,0),.105,.105,shell,14,'trim');
  twinCamera(b);
  // Junction box on the street side with a loop of cable below it.
  const box=frame(...f(0,0,0),Math.atan2(-.87,-.49)),put=block(b,box);
  put(0,4.13,.18,.145,.215,.08,0xe1e3df,'trim',false);
  put(0,4.13,.222,.128,.198,.006,0xeceeea,'trim',false);
  const loop=[[-.02,4.025,.18],[-.03,3.96,.19],[-.10,3.92,.155],[-.15,3.98,.05]];
  for(let i=1;i<loop.length;i++)b.tube(box(...loop[i-1]),box(...loop[i]),.011,.011,cable,5,'trim',false);
  const [cx,cz]=[.34,-.94];
  b.tube([poleX+cx*.155,f(0,.1,0)[1],poleZ+cz*.155],[poleX+cx*.112,f(0,7.5,0)[1],poleZ+cz*.112],.011,.011,cable,5,'trim',false);
  for(let i=0;i<8;i++){
    const p=k=>f(-.06+.13*Math.cos(k*TAU/8),7.3+.25*Math.sin(k*TAU/8),-.15);
    b.tube(p(i),p(i+1),.014,.014,cable,4,'trim',false);
  }
  // Pedestrian crossing ahead, clamped to the south face of the column.
  const id=signs(b),g=frame(...f(0,0,0),.21),low=2.74,side=.86,rise=.745;
  const face=(w,kind,ink,uv)=>b.face(kind,[g(-side/2,low,w),g(side/2,low,w),g(0,low+rise,w)],ink,uv);
  face(.172,'trim',0x9fa4a4,[0,0,1,0,.5,1]);
  face(.180,id,0xffffff,[6/512,1-219/256,250/512,1-219/256,128/512,1-8/256]);
  for(const h of [2.84,3.17])b.tube(g(0,h,0),g(0,h+.02,0),radius(h)+.006,radius(h)+.006,zinc,12,'trim',false);
  b.box(g(0,3.0,.153),[.05,.42,.03],zinc,.21,'trim');
  return f;
}

// Posts of the slatted fence in front of the slate house, from the lawn to
// the Bistro parking: stone baskets with a wicket, then the sliding gate.
const baskets=[[453.65,1133.11],[454.66,1135.21],[455.68,1137.29],[456.69,1139.41],[457.7,1141.52],
  [458.31,1142.83],[461.52,1149.04],[463.15,1152.19],[465,1155.9]];
export const slatFenceStart=[453.45,1132.7];
function slatFence(b){
  const iron=0x4a545b,rnd=randomSequence(4312);
  for(let i=0;i<baskets.length;i++){
    const [x,z]=baskets[i],next=baskets[i+1]??baskets[i-1],sign=baskets[i+1]?1:-1;
    const yaw=Math.atan2(-(next[1]-z)*sign,(next[0]-x)*sign),f=at(x,z,yaw),put=block(b,f);
    put(0,.56,0,.35,1.32,.35,0xb4b6b2);
    // Broken stone behind the mesh, on the face towards the street.
    for(let j=0;j<13;j++)for(let k=0;k<4;k++){
      const u=-.128+k*.085+(rnd()-.5)*.03,y=.05+j*.092+(rnd()-.5)*.03,r=.036+rnd()*.022,turn=rnd()*TAU;
      const chip=Array.from({length:5},(_,n)=>[u+r*Math.cos(turn+n*TAU/5)*(.8+.35*rnd()),y+r*Math.sin(turn+n*TAU/5)*(.7+.35*rnd())]);
      const grey=Math.round(168+84*rnd());
      b.face('trim',chip.map(([a,h])=>f(a,h,.177)),grey<<16|grey<<8|grey-7,chip.flat());
    }
    for(const u of [-.195,.195])put(u,.6,0,.045,1.36,.36,iron,'trim');
    put(0,1.265,0,.45,.055,.41,iron,'trim',false);
    if(i===baskets.length-1)break;
    const wicket=i===4,sliding=i===5,length=Math.hypot(next[0]-x,next[1]-z)-.46;
    const drop=elevation(...next)-elevation(x,z),slope=drop/(length+.46);
    if(!wicket&&!sliding)put(.23+length/2,drop/2-.02,0,length,.24,.2,0xb2b0a7);
    const parts=sliding?3:1,part=length/parts;
    for(let p=0;p<parts;p++){
      const u=.23+part*(p+.5),base=slope*u;
      for(let j=0;j<8;j++)put(u,.2+base+j*.132,0,part,.095,.035,iron,'trim');
      if(sliding)for(const side of p?[0]:[0,1])put(.23+part*(p+1-side),.64+base,0,.06,1.12,.06,iron,'trim');
    }
    // Top and bottom rails of the two gates.
    if(wicket||sliding)for(const h of [.12,1.21])put(.23+length/2,h+drop/2,0,length,.05,.055,iron,h<1?'solid':'trim');
  }
  // Feather grass by the column.
  for(const [x,z] of [[456.1,1135.7],[456.9,1137.4]]){
    sedge(b,x,z,.95,1.15,{tones:[0x6f8b3f,0x88a052,0x5f7a38]});
    sedge(b,x,z,1.75,.5,{tones:[0xc9bd9a,0x9aa262,0xd6ccb0]});
  }
}

function studioSign(b){
  const id=signs(b),yaw=Math.atan2(-.485,-.875),f=at(454.19,1132.73,yaw),put=block(b,f);
  put(0,1.5,0,.075,3.36,.075,0x2c3032,'trim');
  put(.49,2.62,0,.93,1.04,.035,0x2c3032,'trim',false);
  b.panel(id,f,.49,2.62,.021,.9,1,0xffffff,[.5,0,1,0,1,1,.5,1]);
  const back=frame(...f(0,0,0),yaw+Math.PI);
  b.panel('trim',back,-.49,2.62,.021,.85,.95,0xdfe5e5);
}

export function buildSpeedCamera(b){
  slatFence(b);
  studioSign(b);
  const f=cameraColumn(b),next=lampColumn(b,467.65,1161.58,1.2,Math.atan2(-along[1],along[0]));
  const north=[442.6,elevation(442.6,1104.6)+8.2,1104.6];
  span(b,f(0,7.45,0),north,.55,.018);
  span(b,f(0,7.5,0),next(0,7.5,0),.5,.018);
  // Slack service line across the street to the eaves of the yellow house.
  span(b,f(0,7.5,0),[427.3,elevation(424.2,1131.1)+7,1135.8],1.9,.012);
  // House service to the south gable of No. 41.
  span(b,f(0,7.4,0),[460.4,elevation(460.4,1112)+5.7,1112],.4,.012);
}

// Distance to the south of the pole along the street and to its west across it.
export function trapPosition({x,z}){
  const dx=x-speedCamera.x,dz=z-speedCamera.z;
  return {ahead:dx*along[0]+dz*along[1],across:dz*along[0]-dx*along[1]};
}

// The fines of Article 53 of the Croatian Road Traffic Safety Act for driving
// above the limit in a settlement, in euros. Consolidated text of December 2026.
export function speedingFine(over){
  return over<=10?30:over<=20?60:over<=30?130:over<=50?390:1320;
}

// One lens watches each direction and takes the front of a vehicle as it
// comes within reach.
export function speedReading(from,to){
  const a=trapPosition(from),b=trapPosition(to),{reach,limit}=speedCamera;
  const inbound=b.ahead<a.ahead,line=inbound?reach:-reach;
  const crossed=(a.ahead-line)*(b.ahead-line)<=0&&a.ahead!==b.ahead;
  // A jump from the map passes over the line without driving across it.
  if(!crossed||Math.abs(a.ahead-b.ahead)>9||b.across<1.5||b.across>10.5)return null;
  const speed=Math.round(Math.abs(to.speed)*3.6);
  if(speed<=limit)return null;
  return {speed,limit,over:speed-limit,fine:speedingFine(speed-limit),inbound};
}
