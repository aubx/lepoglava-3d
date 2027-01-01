import * as T from 'three';
import {Batch,paintSurface,rgb,surface} from './mesh.js';
import {createLightbar,vehicleDents} from './response-parts.js';
import {assemble,fan,grow,lathe,outline,patch,pod,region,shell} from './bodyshell.js';

// A compact estate patrol car. The nose points along -Z and the origin lies on
// the ground under the middle of the body.
const front=-1.38,rear=1.31,tyre=.318;
const paint=0xf4f6f7,blue=0x0a4fa8,trim=0x161e28,silver=0xb9c7d1,black=0x090f17;
const hex=c=>'#'+c.toString(16).padStart(6,'0');
const size=[512,128];
const regions={
  band:[36,4,236,56],bonnet:[36,66,236,56],plate:[280,4,208,46],
  head:[280,58,104,62],tail:[392,58,74,62],shield:[474,58,34,44]
};
const white=[8/size[0],8/size[1]];
const uvOf=(key,flip)=>region(size,regions[key],flip);

function livery(){
  return paintSurface(...size,ctx=>{
    const local=(key,draw)=>{
      const [x,y,w,h]=regions[key];
      ctx.save();ctx.translate(x,y);
      ctx.beginPath();ctx.rect(0,0,w,h);ctx.clip();
      draw(w,h);ctx.restore();
    };
    // Untextured panels sample the white ground and keep their vertex colour.
    ctx.fillStyle='#fff';ctx.fillRect(0,0,...size);
    ctx.textAlign='center';ctx.textBaseline='middle';
    for(const [key,ground,ink] of [['band',hex(blue),'#fff'],['bonnet',hex(paint),hex(blue)]])local(key,(w,h)=>{
      ctx.fillStyle=ground;ctx.fillRect(0,0,w,h);
      ctx.fillStyle=ink;ctx.font='900 54px sans-serif';
      ctx.fillText('POLICIJA',w/2,h*.55,w-10);
    });
    local('plate',(w,h)=>{
      ctx.fillStyle='#16181b';ctx.fillRect(0,0,w,h);
      ctx.fillStyle='#f5f5f0';ctx.beginPath();ctx.roundRect(2,2,w-4,h-4,4);ctx.fill();
      ctx.fillStyle='#1f4fa8';ctx.beginPath();ctx.roundRect(2,2,22,h-4,[4,0,0,4]);ctx.fill();
      ctx.fillStyle='#fff';ctx.font='700 11px sans-serif';ctx.fillText('HR',13,h-11);
      ctx.fillStyle='#14388a';ctx.font='800 33px sans-serif';
      ctx.fillText('192',64,h*.56);ctx.fillText('604',154,h*.56);
      for(let i=0;i<4;i++)for(let j=0;j<4;j++){
        ctx.fillStyle=(i+j)%2?'#f5f5f0':'#d4222c';ctx.fillRect(102+i*3.5,13+j*4.5,3.5,4.5);
      }
    });
    local('head',(w,h)=>{
      ctx.fillStyle='#1c2126';ctx.fillRect(0,0,w,h);
      const shine=ctx.createLinearGradient(0,0,0,h);
      shine.addColorStop(0,'#b4bec5');shine.addColorStop(1,'#5d6870');
      ctx.fillStyle=shine;ctx.beginPath();ctx.roundRect(4,4,w-8,h-8,10);ctx.fill();
      for(const x of [.27,.60]){
        const lens=ctx.createRadialGradient(w*x,h*.44,2,w*x,h*.44,15);
        lens.addColorStop(0,'#fff');lens.addColorStop(.55,'#eef6fb');lens.addColorStop(1,'#6f7c85');
        ctx.fillStyle=lens;ctx.beginPath();ctx.arc(w*x,h*.44,15,0,7);ctx.fill();
      }
      ctx.fillStyle='#f6fbff';ctx.beginPath();ctx.roundRect(10,h-15,w-20,5,2);ctx.fill();
      ctx.fillStyle='#f29a2a';ctx.beginPath();ctx.roundRect(w-22,10,12,h-30,3);ctx.fill();
    });
    local('tail',(w,h)=>{
      ctx.fillStyle='#3a0d10';ctx.fillRect(0,0,w,h);
      ctx.fillStyle='#d5161f';ctx.beginPath();ctx.roundRect(3,3,w-6,h-6,7);ctx.fill();
      ctx.fillStyle='#f23a3a';ctx.beginPath();ctx.roundRect(8,9,w-16,9,4);ctx.fill();
      ctx.fillStyle='#eef0ee';ctx.beginPath();ctx.roundRect(8,h-24,w*.36,13,3);ctx.fill();
      ctx.fillStyle='#f08a1c';ctx.beginPath();ctx.roundRect(w*.52,h-24,w*.36,13,3);ctx.fill();
    });
    local('shield',(w,h)=>{
      ctx.fillStyle=hex(blue);ctx.fillRect(0,0,w,h);
      ctx.beginPath();ctx.moveTo(3,3);ctx.lineTo(w-3,3);ctx.lineTo(w-3,h*.58);
      ctx.quadraticCurveTo(w-3,h-6,w/2,h-2);ctx.quadraticCurveTo(3,h-6,3,h*.58);ctx.closePath();
      ctx.fillStyle='#fff';ctx.fill();ctx.clip();
      ctx.fillStyle='#d4222c';
      for(let i=0;i<5;i++)for(let j=0;j<7;j++)if((i+j)%2===0)ctx.fillRect(3+i*5.6,3+j*5.6,5.6,5.6);
    });
  });
}

function buildWheel(material){
  const group=new T.Group(),batch=new Batch(group,{solid:material},Infinity);
  const hub=[0,0,0];
  lathe(batch,'solid',hub,1,[
    [-.09,0,black],[-.1025,.215,0x1b1e22],[-.1025,.27,0x1b1e22],[-.094,.304,0x14161a],[-.068,tyre,0x14161a],
    [.068,tyre,0x14161a],[.094,.304,0x1b1e22],[.1025,.27,0x1b1e22],[.099,.214,silver],[.088,.204,0x6d777e],
    [.05,.196,0x23272c],[.045,0,0]
  ],20);
  lathe(batch,'solid',hub,1,[[.05,.052,silver],[.094,.046,silver],[.098,0,0]],10);
  // Five-spoke alloy face.
  for(let i=0;i<5;i++){
    const a=i*Math.PI*.4,c=Math.cos(a),q=Math.sin(a);
    const at=(o,r,t)=>{
      const p=[o,r*c-t*q,r*q+t*c];
      p.n=[1,0,0];
      return p;
    };
    fan(batch,'solid',[at(.093,.04,-.03),at(.093,.04,.03),at(.086,.203,.047),at(.086,.203,-.047)],silver);
  }
  batch.flush();
  const geometry=group.children[0].geometry;
  const uv=geometry.attributes.uv;
  for(let i=0;i<uv.count;i++)uv.setXY(i,...white);
  return geometry;
}

export function createPatrolCar() {
  const root=new T.Group();
  root.name='Policija';
  const atlas=livery();
  const lens=surface(atlas,{roughness:.22,emissive:0xffffff,emissiveMap:atlas,emissiveIntensity:0},false);
  const coat=surface(atlas,{roughness:.34,metalness:.12});
  const {lamps,flash:beacons}=createLightbar(root,{name:'Sjaj policijskih svjetala',y:1.585,z:.2,spread:.31});
  const group=new T.Group();
  const batch=new Batch(group,{
    solid:coat,decal:coat,glass:surface(null,{roughness:.13,metalness:.3}),
    lens,left:lamps[0],right:lamps[1]
  },Infinity);

  const sill=.19,wide=.895,belt=z=>.905+.017*(z+1);
  const body=shell({
    sill,sideRow:3,sideRows:8,power:2.2,span:.45,
    line:outline([
      [-2.17,.19],[-2.25,.24,.03],[-2.268,.50,.04],[-2.25,.60,.02],[-2.225,.745,.05],[-1.85,.885,.3],
      [-1.02,.985,.05],[-.96,1.019],[-.74,1.143],[-.52,1.266],[-.30,1.39],[-.22,1.435,.08],[.35,1.478,.5],
      [1.62,1.435,.1],[1.70,1.363],[1.86,1.219],[2.02,1.075],[2.07,1.03,.04],[2.205,.66,.04],
      [2.25,.62,.02],[2.255,.36,.04],[2.18,.21]
    ]),
    arches:[{z:front,y:tyre,r:.357,steps:12},{z:rear,y:tyre,r:.357,steps:12}],
    // Both ends sweep back in plan; the screens keep a gentler share of it.
    bow:z=>z<-.3?.30*((-.3-z)/1.968)**1.6:z>1.2?-.17*((z-1.2)/1.055)**1.8:0,
    section(st){
      const w=wide-.12*Math.max(0,(-1.45-st.z)/.82)**2-.085*Math.max(0,(st.z-1.5)/.755)**2;
      const r=Math.min(.085,(st.top-st.floor)*.45),hi=st.top-r,line=belt(st.z);
      const x=y=>w-.05*Math.max(0,(.5-y)/.31)**2-(y>.72?.022*Math.min(1,(y-.72)/(line-.72)):0)
        -(y>line?.04+.2*(y-line)/.45:0)+(y<st.floor+.001?st.arch*.012:0);
      const low=st.floor+.05;
      // Rows stay in order where an arch lifts the floor past the lower creases.
      let last=st.floor;
      const points=[st.floor,low,Math.max(.42,low),.60,line,line+.03,(line+.03+Math.max(line+.03,hi))/2,hi].map(y=>{
        last=Math.max(last,Math.min(hi,y));
        return [x(last),last];
      });
      const edge=x(hi)-r;
      for(let k=1;k<=4;k++){
        const a=k*Math.PI/8;
        points.push([edge+r*Math.cos(a),hi+r*Math.sin(a)]);
      }
      for(const f of [.8,.6,.4,.2,0])points.push([edge*f,st.top+.022*(1-f*f)*Math.min(1,(st.top-st.floor)/.5)]);
      return points;
    }
  });
  const tone=(a,b,t)=>rgb(a).map((v,i)=>v+(rgb(b)[i]-v)*Math.max(0,Math.min(1,t)));
  body.skin(batch,'solid',(y,z,j,st)=>{
    if(j===0)return trim;
    // Both screens are part of the shell, so they follow its bowed corners.
    if(j>10&&st.z>-.965&&st.z<-.305)return {finish:'glass',color:tone(0x15212d,0x4f687b,(y-1.05)/.33)};
    if(j>10&&st.z>1.695&&st.z<2.015)return {finish:'glass',color:tone(0x121c26,0x3c5263,(y-1.08)/.28)};
    return paint;
  });
  body.wells(batch,'solid',.3,black,trim);
  batch.box([0,.30,0],[1.3,.2,4.05],black);

  const {flank,over,nose,tail}=body;
  for(const [x,to] of [[-.5,-.02],[.16,.64]]){
    batch.tube(over(-.985,x,.02),over(-.93,to,.02),.008,.006,black,4,'solid',false);
  }
  for(const s of [-1,1]){
    const on=(z,y,off)=>flank(s,z,y,off);
    const seam=(z0,y0,z1,y1,color=0x9aa6ae,width=.011,n=2)=>body.seam(batch,'solid',s,[z0,y0],[z1,y1],color,width,n);
    const base=z=>belt(z)+.055;
    // Three panes a side inside one dark surround, which also forms the pillars.
    const panes=[
      [[-.75,base(-.75)],[.03,base(.03)],[.03,1.345],[-.17,1.318]],
      [[.10,base(.1)],[.90,base(.9)],[.90,1.34],[.10,1.347]],
      [[.97,base(.97)],[1.83,base(1.83)+.02],[1.61,1.30],[.97,1.335]]
    ];
    for(const pane of panes){
      body.pane(batch,'solid',s,grow(pane,.036),.005,black,[4,2]);
      body.pane(batch,'glass',s,pane,.01,0,[4,2],(a,b)=>b>.5?0x587184:0x1a2835);
    }
    seam(-.84,.24,-.84,.93);seam(.065,.24,.065,.95);seam(.94,.72,.94,.96);seam(-.84,.24,.72,.24,0x9aa6ae,.011,3);
    for(const z of [-.08,.80])pod(batch,'solid',on(z,.845,.012),[.03,.03,.15],silver,3,8,3);

    // Blue band: a slim stripe over both arches that deepens across the doors.
    patch(batch,'solid',(a,b)=>on(a,b,.005),[-2.0,1.98,16],[.74,.81],blue);
    body.pane(batch,'solid',s,[[-.99,.56],[.84,.56],[.925,.741],[-.905,.741]],.005,blue,[4,1]);
    patch(batch,'solid',(a,b)=>on(a,b,.005),[-.96,.87,3],[.525,.543],silver);
    patch(batch,'decal',(a,b)=>on(-.32-s*a,.676+b,.008),[-.5,.5,2],[-.1,.1],0xffffff,uvOf('band'));
    patch(batch,'decal',(a,b)=>on(.52-s*a,.676+b,.008),[-.07,.07],[-.092,.092],0xffffff,uvOf('shield'));

    // Mirror, lamps and the lightbar half on this side.
    const hinge=on(-.74,.97,0);
    pod(batch,'solid',[s*.985,1.0,-.76],[.21,.115,.085],paint,3,10,4,e=>e[1]<-.2?black:paint);
    batch.box([hinge[0]+s*.02,.975,-.75],[.07,.035,.06],black);
    const kind=s<0?'left':'right';
    patch(batch,'lens',(a,b)=>nose(b,s*a,.006),[.43,.80,10],[.605,.75,3],0xffffff,uvOf('head',s<0));
    patch(batch,'solid',(a,b)=>nose(b,s*a,.012),[.60,.78,3],[.30,.36],0xcfd8de);
    patch(batch,kind,(a,b)=>nose(b,s*a,.016),[.12,.3,2],[.625,.67],0x2f7dff);
    patch(batch,'lens',(a,b)=>tail(b,s*a,.006),[.40,.82,10],[.80,.975,2],0xffffff,uvOf('tail',s<0));
    patch(batch,'solid',(a,b)=>tail(b,s*a,.008),[.46,.68,3],[.41,.445],0xb3121b);
    pod(batch,kind,[s*.31,1.565,.2],[.56,.1,.27],0x0b55d8,5,12,4,e=>e[1]>.3?0x56b4ff:0x0b55d8);
    batch.tube([s*.5,1.452,-.12],[s*.5,1.432,1.5],.016,.016,trim,5,'solid',false);
  }
  // Nose: grille between the lamps, plate and lower intake.
  patch(batch,'solid',(a,b)=>nose(b,a,.008),[-.41,.41,10],[.585,.735,3],black);
  for(const y of [.612,.646,.68,.714])patch(batch,'solid',(a,b)=>nose(b,a,.012),[-.39,.39,10],[y-.008,y+.008],0x4a545c);
  patch(batch,'solid',(a,b)=>nose(b,a,.008),[-.52,.52,8],[.27,.385,2],black);
  patch(batch,'decal',(a,b)=>nose(b,-a,.014),[-.26,.26,4],[.42,.53],0xffffff,uvOf('plate'));
  patch(batch,'decal',(a,b)=>over(b,-a,.005),[-.52,.52,6],[-1.76,-1.50,2],0xffffff,uvOf('bonnet'));
  // Tail: lettering under the screen, plate and a dark bumper insert.
  patch(batch,'decal',(a,b)=>tail(b,a,.006),[-.36,.36,4],[.83,.965,2],0xffffff,uvOf('bonnet'));
  patch(batch,'decal',(a,b)=>tail(b,a,.012),[-.26,.26,4],[.675,.785],0xffffff,uvOf('plate'));
  patch(batch,'solid',(a,b)=>tail(b,a,.008),[-.56,.56,6],[.25,.37],black);
  patch(batch,'solid',(a,b)=>over(b,a,.012),[-.3,.3,2],[1.60,1.63],0xb3121b);

  // Lightbar foot and clear centre, then the roof aerial.
  batch.box([0,1.505,.2],[1.18,.025,.2],trim);
  pod(batch,'solid',[0,1.565,.2],[.16,.094,.26],0xdfe5e8,4,8,4);
  batch.tube([0,1.46,1.4],[0,1.475,1.4],.03,.026,black,8);
  batch.tube([0,1.475,1.4],[0,1.70,1.52],.005,.003,black,4,'solid',false);
  batch.flush();
  assemble(root,group,white);
  const damage=vehicleDents(root,[...lamps,lens],{front,rear},{x:1.80,z:4.53});

  // The left wheels mirror the outward alloy face of the shared geometry.
  const geometry=buildWheel(coat);
  const wheels=[];
  for(const z of [front,rear])for(const s of [-1,1]){
    const wheel=new T.Mesh(geometry,coat);
    wheel.name='Kotač';
    wheel.position.set(s*.782,tyre,z);
    wheel.scale.x=s;
    wheel.rotation.order='YXZ';
    wheel.receiveShadow=true;
    wheels.push(wheel);
    root.add(wheel);
  }
  root.userData.moves=true;
  // Patrols move independently of the cached sun-shadow map.
  root.traverse(mesh=>{
    if(!mesh.isMesh)return;
    mesh.userData.moves=true;
    mesh.castShadow=false;
  });
  // Distance is metres rolled forwards; steer is the front-wheel yaw in radians.
  function roll(distance,steer=0){
    for(const [i,wheel] of wheels.entries()){
      wheel.rotation.x=-distance/tyre;
      if(i<2)wheel.rotation.y=steer;
    }
  }
  function flash(time,steady=false,night=0){
    lens.emissiveIntensity=time===null?0:.25+1.5*night;
    return beacons(time,steady,night);
  }
  flash(null);
  return {root,flash,damage,roll,wheels};
}
