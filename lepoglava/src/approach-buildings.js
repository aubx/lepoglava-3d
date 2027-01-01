import { addSecondRow } from './second-row.js';
import { wallContact } from './obstacles.js';
import { Batch, frame, rgb, surface, tint } from '../../tour/tools/voznja/mesh.js';
import { block, pitched, rainPipe } from '../../tour/tools/voznja/frontage.js';

// Ulica hrvatskih pavlina. Survey coordinates are the centres of street edges,
// with +u to a viewer's right and +w out towards the road. The outlines below
// are the projected OSM ways (© OpenStreetMap contributors, ODbL) in that
// frame, simplifying collinear points. The T-shaped public building is one
// outline with two roof axes. Openings, setbacks, heights and roof pitches are
// estimates from the October 2025 street views. Obscured yard sides are inferred.
const pi = Math.PI;
const lime = 0xeee9dc, chalk = 0xf6f2e9, limestone = 0xb7ac98, zinc = 0x625e55;
const clay = 0xad5338, brick = 0x9f4e39, oak = 0x5e4937, iron = 0x393d3b;
const shift = (f,u,y,w,turn=0) => frame(...f(u,y,w),f.yaw+turn);
const centres = (n,span) => Array.from({length:n},(_,i)=>span*((i+.5)/n-.5));
const pane = (u,y,w,h,options) => ({u,y,w,h,...options});
const door = (u,base,w,h,wood=oak) => pane(u,base+h/2,w,h,{door:true,wood});
const row = (n,span,y,w,h,style) => centres(n,span).map(u=>pane(u,y,w,h,style));
const plaster = (b,f,x,y,z,w,h,ink) =>
  b.panel('plaster',f,x,y,z,w,h,ink,[x-w/2,y-h/2,x+w/2,y-h/2,x+w/2,y+h/2,x-w/2,y+h/2]);

// Localised streaks use the same metre UVs as the underlying limewash.
// Fade each irregular fan back into the render at its rim. The bounds are
// chosen on the solid piers and spandrels, clear of the recessed glass.
function wash(b,f,tone,marks,du=0,dv=0) {
  const n=b.compact?7:11;
  for(const [i,[u,v,w,h,gain]] of marks.entries()) {
    const points=[[u,v]], colors=[tint(tone,gain)];
    for(let k=0;k<n;k++) {
      const a=2*pi*k/n, r=.83+.17*Math.sin(13*i+17*k);
      points.push([u+w*r*Math.cos(a),v+h*r*Math.sin(a)]);
      colors.push(rgb(tone));
    }
    points.push(points[1]);
    colors.push(colors[1]);
    b.face('plaster',points.map(([x,y])=>f(x,y,.012+i*.001)),tone,
      points.flatMap(([x,y])=>[x+du,y+dv]),undefined,colors);
  }
}

// Exposed coarse render inside the softer run-off stains.
function chipped(b,f,points,ink) {
  b.face('plaster',points.map(([x,y])=>f(x,y,.031)),ink,points.flat());
}

function windowBay(b,f,o,wall,distant) {
  const {u,y,w,h,wood=chalk,bars=1,cross=.67,shutter=0,arch=false} = o;
  const left=u-w/2, right=u+w/2, bottom=y-h/2, top=y+h/2;
  const z = distant ? .022 : -(o.depth ?? .17);
  const panel=(x,v,d,a,c,ink)=>b.panel('solid',f,x,v,d,a,c,ink);
  if (!distant) {
    // The street walls are cut through to the glass. Their returns remain
    // visible along the road at shallow driving angles, including under sills.
    for (const x of [left,right]) {
      b.quad('solid',f(x,bottom,0),f(x,bottom,z),f(x,top,z),f(x,top,0),tint(wall,x===left?.63:.78));
    }
    for (const v of [bottom,top]) {
      b.quad('solid',f(left,v,0),f(right,v,0),f(right,v,z),f(left,v,z),v===top?tint(wall,.45):limestone);
    }
  }
  const edge = o.edge ?? (o.door ? .1 : .066);
  const room = o.room ?? (arch ? 0x29251f : 0x2d3434);
  const high = o.sky ?? (arch ? 0x55514b : 0x717d82);
  const shade=tint(high,.89+.1*Math.sin(u*19+y*13));
  b.quad('solid',f(left,bottom,z),f(right,bottom,z),f(right,top,z),f(left,top,z),
    room,undefined,undefined,[rgb(room),rgb(room),shade,shade]);
  if (distant) {
    panel(u,y,z+.016,.055,h,wood);
    panel(u,top+.035,z,.08+w,.08,tint(wall,.82));
    return;
  }
  for(const s of [-1,1]) {
    panel(u+s*(w-edge)/2,y,z+.019,edge,h,wood);
    panel(u,y+s*(h-edge)/2,z+.02,w-2*edge,edge,wood);
  }
  for(let k=1;k<=bars;k++) panel(left+k*w/(bars+1),y,z+.027,edge,h-.08,wood);
  if (cross) panel(u,bottom+h*cross,z+.028,w-.075,edge*.86,wood);
  if (o.door) {
    panel(u,bottom+.44,z+.032,w-.14,.78,wood);
    const count=w>1.45?2:1;
    for(const x of centres(count,w-.18)) panel(u+x,bottom+.44,z+.038,(w-.18)/count-.105,.56,tint(wood,.63));
    block(b,f)(u+(count===2?.095:w*.35),bottom+1.09,z+.084,.038,.29,.066,0xc3b087);
  } else {
    if (b.compact) panel(u,bottom-.052,.048,w+.2,.104,limestone);
    else block(b,f)(u,bottom-.048,.003,w+.22,.096,.326,o.sill??limestone,'solid',false);
    if (shutter) {
      panel(u,top-h*shutter/2,z+.048,w,h*shutter,0xcac1ab);
      if(!b.compact) for(let d=.113;d<h*shutter;d+=.113) panel(u,top-d,z+.057,w,.016,0x928979);
    }
  }
  if (arch) {
    // Shallow segmental brick lintels with a narrow darker weathering course.
    const n=b.compact?5:9;
    const point=(k,r,d)=>f(u+(k/n-.5)*(w+.17+.85*r),top+.119*(1-(2*k/n-1)**2)+r,d);
    const soffit=Array.from({length:n+1},(_,i)=>point(n-i,0,.026));
    b.face('solid',soffit,tint(wood,.48),soffit.flatMap(()=>[0,0]));
    for(let i=0;i<n;i++) {
      b.quad('solid',point(i,0,.026),point(i+1,0,.026),point(i+1,.181,.045),point(i,.181,.045),
        tint(brick,.83+.14*((i*3)%4)));
      if(!b.compact) b.quad('solid',point(i,.181,.05),point(i+1,.181,.05),point(i+1,.22,.07),point(i,.22,.07),oak);
    }
  }
}

// A wall follows its own surveyed edge. Divide only at the openings that
// intersect each horizontal band, avoiding an all-by-all grid per façade.
function wall(b,site,a,c,top,ink,holes=[],options={}) {
  if (b.contact) wallContact(b.contact,site,a,c);
  const dx=c[0]-a[0], dz=c[1]-a[1], width=Math.hypot(dx,dz);
  const f=shift(site,(a[0]+c[0])/2,0,(a[1]+c[1])/2,-Math.atan2(dz,dx));
  // The cut belongs to the building, including its recessed and rear walls.
  const {base,stone}=site;
  const {distant=false,aged=false}=options;
  const span=width/2, foot=-3.6;
  holes.sort((a,c)=>a.u-c.u);
  const cuts=[foot,base,top-.25,top];
  if(aged) cuts.push(base+.72,top-.89);
  if (!distant) for (const o of holes) cuts.push(o.y-o.h/2,o.y+o.h/2);
  cuts.sort((a,c)=>a-c);
  for(let i=1;i<cuts.length;i++) {
    const d=cuts[i-1], t=cuts[i], y=(d+t)/2;
    if (t-d<.0001) continue;
    const render=y<base?stone:y>top-.25?tint(ink,.76):ink;
    const strip=(l,r)=>{
      if(r-l<=.0001) return;
      if(!aged) return plaster(b,f,(l+r)/2,y,0,r-l,t-d,render);
      // Shade the masonry itself around the cuts so the damp line can
      // never mask a sill, an entrance or a low basement window.
      const shade=(x,v)=>{
        const damp=Math.max(0,1-Math.abs(v-base)/.72);
        const eave=Math.max(0,1-(top-v)/.89);
        return tint(render,1-damp*(.31+.12*Math.sin(3.12*x))-.36*eave);
      };
      b.quad('plaster',f(l,d,0),f(r,d,0),f(r,t,0),f(l,t,0),render,
        [l,d,r,d,r,t,l,t],undefined,[shade(l,d),shade(r,d),shade(r,t),shade(l,t)]);
    };
    let start=-span;
    if(!distant) for(const o of holes) {
      if(Math.abs(y-o.y)>=o.h/2) continue;
      strip(start,o.u-o.w/2);
      start=o.u+o.w/2;
    }
    strip(start,span);
  }
  for(const o of holes) windowBay(b,f,o,ink,distant);
  if(!distant) {
    block(b,f)(0,top-.146,.066,width+.045,.157,.18,tint(ink,.94),'solid',false);
    if(options.band) block(b,f)(0,options.band,.054,width+.02,.14,.161,options.bandTone??lime,'solid',false);
  }
  return f;
}

function roof(b,f,width,depth,eave,rise,wall,tone,hip=0) {
  // Reuse Tour's metre-based pitched roof, soffits, gutters and ridge.
  // Keep the existing clay scan shared with the church, including in saving mode.
  const red=rgb(tone)[0];
  const glaze=red>.41?0xfff6f1:red>.27?0xd4c7bc:red>.1?0xb1a396:0x726f67;
  pitched(b,f,width,depth,eave,rise,wall,b.materials.tiles.map?glaze:tone,{
    wall:'plaster',roofMaterial:'tiles',verge:.31,overhang:.38,gutter:0x544a41,hip,ridge:tint(tone,.79),
  });
}

function stack(b,f,u,w,top,colour) {
  const p=block(b,f);
  p(u,top-1.08,w,.57,2.16,.52,colour,'plaster');
  p(u,top-.07,w,.71,.135,.66,0x6a5a4d);
  p(u,top+.045,w,.58,.103,.51,0x8c6b56);
  p(u,top+.104,w,.36,.022,.28,iron);
}

function stairs(b,f,u,w,level,count,reach=.45) {
  const p=block(b,f);
  const [x,y,z]=f(u,level,reach+count*.29);
  const step=Math.max(.08,(y-b.ground(x,z).height)/count);
  if (b.contact) {
    const depth=reach+count*.29;
    const [cx,,cz]=f(u,0,depth/2);
    b.contact.box(cx,cz,w,depth,f.yaw);
  }
  // The head of the run can stand well above the downhill lawn.
  // Sink every riser to the same footing under all four corners.
  let base=level;
  for(const a of [u-w/2,u+w/2])for(const d of [0,reach+count*.29]){
    const [px,origin,pz]=f(a,0,d);
    base=Math.min(base,b.ground(px,pz).height-origin-.24);
  }
  for(let i=0;i<count;i++) {
    const deep=i?.296:reach+.29, mid=i?reach+.29*(i+.5):deep/2;
    const high=level-i*step;
    p(u,(high+base)/2,mid,w,high-base,deep,0xaaa398);
    p(u,high-.036,mid,w+.022,.074,deep+.044,0xc6c0b5);
  }
  // Return the actual bottom nosing in the facade frame. A landing starts
  // just under the last tread and continues straight out through the door axis.
  return (distance,across=0)=>{
    const [x,,z]=f(u+across,0,reach+count*.29+distance);
    return [x,z];
  };
}

function porch(b,f,u,w,top,reach) {
  const p=block(b,f);
  const slope=(x,d)=>f(u+x,top-d*.295,d);
  b.quad('tiles',slope(-w/2,reach),slope(w/2,reach),slope(w/2,0),slope(-w/2,0),
    b.materials.tiles.map?0xb5a6a0:clay,[0,0,w,0,w,reach,0,reach]);
  p(u,top-reach*.295-.064,reach,w,.135,.142,oak,'solid',false);
  for(const s of [-1,1]) {
    const x=u+s*(w/2-.14);
    const [px,origin,pz]=f(x,0,reach-.12);
    b.contact?.post(px,pz,.06);
    const foot=b.ground(px,pz).height-origin-.22, head=top-reach*.295;
    p(x,(head+foot)/2,reach-.12,.105,head-foot,.105,oak);
    b.tube(f(x,top-.16,0),f(x,top-reach*.295-.11,reach),.086,.086,oak,4,'solid',false);
  }
}

function roofLight(b,f,u,depth,eave,rise,w=1.44) {
  // The repeated dark openings are flush with the clay slope.
  const part=(width,lo,hi,offset,ink,sky=ink)=>{
    const at=(x,d)=>f(u+x,eave+d*rise/(depth/2+.38)+offset,.38-d);
    b.quad('solid',at(-width/2,lo),at(width/2,lo),at(width/2,hi),at(-width/2,hi),
      ink,undefined,undefined,[rgb(ink),rgb(ink),rgb(sky),rgb(sky)]);
  };
  part(w,.99,2.56,.055,0x302a25);
  part(w-.27,1.1,2.39,.079,0x394040,0x748082);
  part(w-.22,1.09,1.24,.1,0x96948b);
}

function cottage(b,s) {
  const wallTone=0xd4c4a9, h=3.63, d=12.28, a=7.655;
  const holes=[door(-1.3,.52,1.25,2.31),...[-5.68,-3.47,1.56,4.02,6.03].map((x,i)=>
    pane(x,1.94,1.15,1.47,{wood:oak,shutter:[.5,0,.17,.73,0][i]}))];
  const front=wall(b,s,[-a,0],[a,0],h,wallTone,holes,{aged:true});
  b.access.cottage=stairs(b,front,-1.3,1.83,.52,3);
  porch(b,front,-1.3,2.33,3.21,1.43);
  for(const side of [-1,1]) {
    const g=wall(b,s,[side*a,side>0?0:-d],[side*a,side>0?-d:0],h,wallTone,
      row(3,10.5,1.96,1.23,1.41,{wood:oak,shutter:side>0?.37:0}),{aged:true});
    for(const u of [-.77,.77]) windowBay(b,g,pane(u,4.77,.66,.97,{wood:oak,bars:0}),wallTone,true);
    rainPipe(b,front,side*(a-.29),h,zinc,.38);
  }
  wall(b,s,[a,-d],[-a,-d],h,wallTone,row(4,14,2.16,1.09,1.25),{distant:true});
  roof(b,s,2*a,d,h,3.64,wallTone,0x874934);
  for(const x of [-4.56,1.98,5.81]) stack(b,s,x,-5.06,8.06,0xb19c85);
}

// The large pale end wall seen above the parking bays carries a round blind
// medallion, exposed conduits, a barred opening and the condenser unit.
function shopEnd(b,f) {
  const p=block(b,f);
  for(const y of [4.06,6.18,8.25]) p(0,y,.048,12.41,.126,.133,0xc3bbaa);
  for(const x of [-5.98,-1.11,5.98]) p(x,6.11,.05,.106,4.16,.125,0xc6bdad);
  const disc=(r,z,ink)=>{
    const pts=centres(20,2*pi).map(a=>[r*Math.cos(a)-1.11,6.18+r*Math.sin(a)]);
    b.face('solid',pts.map(([x,y])=>f(x,y,z)),ink,pts.flat());
  };
  disc(.764,.137,0xa69b8a);
  disc(.67,.151,lime);
  disc(.569,.167,0xe2dbce);
  p(-4.66,2.91,.261,1.08,.82,.51,0xd1cbbd,'solid',false);
  p(-4.69,2.91,.53,.73,.664,.035,0x797b73);
  if(!b.compact) {
    b.tube(f(-4.69,2.91,.55),f(-4.69,2.91,.559),.308,.308,0x37423e,16,'solid',true);
    b.tube(f(-4.69,2.91,.56),f(-4.69,2.91,.571),.075,.075,0x8c928e,8,'solid',true);
    for(let i=0;i<9;i++) b.panel('trim',f,-4.97+i*.07,2.91,.578,.014,.61,0xafb3a8);
  }
  // Orange litter bin and its mounting post at the shop corner.
  p(-5.71,.43,.32,.068,1.48,.068,iron);
  p(-5.71,.57,.52,.409,.59,.34,0xc47032);
  p(-5.71,.884,.52,.437,.052,.36,0x864423);
  p(-5.71,.77,.695,.32,.102,.016,0x392d23);
  for(let j=0;j<7;j++) b.panel('solid',f,-4.69,2.646+j*.09,.58,.718,.024,0xc7c5ba);
  for(const x of [-2.98,4.83]) p(x,4.07,.119,.039,8.38,.033,0x8a7863);
  for(const x of centres(6,1.1)) b.panel('solid',f,x+1.08,2.46,.036,.03,1.62,iron);
  for(const y of [1.73,2.22,2.71,3.19]) b.panel('solid',f,1.08,y,.046,1.17,.029,iron);
  p(3.21,1.69,.105,.76,.68,.161,0x989385);
  p(3.21,1.69,.191,.59,.57,.035,0x827c6f);
}

function shops(b,s) {
  const h=8.57, tone=0xe0dace, a=15.05, d=12.41;
  // The market and the two small shops have separate shared stairs.
  // Leave the masonry between them intact for the lockers and plaque.
  const openings=row(10,29.3,6.2,1.08,2.13,{wood:0x81694e,cross:.69});
  const pale=0xe6e1d5;
  openings.push(door(-13.21,.86,1.72,2.52,pale),door(-9.58,.86,1.57,2.52,pale),
    pane(2.42,2.32,2.04,2.51,{wood:pale,bars:0,cross:.77}),
    door(4.12,1.14,1.23,2.46,pale),door(6.43,1.14,1.39,2.46,pale),
    door(9.71,1.14,1.4,2.46,pale),pane(12.37,2.4,2.93,2.51,{wood:pale,bars:1,cross:.81}));
  const f=wall(b,s,[-a,0],[a,0],h,tone,openings,{band:4.05,bandTone:0xc2b9aa,aged:true});
  const p=block(b,f);
  for(const x of centres(10,29.3)){
    p(x,7.63,.118,1.62,.136,.284,0xcac0a8);
    p(x,7.51,.068,1.47,.094,.172,0xa99c86);
    for(const k of [-1,1])b.panel('solid',f,x+k*.6,6.19,.042,.112,2.37,0xc8bba2);
  }
  p(0,4.91,.083,30.14,.097,.192,0xd3c9b3);
  for(const side of [-1,1])for(let i=0;i<17;i++)
    p(side*14.77,.93+i*.44,.065,i%2?.48:.35,.406,.154,0xd6cbb4);
  for(const [x,width,base,count] of [[-11.51,6.68,.86,5],[6.36,8.48,1.14,5]]) {
    stairs(b,f,x,width,base,count,.53);
    const rails=x<0?[-14.64,-11.83,-8.39]:[3.98];
    for(const u of rails){
      const [px,y,pz]=f(u,0,1.93);
      const end=b.ground(px,pz).height-y+.97;
      b.tube(f(u,base+.94,.54),f(u,end,1.93),.037,.037,zinc,6,'solid',false);
      for(const [z,top] of [[.54,base+.94],[1.93,end]])p(u,top/2,z,.05,top,.05,zinc);
    }
  }
  p(-11.49,3.98,1.19,7.02,.087,2.48,0x776b5b,'solid',false);
  for(const x of [-14.86,-8.14])p(x,1.89,2.32,.08,4.17,.08,zinc);
  p(-6.98,2.08,.041,1.21,2.49,.082,0xb7382d);
  p(-4.26,2.08,.041,2.73,2.49,.082,0xc34839);
  p(-1.72,2.44,.05,1.84,.93,.079,0x37342f);
  p(9.65,3.92,.109,2.45,.62,.207,0x24242a);
  p(2.42,2.19,.012,1.84,1.79,.042,0x2d3034);
  p(4.97,3.89,.29,.88,.59,.56,0xc3bbaa);
  b.tube(f(4.84,3.89,.565),f(4.84,3.89,.585),.239,.239,0x5d5c56,14,'solid',true);
  // Blue and white parcel bank, with both display recesses facing the street.
  const locker=shift(f,-.03,0,.47);
  const [x,y,z]=locker(0,0,0),bottom=b.ground(x,z).height-y;
  b.contact?.box(x,z,2.54,.87,f.yaw);
  p(-.03,bottom+.99,.47,2.54,2.04,.87,0x464e60);
  for(let i=0;i<5;i++){
    const u=-1.03+i*.5;
    b.panel('solid',f,u,bottom+1.05,.914,.486,1.86,i<3?0x294cb5:0xd9e1df);
    if(!b.compact)for(let k=1;k<9;k++)
      b.panel('solid',f,u,bottom+.11+k*.208,.919,.485,.016,0x929eae);
    if(i===1||i===2)b.panel('solid',f,u,bottom+1.11,.931,.34,.33,0x172636);
  }
  b.access.shops=f;
  const end=wall(b,s,[a,0],[a,-d],h,tone,[pane(.09,6.12,.87,1.52,{wood:oak,cross:0}),
    pane(1.08,2.46,1.07,1.54,{wood:zinc})],{aged:true});
  wash(b,end,tone,[[-5.66,5.08,.56,1.03,.54],[-5.09,4.52,.62,.48,.66],
    [-4.56,7.86,1.6,.64,.63],[-2.8,7.53,.39,1.26,.71],[-3.63,6.12,1.41,.2,.61],
    [.04,5.12,.51,.42,.55],[2.37,7.96,2.16,.58,.69],[3.58,4.13,2.11,.36,.67]]);
  chipped(b,end,[[-5.84,4.39],[-5.44,4.54],[-5.19,4.33],[-4.8,4.29],
    [-5.01,4.94],[-5.42,5.39],[-5.56,5.82],[-5.86,5.73]],0xc5ac88);
  shopEnd(b,end);
  wall(b,s,[a,-d],[-11.92,-d],h,tone,[...row(7,25,6.02,1.31,1.71),...row(6,24,2.54,1.43,1.6)],{distant:true});
  wall(b,s,[-11.92,-d],[-a,0],h,tone,[...row(3,11.11,6.03,1.14,1.66),...row(3,11,2.27,1.31,1.47)],{band:4.05});
  // The oblique north return is 3.13 m shorter at the rear.
  const L=[-a-.32,h,.38], R=[a+.32,h,.38], Q=[a+.32,h,-d-.38], P=[-12.14,h,-d-.38];
  const A=[-11.66,h+3.06,-d/2], B=[a+.32,h+3.06,-d/2];
  const slope=(pts)=>b.face('tiles',pts.map(v=>s(...v)),b.materials.tiles.map?0xbb9a83:0x884530,
    pts.flatMap(([x,y,z])=>[x,Math.hypot(y-h,z+(z<-d/2?d+.38:-.38))]));
  slope([L,R,B,A]); slope([Q,P,A,B]); slope([P,L,A]);
  const gable=[[-d/2-.38,h],[d/2+.38,h],[0,h+3.06]];
  b.face('plaster',gable.map(([x,y])=>end(x,y,0)),tone,gable.flat());
  for(const [v,w] of [[A,B],[L,A],[P,A],[R,B],[Q,B],[L,R],[P,Q],[P,L]])
    b.tube(s(...v),s(...w),.085,.085,zinc,5,'solid',false);
  for(const x of [-14.78,-3.1,14.81]) rainPipe(b,f,x,h,zinc,.38);
  for(const x of [-8.9,6.25]) stack(b,s,x,-5.13,h+3.92,0xb9aa95);
}

// Long dog-leg behind the shops. The two end bays turn back into the yard.
// Use the actual taper instead of extending a box through the shop block.
function works(b,s) {
  const ring=[[-13.14,0],[13.14,0],[13.74,10.4],[22.68,9.26],[21.53,-8.65],
    [-15.19,-5.96],[-26.42,1.3],[-21.02,4.59]];
  const h=5.56, tone=0xc9c1ae;
  for(let i=0;i<ring.length;i++) {
    const a=ring[i], c=ring[(i+1)%ring.length], length=Math.hypot(c[0]-a[0],c[1]-a[1]);
    const n=Math.max(1,Math.floor(length/3.37));
    const bays=row(n,length,3.98,2.1,1.38,{bars:2,wood:0x7d7a68});
    if (i===0||i===2) bays.push(door(0,.41,3.88,2.74,0x646960));
    const f=wall(b,s,a,c,h,tone,bays,{distant:i>2});
    const p=block(b,f);
    p(0,h,.028,length+.05,.23,.223,0x72685c);
    if(i===0||i===2) b.access.works.push(f);
    if(i===0) for(const x of centres(7,25.9)) {
      if(Math.abs(x)>2) p(x,2.78,.054,.21,5.56,.161,0xb4aa98);
    }
  }
  for(const ids of [[0,1,4,5],[1,2,3,4],[5,6,7,0]]) {
    const points=ids.map(i=>ring[i]);
    b.face('solid',points.map(([x,z])=>s(x,h,z)),0x81796f,points.flat());
  }
  for(const x of [-9.04,0,9.04]) roof(b,shift(s,x,0,-1.16),6.74,3.8,h,.82,tone,0x89604a);
}

// Paired projecting gables, decorative brick bands and two covered entrances.
// The courtyard-facing pair is half a storey below the outer sashes.
// The brick courses stop short of that pair on both sides.
function twinHouse(b,s) {
  const tone=0xc7bda4, h=7.65, a=12.35, inset=2.74;
  const detail={band:4.63,bandTone:0x814636,aged:true};
  const timber={wood:0x897761,arch:true,cross:.71,sill:0x685846,sky:0x798084};
  // Keep the porch axes on the original recess. Only the narrow central
  // stair bay stands proud of that line under the existing roof overhang.
  const court=shift(s,0,0,-inset), half=1.76, face=-inset+.33, openings=[];
  for(const side of [-1,1]) {
    const u=side*.82, x=side*4.03, axis=side*.8;
    const wing=wall(b,s,[x-2.27,-inset],[x+2.27,-inset],h,tone,
      [door(axis,.93,1.24,2.21),pane(axis,5.68,1.09,1.77,timber)],
      {aged:true,band:4.54,bandTone:detail.bandTone});
    const z=side<0?-inset:face, end=side<0?face:-inset;
    wall(b,s,[side*half,z],[side*half,end],h,tint(tone,.69),[],{aged:true});
    wash(b,wing,tone,[[-side*1.14,2.48,1.04,1.69,.29],[-side*1.79,5.36,.41,1.97,.46],
      [-side*.63,1.1,.68,.78,.45],[side*1.87,2.43,.32,1.62,.31]]);
    openings.push(pane(u,.88,.92,1.24,{...timber,wood:oak,sky:0x39352f}),
      pane(u,4.08,1.04,1.81,timber),pane(u,6.83,.38,.48,{...timber,bars:0,cross:0,edge:.04}));
  }
  const centre=wall(b,s,[-half,face],[half,face],h,tone,openings,{aged:true});
  wash(b,centre,tone,[[0,3.56,.29,2.64,.31],[-.65,2.64,.96,.46,.39],
    [1.32,2.22,.42,.46,.53],[.08,1.75,.26,1.16,.43],[-1.53,4.23,.19,1.86,.51]]);
  chipped(b,centre,[[-.14,2.15],[.29,2.04],[.18,2.41],[.26,2.68],[.04,3.14],
    [-.09,2.88],[-.23,2.54]],0x948f82);
  for(const side of [-1,1]) {
    const x=side*9.325, u=side*4.83;
    const g=wall(b,s,[x-3.025,0],[x+3.025,0],h,tone,
      [pane(0,2.54,1.03,1.81,{...timber,wood:side<0?lime:oak}),
        pane(0,5.91,1.01,1.88,{...timber,wood:side<0?0x8c8172:lime})],detail);
    wash(b,g,tone,[[side*2.52,2.03,.47,1.71,.39],[-side*1.91,1.12,1.06,.28,.43],
      [side*.12,1.21,.53,.41,.32],[side*1.57,5.57,.96,.96,.49],
      [-side*1.44,6.61,.71,.98,.44],[-side*2.61,5.98,.33,1.44,.52],
      [0,4.87,2.91,.19,.38]]);
    chipped(b,g,[[-2.78,.86],[-1.39,.87],[-1.58,1.03],[-1.89,1.03],
      [-2.26,1.24],[-2.48,1.18],[-2.74,1.52]],0x928b7b);
    for(const k of [-1,1]) {
      b.panel('solid',g,k*.424,h+.73,.028,.242,.53,iron);
      const arc=j=>g(k*.424+.42*Math.cos(pi*j/7),h+.995+.48*Math.sin(pi*j/7),.037);
      for(let j=0;j<7;j++) {
        b.face('solid',[g(k*.424,h+.995,.037),arc(j),arc(j+1)],
          tint(brick,.68+.095*(j%3)),[0,0,1,0,1,1]);
      }
    }
    block(b,g)(0,h+.031,.07,6.1,.135,.178,0xb3a38b);
    const near=side<0?0:-inset;
    wall(b,s,[side*6.3,near],[side*6.3,-inset-near],h,tone,[],detail);
    b.access.twins.push(stairs(b,court,u,1.96,.93,5));
    porch(b,court,u,2.66,4.24,2.32);
    // Look Around at the shops shows a rough masonry cheek tying the
    // north porch to the projecting gable. Leave the stair width clear.
    if(side>0){
      const x=u+1.084;
      const pts=[[0,-.52],[2.28,-.52],[2.28,3.45],[0,4.16]];
      b.face('plaster',pts.map(([z,y])=>court(x,y,z)),0x81796a,pts.flat());
      for(const [z,y] of [[.28,3.45],[1.13,2.87],[1.85,3.16],[.73,2.52],[1.3,1.58]])
        b.panel('solid',shift(court,x-.018,0,z,-pi/2),0,y,0,.298,.128,0x928977);
      if(b.contact)wallContact(b.contact,court,[x,0],[x,2.28],false);
    }
    const pipeX=side*2.965;
    rainPipe(b,g,pipeX,h,zinc,.31);
    if(!b.compact&&side<0){
      for(const x of centres(9,.93))b.panel('solid',g,x,2.54,.022,.014,1.8,zinc);
      for(const y of [2.02,2.64,3.24])b.panel('solid',g,0,y,.024,.98,.021,zinc);
    }
    const back=side<0?-14.37:-17.75;
    const start=side<0?[-12.9,back]:[a,0], end=side<0?[-a,0]:[12.27,back];
    const sash={...timber,wood:0xbdb6a4};
    const gableSide=wall(b,s,start,end,h,tone,[...row(4,13.3,2.44,1.08,1.8,sash),
      ...row(4,13.3,5.86,1.08,1.79,sash)],detail);
    rainPipe(b,gableSide,side*-.5*(Math.abs(back)-.62),h,zinc,.36);
    // Perpendicular ridges run into the main roof over the recessed bays.
    roof(b,shift(s,x-3.025,0,-4.58,-pi/2),9.16,6.05,h,2.77,tone,0x493c30);
    if(!b.compact) {
      for(const [line,offset,length,level] of [[g,0,6.05,detail.band],[court,side*4.03,4.54,4.54]]) {
        for(const x of centres(Math.round(length/.24),length))
          b.panel('solid',line,offset+x,level-.143,.089,.147,.146,0x773c2f);
      }
    }
  }
  const rear=[...row(7,23.4,2.68,1.24,1.61),...row(7,23.4,5.87,1.24,1.61)];
  wall(b,s,[12.27,-17.75],[-12.9,-14.37],h,tone,rear,{distant:true});
  // Follow the skew rear eave with a single pitch back from the ridge.
  const A=[-13.23,h,-inset+.36], B=[12.66,h,-inset+.36], C=[12.66,h,-18.13], D=[-13.23,h,-14.7];
  const L=[-13.23,h+3.97,-8.75], R=[12.66,h+3.97,-8.75];
  for(const pts of [[A,B,R,L],[C,D,L,R]]) {
    b.face('tiles',pts.map(v=>s(...v)),b.materials.tiles.map?0x726f67:0x493c30,
      pts.flatMap(([x,y,z])=>[x,Math.hypot(y-h-3.97,z+8.75)]));
  }
  for(const pts of [[[-12.45,h,-inset],[-12.9,h,-14.37],[-12.67,h+3.97,-8.75]],
    [[12.27,h,-17.75],[a,h,-inset],[12.31,h+3.97,-8.75]]])
    b.face('plaster',pts.map(v=>s(...v)),tone,pts.flatMap(([,y,z])=>[z,y]));
  for(const [a,c] of [[A,B],[C,D],[L,R],[A,L],[D,L],[B,R],[C,R]])
    b.tube(s(...a),s(...c),.085,.085,0x514139,5,'solid',false);
  for(const x of [-6.13,-1.81,5.24]) stack(b,s,x,-8.1,h+4.99,0xc0ad95);
}

function bendHouse(b,s) {
  const h=8.39, d=11.42, a=13.42, tone=0xd4d0c3;
  const dark={wood:0x645441,edge:.105,cross:.52,room:0x242321,sky:0x454947};
  const f=wall(b,s,[-a,0],[a,0],h,tone,[...row(7,24.9,5.86,1.49,1.68,dark),
    ...[-10.7,-7.14,0,3.57,7.14,10.7].map(x=>pane(x,1.94,1.38,1.64,dark)),
    door(-3.57,.51,1.58,2.41)],{aged:true});
  roof(b,s,2*a,d,h,4.55,tone,0x95513a);
  b.access.bend=stairs(b,f,-3.57,2.01,.51,3);
  for(const u of [-12.96,12.96]) {
    rainPipe(b,f,u,h,zinc,.38);
    const [x,y,z]=f(u,0,.29);
    const toe=b.ground(x,z).height-y+.06;
    if(toe<-.28) {
      // The Tour downpipe ends at a fixed depth. Fit the shoe to the lawn.
      b.tube(f(u,-.19,.11),f(u,toe+.11,.11),.064,.064,zinc,7,'trim',false);
      b.tube(f(u,toe+.11,.11),f(u,toe,.29),.064,.064,zinc,7,'trim',false);
    }
  }
  // Approach gable. Three dark square upper bays and just one below.
  const end=wall(b,s,[-a,-d],[-a,0],h,tone,[...row(3,10.15,5.91,1.89,1.93,{...dark,bars:2}),
    pane(.17,1.68,1.86,1.88,{...dark,bars:0,cross:.73})],{aged:true});
  const p=block(b,end);
  p(0,h-.08,.075,d+.19,.23,.218,0x948e7e);
  p(0,h+.075,.084,d+.27,.087,.243,0xc3bca9);
  p(0,h+3.26,.052,.25,.29,.12,0x4d483e);
  // The pediment is mottled around the vent with long vertical streaks.
  // Match the UV origin of Tour's pitched gable at the left eave.
  wash(b,end,tone,[[-2.25,h+1.23,1.59,1.07,.65],[-1.16,h+2.01,.71,1.17,.43],
    [-.56,h+1.55,.59,1.39,.51],[.25,h+1.99,.23,1.79,.4],
    [.89,h+1.39,.57,1.21,.58],[2.12,h+1.16,1.18,.88,.69],
    [3.51,h+.67,1.03,.47,.66],[-3.66,h+.63,.77,.45,.54]],d/2,-h);
  wash(b,end,tone,[[-4.27,1.07,1.39,.49,.59],[-3.08,1.68,.78,1.13,.77],
    [-1.76,1.23,.84,.59,.63],[2.07,1.01,.86,.37,.67],[4.36,1.31,1.18,.63,.74],
    [-3.61,4.59,.66,.42,.71],[.31,4.48,.57,.53,.73],[3.36,4.43,.97,.45,.75]]);
  for(const u of centres(3,10.15)) {
    for(const k of [-1,1]) {
      p(u+k*.986,5.91,.047,.093,2.05,.1,0xaca18d);
      p(u,5.91+k*1.002,.047,1.98,.094,.1,0xa99f8d);
    }
  }
  for(const k of [-1,1]) b.tube(end(k*5.87,h+.06,.106),end(0,h+4.49,.106),.103,.103,zinc,5,'solid',false);
  for(const u of [-5.56,5.56]) p(u,h/2,.045,.147,h,.129,0xc0b8a8);
  wall(b,s,[a,0],[a,-d],h,tone,[...row(3,10.2,5.72,1.47,1.62,dark),
    ...row(3,10.2,2.05,1.47,1.61,dark)]);
  // Back court steps in and out at both ends of the rectangular roadside range.
  for(const [l,r,depth] of [[-a,-5.89,18],[-5.89,3.74,13.79],[3.74,a,19.92]]) {
    const width=r-l, ext=depth-d;
    const g=wall(b,s,[l,-depth],[l,-d],h,tone,ext>4?
      [door(.36,1.08,1.31,2.76),pane(.34,5.57,1.33,1.55,dark)]:[],{aged:l===-a});
    if(l===-a) stairs(b,g,.36,1.59,1.08,2);
    wall(b,s,[r,-d],[r,-depth],h,tone,ext>4?row(2,ext,4.68,1.25,1.48,dark):[],{distant:true});
    wall(b,s,[r,-depth],[l,-depth],h,tone,row(3,width,4.75,1.24,1.61,dark),{distant:true});
    roof(b,shift(s,(l+r)/2,0,-d+.34),width,ext+.34,h,ext*.36,tone,0x814733,Math.min(2,width*.24));
  }
  for(const u of [-7.04,8.05]) stack(b,s,u,-5.05,h+5.23,0xa48b73);
}

function hall(b,s) {
  const a=27.55, d=14.08, h=8.24, tone=0xece7db;
  const white={wood:chalk,bars:2,cross:.54};
  const upper=row(14,53.58,6.32,2.53,1.68,white);
  const lower=centres(14,53.58).map((u,i)=>i===1||i===11?door(u,.63,2.27,3.05,zinc):
    pane(u,2.28,2.68,2.73,{...white,cross:.46}));
  const long=wall(b,s,[-a,0],[a,0],h,tone,[...upper,...lower],{band:4.23});
  for(const u of [-26.94,-11.53,3.84,15.31,26.95]) rainPipe(b,long,u,h,zinc,.38);
  b.access.side=[1,11].map(i=>stairs(b,long,lower[i].u,3.18,.63,4));
  const end=wall(b,s,[a,0],[a,-d],h,tone,[...row(4,13.33,6.39,2.54,1.76,white),
    door(-4.89,.67,2.51,3.09,0x8b8070),...[-1.62,1.67,4.92].map(u=>pane(u,2.28,2.78,2.8,white))],
    {band:4.23});
  b.access.entry=stairs(b,end,-4.89,3.24,.67,4);
  const p=block(b,end);
  p(-4.89,4.12,.66,3.78,.226,1.51,0xd1cab9,'solid',false);
  for(const u of [-6.56,-3.24])p(u,2.27,1.24,.216,3.58,.22,limestone);
  wall(b,s,[-a,-d],[-a,0],h,tone,[...row(4,13.3,6.13,1.84,1.61),...row(4,13.3,2.54,1.84,1.73)],{distant:true});
  wall(b,s,[a,-d],[-a,-d],h,tone,[...row(12,53.2,6.19,1.92,1.68),...row(12,53.2,2.35,1.92,1.73)],{distant:true});
  roof(b,s,a*2,d,h,4.56,tone,clay,6.74);
  for(const x of centres(11,40.86)) roofLight(b,s,x,d,h,4.56,1.52);
  // The hipped end has a slightly shorter run than the long pitch.
  for(const x of [-2.46,1.84]) roofLight(b,end,x,2*(6.74-.38),h,4.56,1.43);
}

function publicWing(b,s) {
  const h=8.32, a=28.835, d=10.12, tone=0xf0edde;
  const narrow={wood:0xe9e5d7,bars:0,cross:0,depth:.18,room:0x555449,sky:0x93917f};
  const bays=[];
  // Groups of narrow lights read as light piers between recessed glass,
  // with an uninterrupted pale horizontal spandrel between the two storeys.
  const joint=7.51, length=joint+a, width=a-joint;
  for(const x of centres(10,length-.82)) for(const u of [-1.035,-.345,.345,1.035]) {
    for(const y of [2.89,6.64]) bays.push(pane(x+u,y,.497,1.43,{...narrow,edge:.045}));
  }
  const f=wall(b,s,[-a,0],[joint,0],h,tone,bays,{band:4.37,bandTone:0xd9d3c3});
  for(const x of [-17.79,-7.21,3.54,14.24]) rainPipe(b,f,x,h,zinc,.38);
  wall(b,s,[-a,-d],[-a,0],h,tone,[...row(4,8.89,6.26,1.07,1.93,narrow),
    ...row(4,8.89,2.26,1.07,1.93,narrow)],{band:4.37});
  roof(b,f,length,d,h,4.52,tone,0xb9583b);
  for(const x of centres(10,length-1.11)) roofLight(b,f,x,d,h,4.52,1.58);
  // The parking entrance projects slightly forward of the long range.
  // Its lower storey is glazed between piers and the hip rises above the join.
  const lead=.74, eave=h+.34, floor=.78, rise=5.59;
  const glass={wood:chalk,bars:2,cross:.42,edge:.111,room:0x625e51,sky:0x969789};
  const axes=centres(6,width-.48);
  const foyer=wall(b,s,[joint,lead],[a,lead],eave,0xf5f2e7,
    [...axes.map(u=>pane(u,6.52,2.65,1.68,glass)),...axes.map((u,i)=>i===0?
      pane(u,2.41,2.61,3.26,{...glass,door:true,depth:.91,bars:1}):pane(u,2.49,2.86,3.13,glass))],
    {band:4.54,bandTone:chalk});
  const p=block(b,foyer);
  b.access.foyer=stairs(b,foyer,axes[0],3.24,floor,4,.34);
  p(axes[0],4.24,.49,3.89,.209,1.08,0xe3dccb,'solid',false);
  for(const side of [-1,1]) p(axes[0]+side*1.57,2.37,.245,.238,3.69,.55,0xd7d0bc);
  for(const u of [axes[2]+1.72,axes[5]+1.5]) rainPipe(b,foyer,u,eave,zinc,.38);
  wall(b,s,[joint,0],[joint,lead],eave,tone);
  wall(b,s,[a,lead],[a,-d],eave,tone,[...row(3,9.91,6.52,2.62,1.98,glass),
    ...row(3,9.91,2.49,2.78,3.11,glass)],{band:4.54});
  roof(b,foyer,width,d+lead,eave,rise,tone,0xb9583b,4.82);
  for(const u of centres(4,13.43)) roofLight(b,foyer,u,d+lead,eave,rise,1.49);
  // The OSM way returns behind the long range between u=-.85 and +16.34.
  const l=-.85, r=16.34, back=-35.03, upper=8.89;
  for(const [x0,x1] of [[l,-a],[a,r]]) {
    const n=Math.floor((x0-x1)/3);
    wall(b,s,[x0,-d],[x1,-d],x0===a?eave:h,tone,[...row(n,x0-x1,6.15,1.56,1.83),
      ...row(n,x0-x1,2.19,1.56,1.84)],{distant:true});
  }
  for(const [a,c] of [[[r,-d],[r,back]],[[r,back],[l,back]],[[l,back],[l,-d]]]) {
    const width=Math.hypot(a[0]-c[0],a[1]-c[1]), n=Math.floor(width/3.35);
    wall(b,s,a,c,upper,0xe3dece,[...row(n,width,6.41,1.44,1.92),
      ...row(n,width,2.58,1.44,1.92)],{distant:true});
  }
  // Start the return within the main pitch. No second façade through the yard.
  roof(b,shift(s,l,0,(back-d)/2+.85,-pi/2),-back-d+1.7,r-l,upper,4.53,0xe3dece,0x9b4935,5.45);
}

function inn(b,s) {
  const tone=0xead7b7, h=5.16, a=11.71, left=-7.57, d=10.67;
  const style={wood:0x614534,cross:.71,arch:true,room:0x393128};
  const front=wall(b,s,[left,0],[a,0],h,tone,[{...door(-2.87,.42,1.76,2.75,oak),depth:.74},
    ...[-7.68,-5.33,-.28,2.39,5.01,7.64].map(u=>pane(u,2.13,1.58,2.08,style))],
    {band:4.32,bandTone:0xe6dfcd});
  const p=block(b,front);
  for(const x of [-9.21,9.21]) p(x,2.61,.05,.422,4.86,.164,0xf2e5ce);
  stairs(b,front,-2.87,2.06,.42,3,0);
  p(-2.87,3.71,.11,2.99,.53,.207,0x704734);
  p(-2.87,3.71,.22,2.8,.397,.035,0x99774e);
  for(const x of [-8.85,8.86]) rainPipe(b,front,x,h,zinc,.38);
  wall(b,s,[a,0],[a,-d],h,tone,row(3,9.41,2.23,1.47,1.84,style));
  wall(b,s,[a,-d],[left,-d],h,tone,row(5,17.65,2.61,1.66,1.85),{distant:true});
  wall(b,s,[left,-d],[left,-4.45],h,tone,row(2,5.44,2.22,1.29,1.77,style));
  roof(b,shift(s,(left+a)/2,0,0),a-left,d,h,3.92,tone,0x995033,3.61);
  stack(b,s,5.97,-5.81,h+4.57,0xc6a78b);
  const wing=wall(b,s,[-a,0],[left,0],3.72,tone,[pane(0,2.06,2.62,1.95,{bars:2,wood:oak})]);
  const side=wall(b,s,[-a,-4.45],[-a,0],3.72,tone,[door(0,.42,1.74,2.6)]);
  b.access.inn=stairs(b,side,0,2,.42,3);
  wall(b,s,[left,-4.45],[-a,-4.45],3.72,tone);
  roof(b,wing,a+left,4.45,3.72,1.73,tone,clay,1.67);
}

// Beyond the end stop, OSM 1259791696 closes the left side of the
// street. Its rear wings are screened by the row facing the crossing.
function lastHouse(b,s) {
  const h=5.8, a=9.24, d=10.4;
  const front=wall(b,s,[-a,0],[a,0],h,0xe3cfb3,[...row(6,17.4,4.29,1.2,1.65),
    ...[-7.25,-4.35,-1.45,4.35,7.25].map(x=>pane(x,1.58,1.13,1.57)),door(1.45,.15,1.4,2.4)]);
  for(const side of [-1,1])wall(b,s,[side*a,side>0?0:-d],[side*a,side>0?-d:0],h,0xdac6a9,
    [...row(3,9,4.29,1.17,1.65),...row(3,9,1.59,1.14,1.56)]);
  // The rear is visible when leaving the street in free driving.
  wall(b,s,[a,-d],[-a,-d],h,0xdac6a9,[...row(5,16.9,4.29,1.12,1.52),
    ...row(5,16.9,1.63,1.09,1.34)],{distant:true});
  roof(b,s,2*a,d,h,3.2,0xe3cfb3,0x986047,3.6);
  for(const x of [-8.92,8.92])rainPipe(b,front,x,h,zinc,.31);
  stack(b,s,-4.6,-5.1,h+3.86,0xbaaa9b);
}

const survey = [
  [1259791696,-131.85,-272.2,2.54,.18,lastHouse,.39],
  // way, front x/z and yaw, vertical adjustment to local grade, builder, plinth top and optional stone colour
  [1259791702,-14,-103.82,1.803,.11,cottage,.54],
  [1259791699,2.843,-140.371,-1.447,.05,shops,.68],
  [1259791700,33.064,-139.571,-.814,.47,works,.62],
  [1259791701,-18.251,-148.617,1.686,.13,twinHouse,.84,0x766e60],
  [1259791698,-53.126,-210.453,2.491,.71,bendHouse,.56],
  [318862362,27.185,-204.334,-2.201,.24,hall,.55],
  [1498761297,-15.05,-226.209,-.665,.12,publicWing,.49,0xc0b8a5],
  [1259791697,-104.162,-255.55,2.529,.24,inn,.75],
];

export function addApproachBuildings(scene,maps,ground,compact,shadows,contact) {
  const finish=(map,gain)=>{
    const m=surface(map||null,{roughness:.89},shadows);
    if(map)m.color.setRGB(...gain);
    m.userData.receive=shadows;
    return m;
  };
  const solid=finish(null);
  solid.userData.compact=compact||!shadows;
  solid.userData.patina=false;
  const b=new Batch(scene,{solid,trim:solid,
    plaster:finish(maps.white_plaster_02,[3.32,3.62,4.39]),
    tiles:finish(maps.clay_roof_tiles_02,[.917,.775,1.047]),
  },1024);
  b.compact=solid.userData.compact;
  b.ground=ground;
  b.contact=contact;
  b.access={twins:[],works:[]};
  for(const [,x,z,yaw,offset,build,base,stone=0x938a7f] of survey) {
    const site=frame(x,ground(x,z).height+offset,z,yaw);
    build(b,Object.assign(site,{base,stone}));
  }
  addSecondRow(b,ground);
  b.flush();
  return b.access;
}
