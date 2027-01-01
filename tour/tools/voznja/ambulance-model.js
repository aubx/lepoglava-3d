import * as T from 'three';
import {Batch,paintSurface,rgb,surface} from './mesh.js';
import {createLightbar,vehicleDents} from './response-parts.js';
import {assemble,fan,grow,lathe,outline,patch,pod,region,shell} from './bodyshell.js';

// A high-roof emergency van. The nose points along -Z and the origin lies on
// the ground under the middle of the body, as it does for the patrol car.
export const ambulance={width:2.02,length:6,height:2.81,front:-1.99,rear:1.68,tyre:.356};

const yellow=0xf3d517,green=0x12924a,lime=0xdcec25,navy=0x123c96,red=0xd3202c;
const charcoal=0x1d2125,bumper=0x2c3136,black=0x0b0d10;
const hex=c=>'#'+c.toString(16).padStart(6,'0');
const size=[512,256];
const regions={
  text:[4,4,452,76],star:[4,88,112,112],call:[124,88,150,66],plate:[284,88,208,46],
  chevron:[124,162,184,90],head:[316,142,124,86],tail:[448,142,40,110],grille:[40,206,76,46]
};
const white=[8/size[0],8/size[1]];
const uvOf=(key,flip)=>region(size,key,flip);

function livery(){
  return paintSurface(...size,ctx=>{
    const local=(key,draw)=>{
      const [x,y,w,h]=regions[key];
      ctx.save();ctx.translate(x,y);
      ctx.beginPath();ctx.rect(0,0,w,h);ctx.clip();
      draw(w,h);ctx.restore();
    };
    ctx.fillStyle=hex(yellow);ctx.fillRect(0,0,...size);
    // Untextured panels sample this corner and keep their vertex colour.
    ctx.fillStyle='#fff';ctx.fillRect(0,size[1]-40,32,40);
    ctx.textAlign='center';ctx.textBaseline='middle';
    local('text',(w,h)=>{
      ctx.fillStyle=hex(navy);ctx.font='900 66px sans-serif';
      ctx.fillText('HITNA POMOĆ',w/2,h*.54,w-8);
    });
    local('star',(w,h)=>{
      ctx.translate(w/2,h/2);
      for(const [width,tone] of [[38,'#fff'],[30,'#1553c4']])for(let i=0;i<3;i++){
        ctx.save();ctx.rotate(i*Math.PI/3);
        ctx.fillStyle=tone;ctx.fillRect(-width/2,-h/2+(38-width)/2+2,width,h-(38-width)-4);
        ctx.restore();
      }
      ctx.strokeStyle='#fff';ctx.lineCap='round';
      ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(0,-36);ctx.lineTo(0,38);ctx.stroke();
      ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(-3,-30);
      for(let i=0;i<=24;i++)ctx.lineTo(Math.sin(i/24*Math.PI*3.4)*(11-i*.3),-28+i*2.5);
      ctx.stroke();
    });
    local('call',(w,h)=>{
      ctx.fillStyle=hex(red);ctx.beginPath();ctx.roundRect(3,3,w-6,h-6,16);ctx.fill();
      ctx.fillStyle='#fff';ctx.font='900 52px sans-serif';
      ctx.fillText('194',w/2,h*.55);
    });
    local('plate',(w,h)=>{
      ctx.fillStyle='#16181b';ctx.fillRect(0,0,w,h);
      ctx.fillStyle='#f5f5f0';ctx.beginPath();ctx.roundRect(2,2,w-4,h-4,4);ctx.fill();
      ctx.fillStyle='#1f4fa8';ctx.beginPath();ctx.roundRect(2,2,22,h-4,[4,0,0,4]);ctx.fill();
      ctx.fillStyle='#f4d735';
      for(let i=0;i<8;i++)ctx.fillRect(12+6*Math.cos(i*Math.PI/4),11+6*Math.sin(i*Math.PI/4),1.6,1.6);
      ctx.fillStyle='#fff';ctx.font='700 11px sans-serif';ctx.fillText('HR',13,h-11);
      ctx.fillStyle='#15171a';ctx.font='800 33px sans-serif';
      ctx.fillText('KR',52,h*.56);ctx.fillText('194-HP',142,h*.56,112);
      for(let i=0;i<4;i++)for(let j=0;j<4;j++){
        ctx.fillStyle=(i+j)%2?'#f5f5f0':'#d4222c';ctx.fillRect(74+i*3.5,13+j*4.5,3.5,4.5);
      }
    });
    local('chevron',(w,h)=>{
      ctx.fillStyle=hex(lime);ctx.fillRect(0,0,w,h);
      ctx.fillStyle=hex(red);
      for(let x=-h;x<w+h;x+=62){
        ctx.beginPath();ctx.moveTo(x,h);ctx.lineTo(x+31,h);ctx.lineTo(x+31+h,0);ctx.lineTo(x+h,0);ctx.fill();
      }
    });
    local('head',(w,h)=>{
      ctx.fillStyle='#22262b';ctx.fillRect(0,0,w,h);
      const shine=ctx.createLinearGradient(0,0,0,h);
      shine.addColorStop(0,'#aab4bb');shine.addColorStop(1,'#59636b');
      ctx.fillStyle=shine;ctx.beginPath();ctx.roundRect(5,5,w-10,h-10,12);ctx.fill();
      for(const [x,r] of [[.34,24],[.72,19]]){
        const lens=ctx.createRadialGradient(w*x,h*.47,2,w*x,h*.47,r);
        lens.addColorStop(0,'#ffffff');lens.addColorStop(.55,'#eef6fb');lens.addColorStop(1,'#77848d');
        ctx.fillStyle=lens;ctx.beginPath();ctx.arc(w*x,h*.47,r,0,7);ctx.fill();
      }
      ctx.fillStyle='#f6fbff';ctx.beginPath();ctx.roundRect(12,h-17,w-24,6,3);ctx.fill();
    });
    local('tail',(w,h)=>{
      ctx.fillStyle='#3a0d10';ctx.fillRect(0,0,w,h);
      for(const [y,span,tone] of [[.04,.30,'#e01a22'],[.37,.20,'#f08a1c'],[.60,.11,'#eef0ee'],[.74,.22,'#c8141d']]){
        ctx.fillStyle=tone;ctx.beginPath();ctx.roundRect(4,h*y,w-8,h*span,5);ctx.fill();
      }
      ctx.fillStyle='rgba(255,255,255,.18)';
      for(let y=6;y<h;y+=5)ctx.fillRect(4,y,w-8,1);
    });
    local('grille',(w,h)=>{
      ctx.fillStyle='#14171a';ctx.fillRect(0,0,w,h);
      ctx.fillStyle='#3b4249';
      for(let y=6;y<h-4;y+=10)ctx.fillRect(0,y,w,4);
      ctx.fillStyle='#9aa3aa';ctx.fillRect(0,0,w,3);
    });
  });
}

function buildWheel(material){
  const group=new T.Group(),batch=new Batch(group,{solid:material},Infinity);
  const tyre=0x14161a,wall=0x1b1e22,steel=0xaab1b6;
  lathe(batch,'solid',[0,0,0],1,[
    [-.11,0,black],[-.122,.245,wall],[-.122,.30,wall],[-.112,.338,tyre],[-.082,.356,tyre],
    [.082,.356,tyre],[.112,.338,wall],[.122,.30,wall],[.116,.236,steel],[.104,.226,0x7c858b],
    [.074,.208,steel],[.064,.19,steel],[.082,.092,steel],[.10,.074,0x868e94],[.104,0,0]
  ],22);
  // Oval vents break up the pressed steel disc.
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4,c=Math.cos(a),s=Math.sin(a);
    const at=(r,t)=>{
      const p=[.0795-(r-.105)*.19,r*c-t*s,r*s+t*c];
      p.n=[1,0,0];
      return p;
    };
    fan(batch,'solid',[at(.118,-.019),at(.118,.019),at(.14,.03),at(.168,.027),at(.168,-.027),at(.14,-.03)],black);
  }
  for(let i=0;i<6;i++){
    const a=i*Math.PI/3;
    batch.tube([.10,.052*Math.cos(a),.052*Math.sin(a)],[.108,.052*Math.cos(a),.052*Math.sin(a)],.011,.01,0x596168,5);
  }
  batch.flush();
  return group.children[0].geometry;
}

export function createAmbulanceModel(){
  const root=new T.Group();
  root.name='Hitna pomoć';
  const atlas=livery();
  const paint=surface(atlas,{roughness:.36,metalness:.1});
  const lens=surface(atlas,{roughness:.22,emissive:0xffffff,emissiveMap:atlas,emissiveIntensity:0},false);
  const {lamps,flash:beacons}=createLightbar(root,{name:'Sjaj svjetala hitne',y:2.76,z:-.78,spread:.43,scale:1.45});
  const shellGroup=new T.Group();
  const batch=new Batch(shellGroup,{
    solid:paint,decal:paint,glass:surface(null,{roughness:.13,metalness:.3}),
    lens,left:lamps[0],right:lamps[1]
  },Infinity);

  const sill=.30,wide=1.01;
  const body=shell({
    sill,sideRow:3,sideRows:7,power:3,
    line:outline([
      [-2.87,.30],[-2.97,.36,.03],[-2.995,.66,.03],[-2.965,.715,.02],[-2.95,.76,.02],[-2.89,1.14,.09],
      [-2.24,1.40,.06],[-2.17,1.465],[-1.97,1.652],[-1.77,1.838],[-1.57,2.025],[-1.50,2.09,.07],[-1.20,2.615,.30],[2.90,2.63,.11],
      [2.985,.77,.02],[3.01,.725,.02],[3.01,.43,.04],[2.945,.30]
    ]),
    arches:[{z:ambulance.front,y:ambulance.tyre,r:.435,steps:12},{z:ambulance.rear,y:ambulance.tyre,r:.435,steps:12}],
    // The plan bows at the nose and windscreen and only slightly at the rear doors.
    bow:z=>z<-1.3?.25*((-1.3-z)/1.69)**1.6:z>2.6?-.05*((z-2.6)/.41)**2:0,
    section(st){
      const w=wide-.11*Math.max(0,(-2.3-st.z)/.69)**2-.025*Math.max(0,(st.z-2.7)/.3)**2;
      const r=Math.min(.115,(st.top-st.floor)*.45),hi=st.top-r;
      const x=y=>w-.04*Math.max(0,(.64-y)/.34)**2-.11*Math.max(0,y-1.3)/1.22+(y<st.floor+.001?st.arch*.014:0);
      const low=st.floor+.055;
      const points=[st.floor,low,Math.max(.67,low),.88,1.3,1.95,hi].map(y=>{
        const at=Math.max(st.floor,Math.min(hi,y));
        return [x(at),at];
      });
      const edge=x(hi)-r;
      for(let k=1;k<=4;k++){
        const a=k*Math.PI/8;
        points.push([edge+r*Math.cos(a),hi+r*Math.sin(a)]);
      }
      for(const f of [.8,.6,.4,.2,0])points.push([edge*f,st.top+.03*(1-f*f)*Math.min(1,(st.top-st.floor)/.6)]);
      return points;
    }
  });
  const tone=(a,b,t)=>rgb(a).map((v,i)=>v+(rgb(b)[i]-v)*Math.max(0,Math.min(1,t)));
  body.skin(batch,'solid',(y,z,j,st,next)=>{
    if(j===0)return charcoal;
    const low=Math.max(st.top,next.top)<(z<0?.74:.75);
    if(low||j<2&&(z<-2.38||z>2.74))return bumper;
    // The windscreen is part of the shell, so it follows the bowed pillars exactly.
    if(j>9&&st.z>-2.175&&st.z<-1.575)return {finish:'glass',color:tone(0x15212d,0x4f687b,(y-1.5)/.5)};
    return yellow;
  });
  body.wells(batch,'solid',.34,black,charcoal);
  batch.box([0,.42,0],[1.46,.24,5.4],black);

  const {flank,over,nose,tail}=body;
  const sideGlass=(a,b)=>b>.5?0x3c5263:0x121c26;
  for(const [x,to] of [[-.48,.04],[.22,.74]]){
    batch.tube(over(-2.165,x,.022),over(-2.09,to,.022),.009,.007,black,4,'solid',false);
  }

  for(const s of [-1,1]){
    const on=(z,y,off)=>flank(s,z,y,off);
    const trace=(z0,y0,z1,y1,width=.012,n=1,color=0x8d7c12)=>body.seam(batch,'solid',s,[z0,y0],[z1,y1],color,width,n);
    // Cab door glass follows the screen pillar; a dark surround reads as its frame.
    const cab=[[-1.96,1.42],[-1.06,1.44],[-1.06,2.02],[-1.32,2.02]];
    body.pane(batch,'solid',s,grow(cab,.035),.004,black);
    body.pane(batch,'glass',s,cab,.008,0,[3,2],sideGlass);
    // Saloon window: in the sliding door on the kerb side, fixed on the other.
    const pane=s>0?[-.74,.22]:[-.5,.36];
    patch(batch,'solid',(a,b)=>on(a,b,.004),[pane[0]-.04,pane[1]+.04],[1.5,2.1],black);
    patch(batch,'glass',(a,b)=>on(a,b,.008),pane,[1.54,2.06],0,undefined,sideGlass);

    // Door shut lines, a sliding-door rail and handles.
    trace(-2.27,.72,-2.14,1.30);trace(-2.14,1.30,-1.37,2.11);trace(-1.37,2.11,-.97,2.11);
    trace(-.97,.42,-.97,2.11,.012,3);
    if(s>0){
      trace(-.90,.42,-.90,2.44,.012,3);trace(.40,.42,.40,2.44,.012,3);trace(-.90,2.44,.40,2.44);
      trace(.44,1.47,1.72,1.47,.03,1,charcoal);
      pod(batch,'solid',on(-.80,1.25,.012),[.035,.045,.17],charcoal,3,8,3);
    }
    pod(batch,'solid',on(-1.12,1.25,.012),[.035,.045,.17],charcoal,3,8,3);
    trace(2.90,.78,2.90,2.5,.012,3);

    // Two-row Battenburg band, ending ahead of the rear corner.
    // The bonnet line cuts the upper row short over the front wing.
    for(let row=0;row<2;row++)for(let i=row;i<11;i++){
      const z0=-2.63+i*.499;
      patch(batch,'solid',(a,b)=>on(a,b,.005),[z0,z0+.499,i<2||i>9?4:1],[.825+row*.24,1.065+row*.24],(i+row)%2?lime:green);
    }
    const label=(key,z,y,w,h)=>patch(batch,'decal',(a,b)=>on(z-s*a,y+b,.005),[-w/2,w/2,4],[-h/2,h/2],0xffffff,uvOf(regions[key]));
    label('text',1.58,1.79,2.2,.36);
    label('star',.84,2.25,.44,.44);
    label('call',2.36,2.25,.5,.22);

    // Mirror on a twin arm, with a lower wide-angle glass.
    const base=on(-2.06,1.33,0),head=[s*1.19,1.60,-2.19];
    for(const dy of [-.1,.11])batch.tube([base[0],base[1]+dy*.4,base[2]],[head[0]-s*.02,head[1]+dy,head[2]],.014,.014,black,5,'solid',false);
    pod(batch,'solid',head,[.14,.37,.2],black,3,8,4);
    for(const [y,h] of [[.045,.2],[-.115,.07]]){
      const g=(a,b)=>{const p=[head[0]+a,head[1]+y+b,head[2]+.093];p.n=[0,0,1];return p;};
      patch(batch,'glass',g,[-.052,.052],[-h/2,h/2],0x7c8f9c);
    }

    // Lamps, grille flashers and the upper warning lights.
    const kind=s<0?'left':'right';
    patch(batch,'lens',(a,b)=>nose(b,s*a,.006),[.53,.87,6],[.83,1.10,4],0xffffff,uvOf(regions.head,true));
    patch(batch,'solid',(a,b)=>nose(b,s*a,.012),[.63,.79,2],[.445,.51],0xc9d2d8);
    patch(batch,kind,(a,b)=>nose(b,s*a,.016),[.17,.37,3],[.915,.98],0x2f7dff);
    patch(batch,kind,(a,b)=>over(b,s*a,.014),[.22,.78,2],[-1.395,-1.315],0x2f7dff);
    patch(batch,'solid',(a,b)=>over(b,s*a,.01),[.19,.81,2],[-1.41,-1.30],black);
    patch(batch,'lens',(a,b)=>tail(b,s*a,.008),[.80,.935,3],[1.0,1.52,2],0xffffff,uvOf(regions.tail));
    patch(batch,kind,(a,b)=>tail(b,s*a,.014),[.50,.86,2],[2.435,2.50],0x2f7dff);
    for(const z of [-.55,2.45]){
      patch(batch,'solid',(a,b)=>on(a,b,.008),[z-.15,z+.15],[2.385,2.475],black);
      patch(batch,kind,(a,b)=>on(a,b,.014),[z-.13,z+.13],[2.40,2.46],0x2f7dff);
    }

    // Rear doors: glass, hinges and red-on-yellow chevrons rising to the centre.
    patch(batch,'solid',(a,b)=>tail(b,s*a,.004),[.085,.80,2],[1.55,2.13],black);
    patch(batch,'glass',(a,b)=>tail(b,s*a,.008),[.125,.76,2],[1.59,2.09],0,undefined,sideGlass);
    patch(batch,'decal',(a,b)=>tail(b,s*a,.005),[.012,.915,2],[.80,1.42],0xffffff,uvOf(regions.chevron,s<0));
    for(const y of [.95,1.5,2.3])pod(batch,'solid',tail(y,s*.955,.01),[.035,.11,.03],charcoal,3,6,3);
    patch(batch,'solid',(a,b)=>tail(b,s*a,.004),[.9,.912],[.80,2.52,3],0x8d7c12);

    // Roof lightbar halves and the rear beacons.
    pod(batch,kind,[s*.43,2.742,-.78],[.72,.135,.30],0x0b55d8,5,12,4,e=>e[1]>.3?0x56b4ff:0x0b55d8);
    pod(batch,kind,[s*.74,2.70,2.62],[.34,.11,.2],0x0b55d8,4,10,4,e=>e[1]>.3?0x56b4ff:0x0b55d8);
  }
  // Mirror-image lettering on the bonnet reads correctly in a driver's mirror.
  patch(batch,'decal',(a,b)=>over(b,a,.005),[-.62,.62,4],[-2.80,-2.47,2],0xffffff,uvOf(regions.text));
  patch(batch,'decal',(a,b)=>nose(b,-a,.008),[-.49,.49,12],[.79,1.085,4],0xffffff,uvOf(regions.grille));
  patch(batch,'solid',(a,b)=>nose(b,a,.008),[-.5,.5,10],[.40,.535,2],black);
  patch(batch,'decal',(a,b)=>nose(b,-a,.016),[-.26,.26,4],[.565,.675],0xffffff,uvOf(regions.plate));
  patch(batch,'decal',(a,b)=>tail(b,a,.012),[-.26,.26],[.52,.635],0xffffff,uvOf(regions.plate));
  patch(batch,'decal',(a,b)=>tail(b,a,.005),[-.68,.68,2],[2.17,2.39],0xffffff,uvOf(regions.text));
  patch(batch,'solid',(a,b)=>tail(b,a,.004),[-.006,.006],[.78,2.52,3],0x8d7c12);
  patch(batch,'solid',(a,b)=>tail(b,a,.008),[-.2,.2],[2.455,2.495],0xb3121b);
  pod(batch,'solid',tail(1.28,.07,.012),[.03,.2,.035],charcoal,3,6,3);
  patch(batch,'solid',(a,b)=>tail(b,a,.006),[-.8,.8],[.675,.722],0x8f979c);

  // Lightbar foot and clear centre, rear bar, roof ventilator and aerial.
  batch.box([0,2.668,-.78],[1.6,.03,.27],black);
  pod(batch,'solid',[0,2.74,-.78],[.2,.125,.29],0xdfe5e8,4,8,4);
  batch.box([0,2.652,2.62],[1.66,.03,.17],black);
  pod(batch,'solid',[0,2.695,2.62],[1.12,.085,.15],0x2a2f34,4,8,3);
  pod(batch,'solid',[0,2.70,.95],[.86,.2,1.05],0xe9ebe6,6,12,4);
  batch.tube([.55,2.65,2.05],[.55,2.67,2.05],.045,.04,black,8);
  batch.tube([.55,2.67,2.05],[.55,3.02,2.18],.006,.004,black,4,'solid',false);
  batch.flush();

  assemble(root,shellGroup,white);
  const damage=vehicleDents(root,[...lamps,lens],{front:ambulance.front,rear:ambulance.rear},{x:ambulance.width,z:ambulance.length});

  // Wheels share one geometry. A mirrored scale puts its outer face on the left.
  const tyre=buildWheel(paint);
  const wheelUv=tyre.attributes.uv;
  for(let i=0;i<wheelUv.count;i++)wheelUv.setXY(i,...white);
  const wheels=[];
  for(const z of [ambulance.front,ambulance.rear])for(const s of [-1,1]){
    const wheel=new T.Mesh(tyre,paint);
    wheel.name='Kotač';
    wheel.position.set(s*.862,ambulance.tyre,z);
    wheel.scale.x=s;
    wheel.rotation.order='YXZ';
    wheels.push(wheel);
    root.add(wheel);
  }
  root.userData.moves=true;
  // Response vehicles move independently of the cached sun-shadow map.
  root.traverse(mesh=>{
    if(!mesh.isMesh)return;
    mesh.userData.moves=true;
    mesh.castShadow=false;
  });

  // Distance is metres rolled forwards; steer is the front-wheel yaw in radians.
  function roll(distance,steer=0){
    for(const [i,wheel] of wheels.entries()){
      wheel.rotation.x=-distance/ambulance.tyre;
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
