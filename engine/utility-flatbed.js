import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {Batch,frame,paintSurface,surface} from './mesh.js';

export const utilityFlatbed = {model:4,width:1.88,length:4.93};

const size=512;
const regions={
  solid:[5,5,16,16],rearGlass:[24,4,236,96],windshield:[264,4,244,106],
  sideGlass:[4,114,213,94],paint:[224,114,284,94],
  leftLamp:[4,214,178,61],rightLamp:[188,214,178,61],
  plate:[372,214,136,35],headlamp:[372,255,136,33],
  deck:[4,282,306,225],tail:[315,296,194,88],tarp:[316,392,191,115]
};
const ivory=0xe7e5df,rubber=0x242522,steel=0xa8a99f;
const kind='surface',decal='decal';
const pixelUv=([x,y,w,h])=>[
  (x+1)/size,1-(y+h-1)/size,(x+w-1)/size,1-(y+h-1)/size,
  (x+w-1)/size,1-(y+1)/size,(x+1)/size,1-(y+1)/size
];

function textures() {
  let seed=2104157;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const local=(ctx,key,draw)=>{
    const [x,y,w,h]=regions[key];
    ctx.save();ctx.translate(x,y);
    ctx.beginPath();ctx.rect(0,0,w,h);ctx.clip();
    draw(w,h);ctx.restore();
  };
  const display=paintSurface(size,size,ctx=>{
    ctx.fillStyle='#fff';ctx.fillRect(0,0,size,size);
    const glass=(key,indoor)=>{
      local(ctx,key,(w,h)=>{
        const glow=ctx.createLinearGradient(0,0,w*.35,h);
        glow.addColorStop(0,'#939f9d');glow.addColorStop(.28,'#6f7a77');
        glow.addColorStop(.59,'#3f4b48');glow.addColorStop(1,'#2c3637');
        ctx.fillStyle=glow;ctx.fillRect(0,0,w,h);
        if(indoor) {
          ctx.fillStyle='#263035';
          for(const [x,y,width] of [[.25,.48,.15],[.54,.50,.15],[.77,.43,.16]]) {
            ctx.beginPath();ctx.roundRect(w*x,h*y,w*width,h*.30,6);ctx.fill();
            ctx.fillStyle='#343d3e';ctx.fillRect(w*(x+.024),h*(y+.032),w*(width-.049),h*.042);
            ctx.fillStyle='#252e31';ctx.fillRect(w*(x+.035),h*(y+.22),w*(width-.07),h*.32);
          }
          ctx.fillStyle='#bdc4b8';ctx.fillRect(w*.59,h*.28,w*.13,h*.11);
        }
        ctx.fillStyle='rgba(198,213,211,.13)';
        ctx.beginPath();ctx.moveTo(w*.24,0);ctx.lineTo(w*.60,0);
        ctx.lineTo(w*.30,h);ctx.lineTo(0,h);ctx.closePath();ctx.fill();
        ctx.strokeStyle='#373e3b';ctx.lineWidth=7;ctx.strokeRect(0,0,w,h);
      });
    };
    glass('rearGlass',true);glass('windshield',true);glass('sideGlass',false);
    local(ctx,'paint',(w,h)=>{
      ctx.fillStyle='#efeee7';ctx.fillRect(0,0,w,h);
      const fade=ctx.createLinearGradient(0,h*.36,0,h);
      fade.addColorStop(0,'rgba(104,88,67,0)');fade.addColorStop(.94,'rgba(109,93,76,.19)');
      fade.addColorStop(1,'rgba(74,67,52,.35)');
      ctx.fillStyle=fade;ctx.fillRect(0,0,w,h);
      for(let i=0;i<2200;i++){
        const sx=random()*w,sy=h*random()**.43;
        ctx.fillStyle=sy>h*.64?'rgba(75,63,45,.11)':'rgba(119,117,99,.04)';
        ctx.fillRect(sx,sy,.5+random()*3.2,.6+random()*2);
      }
    });
    local(ctx,'tail',(w,h)=>{
      ctx.fillStyle='#d9d9cf';ctx.fillRect(0,0,w,h);
      for(const [y,tone,thickness] of [[.07,'#ebece1',3],[.21,'#c7c7bd',2],
        [.33,'#989a91',2],[.39,'#c9cac0',4],[.74,'#96968c',2],[.79,'#eeece3',3]]) {
        ctx.fillStyle=tone;ctx.fillRect(2,h*y,w-4,thickness);
      }
      for(let i=0;i<625;i++){
        const tone=random()<.22?'rgba(93,64,43,.16)':'rgba(91,89,75,.09)';
        ctx.fillStyle=tone;ctx.fillRect(random()*w,h*(.18+random()*.82),.4+random()*3.6,.6+random()*2);
      }
    });
    for(const name of ['leftLamp','rightLamp','headlamp']) {
      const head=name==='headlamp';
      local(ctx,name,(w,h)=>{
        ctx.fillStyle='#3e3430';ctx.fillRect(0,0,w,h);
        const tones=head?['#a78e69','#b8bbb5','#dedfd5','#c6cec9']:['#a63a30','#7e211e','#ccc2a8','#d8873d'];
        for(const [i,tone] of tones.entries()) {
          const left=(name==='rightLamp'?3-i:i)*w*.25+4;
          ctx.fillStyle=tone;ctx.fillRect(left,5,w*.248-4,h-10);
          ctx.fillStyle='rgba(222,198,168,.20)';ctx.fillRect(left,7,w*.24-5,3);
        }
        for(let x=6;x<w;x+=5){
          ctx.fillStyle='rgba(247,223,174,.15)';ctx.fillRect(x,7,1,h-14);
          ctx.fillStyle='rgba(39,20,16,.21)';ctx.fillRect(x+2,7,1,h-14);
        }
        ctx.strokeStyle='rgba(249,231,173,.22)';ctx.lineWidth=2;
        ctx.strokeRect(5,5,w-10,h-10);
      });
    }
    local(ctx,'plate',(w,h)=>{
      ctx.fillStyle='#656360';ctx.fillRect(0,0,w,h);
      ctx.fillStyle='#efeee7';ctx.fillRect(2,2,w-4,h-4);
      ctx.fillStyle='#365c89';ctx.fillRect(4,4,12,h-8);
      ctx.fillStyle='#e2d5a5';ctx.fillRect(8,9,4,3);
      ctx.fillStyle='#595652';ctx.font='700 18px sans-serif';ctx.textBaseline='middle';
      ctx.fillText('KR · 507-FT',23,h*.53);
      ctx.fillStyle='rgba(111,98,78,.15)';ctx.fillRect(4,h*.79,w-8,h*.14);
    });
    local(ctx,'deck',(w,h)=>{
      ctx.fillStyle='#7d7a70';ctx.fillRect(0,0,w,h);
      for(let i=0;i<750;i++){
        ctx.fillStyle=i%3?'rgba(128,115,98,.32)':'rgba(178,168,143,.25)';
        ctx.fillRect(random()*w,random()*h,.7+random()*2.2,2+random()*34);
      }
      for(let x=10;x<w;x+=19){
        ctx.fillStyle='#6e6e60';ctx.fillRect(x,0,2,h);
        ctx.fillStyle='#9b998a';ctx.fillRect(x+2,0,1.5,h);
      }
    });
    local(ctx,'tarp',(w,h)=>{
      ctx.fillStyle='#29384d';ctx.fillRect(0,0,w,h);
      for(let i=0;i<76;i++){
        const x=random()*w,y=random()*h;
        ctx.fillStyle=i%3?'rgba(72,101,135,.19)':'rgba(162,185,194,.22)';
        ctx.fillRect(x,y,.5+random()*31,.4+random()*2.5);
      }
    });
  });
  const orm=paintSurface(size,size,ctx=>{
    ctx.fillStyle='rgb(255,172,46)';ctx.fillRect(0,0,size,size);
    for(const [key,rough,metal] of [
      ['rearGlass',73,24],['windshield',106,16],['sideGlass',71,23],['paint',130,63],
      ['tail',147,66],['deck',219,81],['leftLamp',67,23],['rightLamp',67,23],
      ['headlamp',56,23],['plate',149,30],['tarp',198,5]
    ]){
      ctx.fillStyle=`rgb(255,${rough},${metal})`;ctx.fillRect(...regions[key]);
    }
  });
  orm.colorSpace=T.NoColorSpace;
  return {display,orm};
}

function buildCab(b) {
  const box=(x,y,z,w,h,d,c)=>b.box([x,y,z],[w,h,d],c,0,kind);
  const patch=(key,points,c=0xffffff)=>b.quad(decal,...points,c,pixelUv(regions[key]));
  const archRadius=.353,rimY=.299,axle=-1.52;
  const path=[
    [-2.38,.52],[-2.13,.45],[-1.88,.45],
    ...Array.from({length:11},(_,i)=>{
      const theta=Math.PI*(1-i/10);
      return [axle+Math.cos(theta)*archRadius,rimY+Math.sin(theta)*archRadius];
    }).filter(([,y])=>y>.445),
    [-1.17,.45],[-.43,.46],[-.38,1.24],[-1.80,1.21],[-2.13,1.14],[-2.39,1.06]
  ];
  for(const sign of [-1,1]) {
    const right=sign>0;
    const edge=(z,y)=>sign*(.879-.050*Math.max(0,-z-2.02)-.021*Math.max(0,y-.82));
    const artist=path.map(([z,y])=>new T.Vector2(z,y));
    for(const tri of T.ShapeUtils.triangulateShape(artist,[])) {
      const p=tri.map(i=>{const [z,y]=path[i];return [edge(z,y),y,z];});
      b.face(kind,right?p.slice().reverse():p,tintAt(p[0][1]),[0,0,1,0,0,1]);
    }
    const p=(z,y,x=.878)=>[sign*x,y,z];
    // Tapered pressed door shuts and sill rail beneath the side glass.
    const corners=[p(-1.105,.62),p(-.52,.62),p(-.49,1.233),p(-1.127,1.242)];
    patch('paint',right?corners.slice().reverse():corners,0xf4f3ed);
    const seam=0x9b9d93;
    for(const [a,c] of [[p(-1.126,.645,.89),p(-1.135,1.25,.898)],
      [p(-.51,.63,.89),p(-.47,1.36,.891)],[p(-1.126,.628,.89),p(-.51,.629,.89)]]) {
      b.tube(a,c,.009,.009,seam,4,kind,false);
    }
    box(sign*.901,1.162,-.65,.029,.045,.195,0x444742);
    box(sign*.904,.589,-.813,.031,.072,.77,0x747872);
    box(sign*.870,.502,-.821,.098,.075,.742,0xb7b9af);
    const side=[p(-1.987,1.235,.848),p(-.419,1.235,.863),p(-.427,1.846,.813),p(-1.445,1.846,.807)];
    b.quad(kind,...(right?side.slice().reverse():side),ivory);
    const window=[p(-1.853,1.286,.854),p(-.596,1.287,.866),p(-.583,1.767,.824),p(-1.422,1.782,.818)];
    patch('sideGlass',right?window.slice().reverse():window);
    const bracket=p(-1.768,1.344,.857),mirror=p(-1.728,1.432,1.061);
    b.tube(bracket,mirror,.024,.024,0x2d302f,8,kind);
    box(sign*1.058,1.447,-1.691,.133,.168,.218,0x313533);
    box(sign*1.055,1.449,-1.574,.098,.129,.019,0x8c9b9c);
  }

  function across(z,y,w) {return [[-w,y,z],[w,y,z]];}
  const cover=(a,c,color)=>{
    const [l,r]=across(...a),[p,q]=across(...c);
    b.quad(kind,l,r,q,p,color);
  };
  cover([-2.389,1.058,.840],[-2.116,1.14,.864],0xd2d4cf);
  cover([-2.116,1.14,.864],[-1.982,1.236,.852],ivory);
  cover([-1.982,1.236,.852],[-1.445,1.846,.809],ivory);
  patch('windshield',[[-.744,1.275,-1.963],[.744,1.275,-1.963],
    [.739,1.809,-1.493],[-.739,1.809,-1.493]]);
  cover([-1.445,1.846,.809],[-1.370,1.923,.800],0xddddd5);
  cover([-1.37,1.923,.800],[-.511,1.924,.799],0xe9e9e0);
  cover([-.511,1.924,.799],[-.409,1.869,.815],0xdadad2);
  for(const side of [-1,1]){
    b.tube([side*.810,1.856,-1.425],[side*.824,1.872,-.460],.027,.023,0xd1d2c8,6,kind);
    b.tube([side*.824,1.872,-.460],[side*.855,1.361,-.410],.028,.024,0xd7d8d0,6,kind);
  }

  const rear=[[-.883,.73,-.395],[.883,.73,-.395],[.817,1.868,-.401],[-.817,1.868,-.401]];
  patch('paint',rear,0xf9f8f2);
  const rearWindow=[[-.62,1.394],[.62,1.394],[.695,1.446],[.681,1.721],[.622,1.773],
    [-.622,1.773],[-.681,1.721],[-.695,1.446]];
  b.face(kind,rearWindow.map(([x,y])=>[x*1.028,1.583+(y-1.583)*1.12,-.388]),0x363f3c,
    rearWindow.flatMap(()=>[0,0]));
  const [rx,ry,rw,rh]=regions.rearGlass;
  b.face(decal,rearWindow.map(([x,y])=>[x,y,-.379]),0xffffff,
    rearWindow.flatMap(([x,y])=>[(rx+4+(x+.70)/1.40*(rw-8))/size,
      1-(ry+4+(1.775-y)/.383*(rh-8))/size]));
  for(const y of [1.01,1.16,1.265])box(0,y,-.378,1.60,.028,.021,0xd1d2c9);
  box(0,1.822,-.385,1.67,.042,.044,0xe9e9e1);
  box(0,.961,-2.323,1.657,.195,.133,0xd6d7ce);
  box(0,.623,-2.361,1.653,.173,.173,0x414742);
  for(const x of [-.792,.792]){
    b.tube([x,.565,-2.336],[x,.679,-2.336],.071,.063,0x414742,9,kind);
  }
  box(0,.741,-2.328,1.54,.095,.134,0x5c6058);
  for(const y of [.949,.982,1.015])box(0,y,-2.399,.965,.017,.024,0x333734);
  const front=frame(0,0,-2.402,Math.PI);
  for(const x of [-.65,.65])b.panel(decal,front,x,1.004,.003,.344,.133,0xffffff,pixelUv(regions.headlamp));
  b.panel(decal,front,0,.615,.077,.405,.105,0xffffff,pixelUv(regions.plate));
  for(const side of [-1,1]) {
    b.tube([side*.77,1.279,-1.984],[side*.21,1.308,-1.928],.013,.013,0x333735,6,kind,false);
  }
  box(0,.658,-1.91,1.36,.213,.91,0x53504a);
  box(0,.698,-.796,1.57,.246,.71,0xc0c0b9);
}

function tintAt(y) {return y<.58?0xb7b9b0:y<.81?0xd4d7cf:ivory;}

function buildBed(b) {
  const box=(x,y,z,w,h,d,c)=>b.box([x,y,z],[w,h,d],c,0,kind);
  const plate=frame(0,0,0);
  const panel=(name,x,y,z,w,h,c=0xffffff)=>
    b.panel(decal,plate,x,y,z,w,h,c,pixelUv(regions[name]));

  box(0,.657,1.002,1.856,.164,2.77,0x89897d);
  box(0,.717,1.012,1.85,.081,2.756,0xbabdaf);
  const floor=frame(0,.760,1.012,0);
  b.quad(decal,floor(-.870,0,-1.34),floor(-.870,0,1.33),floor(.870,0,1.33),floor(.870,0,-1.34),
    0xffffff,pixelUv(regions.deck));
  for(const x of [-.91,.91]){
    box(x,.934,.995,.057,.342,2.77,0xd5d6cb);
    box(x,1.111,.995,.079,.031,2.79,0xdbdcd1);
    box(x,.814,.995,.070,.057,2.79,0xd8d9cf);
    box(x,.909,.995,.069,.023,2.67,0xb1b1a3);
    const side=frame(x,0,1.002,Math.sign(x)*Math.PI/2);
    b.panel(decal,side,0,.971,.037,2.70,.226,0xffffff,pixelUv(regions.paint));
    for(const j of [.12,.76,1.32,1.89]){
      box(x*1.044,.825,j,.023,.064,.083,0x62675e);
      box(x*1.043,1.061,j,.022,.021,.062,0x73766d);
    }
  }
  box(0,.922,2.379,1.86,.358,.065,0xd0d0c4);
  panel('tail',0,.929,2.414,1.852,.327);
  box(0,1.106,2.383,1.881,.033,.076,0xdbdcd0);
  box(0,.769,2.388,1.879,.047,.093,0xd6d6c9);
  for(const x of [-.88,.88]){
    box(x,.931,2.414,.058,.344,.034,0xb8b9b1);
    box(x,.958,2.434,.034,.190,.015,0x73786e);
    box(x,.686,2.395,.119,.079,.049,0x76786d);
  }
  for(const x of [-.69,-.38,-.068,.252,.578])box(x,1.026,2.422,.064,.017,.012,0x696b62);
  for(const x of [-.62,.02,.66]){
    box(x,.732,2.419,.121,.043,.045,0x62635b);
    box(x,.708,2.423,.055,.028,.043,0xa0a093);
  }
  box(0,.497,2.306,1.758,.190,.102,0x999b90);
  box(0,.512,2.363,1.50,.150,.021,0xc5c7bb);
  box(0,.505,2.379,.505,.124,.019,0x52574e);
  panel('plate',0,.505,2.390,.452,.105);
  panel('leftLamp',-.684,.515,2.386,.316,.132);
  panel('rightLamp',.684,.515,2.386,.316,.132);
  for(const x of [-.352,.351]){
    box(x,.503,2.380,.026,.097,.022,0x494a43);
    box(x,.440,2.370,.037,.017,.037,0x74756a);
  }
  box(0,.529,1.201,1.39,.159,2.28,0x54564e);
  for(const z of [.05,1.15,1.96])box(0,.588,z,1.610,.103,.119,0x68665b);
  for(const x of [-.50,.50])box(x,.464,1.13,.105,.139,2.17,0x4b4b42);
  box(.52,.441,.093,.373,.225,.565,0x6d6c61);
  b.tube([-.74,.335,1.177],[-.74,.349,2.098],.044,.044,0x6c6555,7,kind);
  b.tube([-.74,.349,2.082],[-.786,.336,2.224],.046,.048,0x46463e,7,kind);
  for(const x of [-.759,.759])box(x,.258,1.555,.246,.343,.053,0x282b27);

  // The folded blue load sits low in the bed and leaves the tailgate clear.
  const loads=[
    [[-.70,.765,.178],[-.62,.977,.250],[-.22,.889,-.106],[.105,.770,.18]],
    [[-.70,.765,.178],[.105,.770,.18],[.001,.804,1.09],[-.70,.772,.987]],
    [[-.70,.765,.178],[-.70,.772,.987],[-.648,.892,.717],[-.62,.977,.250]],
    [[-.62,.977,.250],[-.648,.892,.717],[-.334,.943,.919],[-.290,.988,.337]],
    [[-.290,.988,.337],[-.334,.943,.919],[.001,.804,1.09],[.109,.835,.485]],
    [[-.22,.889,-.106],[-.62,.977,.250],[-.290,.988,.337],[.109,.835,.485]],
    [[-.334,.943,.919],[-.648,.892,.717],[-.70,.772,.987],[.001,.804,1.09]]
  ];
  for(const [i,face] of loads.entries())b.quad(decal,...face,i%3?0xbec5ce:0xe9e8e4,pixelUv(regions.tarp));
}

function buildWheels(b) {
  for(const z of [-1.52,1.177]) for(const dir of [-1,1]){
    const center=.751,y=.300;
    const axis=(dx,y,z)=>[dir*(center+dx),y,z];
    const profile=[[-.105,.237],[-.089,.284],[-.052,.300],[.040,.300],[.079,.283],[.099,.238]];
    for(let i=1;i<profile.length;i++) {
      const [a,r]=profile[i-1],[c,q]=profile[i];
      b.tube(axis(a,y,z),axis(c,y,z),r,q,i===3?0x262724:rubber,20,kind,false);
    }
    b.tube(axis(.091,y,z),axis(.104,y,z),.232,.220,0x30322d,20,kind);
    b.tube(axis(.102,y,z),axis(.124,y,z),.171,.170,steel,18,kind);
    b.tube(axis(.122,y,z),axis(.131,y,z),.119,.116,0x747975,16,kind);
    b.tube(axis(.131,y,z),axis(.147,y,z),.064,.061,0xa5aaa0,13,kind);
    for(let i=0;i<8;i++){
      const a=i/8*Math.PI*2, yy=y+.130*Math.cos(a), zz=z+.130*Math.sin(a);
      b.tube(axis(.126,yy,zz),axis(.128,yy,zz),.023,.022,0x40433e,7,kind);
    }
    for(let i=0;i<5;i++){
      const a=i/5*Math.PI*2,yy=y+.079*Math.cos(a),zz=z+.079*Math.sin(a);
      b.tube(axis(.135,yy,zz),axis(.147,yy,zz),.013,.012,0xc2c3b9,5,kind);
    }
  }
}

export function createUtilityFlatbed() {
  const root=new T.Group();
  const {display,orm}=textures();
  const material=surface(display,{roughness:.95,metalness:.8,roughnessMap:orm,metalnessMap:orm});
  // The fleet preserves the authored finish for detail atlases. Every
  // coloured surface and decal is merged into one instanced source mesh.
  material.name='Parked detail atlas';
  const batch=new Batch(root,{[kind]:material,[decal]:material},Infinity);
  buildCab(batch);
  buildBed(batch);
  buildWheels(batch);
  batch.flush();
  const untextured=root.children.find(mesh=>mesh.name.startsWith(kind+' '));
  const uv=untextured.geometry.attributes.uv;
  for(let i=0;i<uv.count;i++)uv.setXY(i,14/size,1-14/size);
  const source=root.children.map(mesh=>mesh.geometry);
  const geometry=mergeGeometries(source,false);
  root.clear();
  source.forEach(buffer=>buffer.dispose());
  root.add(new T.Mesh(geometry,material));
  return root;
}
