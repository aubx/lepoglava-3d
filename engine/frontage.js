// Local coordinates for street elevations. u runs to the right as seen
// from the street, v is height, w points out of the building.
import {RepeatWrapping} from 'three';
import {frame,paintSurface,surface,tint} from './mesh.js';
import {elevation,mix,randomSequence} from './site.js';

export function block(b,f) {
  return (u,v,w,width,height,depth,colour,kind='solid',omitBase=true)=>
    b.box(f(u,v,w),[width,height,depth],colour,f.yaw,kind,omitBase);
}

// Reuse the neutral tile and render shaders from the town centre. The
// underlying clay atlas otherwise colours even a grey slate roof red.
export function finishes(b){
  return {
    wall:b.materials.tuskanWall?'tuskanWall':'solid',
    roof:b.materials.tuskanSlate?'tuskanSlate':'tiles',
  };
}

export function sash(b,f,u,y,v,w,h,{
  lining=0xf5ebd4,wood=0x493427,glass=0x4d565b,lip=.11,key=false,
  mullions=1,transom=.12,sill=true,blind=0,shade=0xdedbd0,curtain=false
}={}){
  const box=block(b,f);
  const x0=u-w/2,x1=u+w/2,y0=y-h/2,y1=y+h/2;
  // The pane reaches the lining. A dark sheet behind it would flicker from afar.
  b.roomPanel('glass',f,u,y,v+.03,w-.075,h-.07,glass,.0395);
  if(curtain){
    for(const sign of [-1,1]){
      const x=u+sign*w*.4;
      for(let k=-1;k<=1;k++)b.panel('solid',f,x+w*k*.042,y,v+.041,w*.042,h-.12,
        tint(0x9c9081,k===0?.58:.78));
    }
  }
  for(const x of [x0,x1]){
    const side=x<u?-1:1;
    box(x+side*lip*.5,y,v+.07,lip,h+2*lip,.14,lining,'solid',false);
    b.panel('trim',f,x-side*.031,y,v+.057,.063,h,wood);
  }
  for(const sign of [-1,1]){
    box(u,y+sign*(h+lip)/2,v+.068,w,lip,.135,lining,'solid',false);
    b.panel('trim',f,u,y+sign*(h/2-.034),v+.056,w,.068,wood);
  }
  for(let i=1;i<=mullions;i++)b.panel('trim',f,x0+w*i/(mullions+1),y,v+.062,.046,h-.08,wood);
  if(transom!==null)b.panel('trim',f,u,y+h*transom,v+.068,w-.09,.055,wood);
  if(sill)box(u,y0-.018,v+.128,w+.05,.052,.17,wood,'trim',false);
  if(blind>0){
    const height=blind*(h-.1);
    b.panel('solid',f,u,y1-.05-height/2,v+.081,w-.1,height,shade);
    for(let i=.09;i<height;i+=.12)b.panel('trim',f,u,y1-i,v+.088,w-.1,.012,0x96948a);
  }
  if(key)b.quad('solid',f(u-.078,y1+.045,v+.161),f(u+.078,y1+.045,v+.161),
    f(u+.119,y1+lip+.148,v+.161),f(u-.119,y1+lip+.148,v+.161),lining);
}

export function halfRoundTiles(b){
  if(typeof document==='undefined')return 'tiles';
  const id='ridge clay';
  if(!b.materials[id]){
    const random=randomSequence(129);
    const map=paintSurface(512,512,ctx=>{
      ctx.fillStyle='#66584e';ctx.fillRect(0,0,512,512);
      for(let j=16;j>=-1;j--)for(let i=-1;i<16;i++){
        const x=i*32+(j%2)*16,y=j*32;
        const light=72+random()*21;
        ctx.fillStyle='hsl(35 12% '+(light-32)+'%)';
        ctx.beginPath();ctx.roundRect(x,y,32,40,[0,0,15,15]);ctx.fill();
        ctx.fillStyle='hsl(33 7% '+light+'%)';
        ctx.beginPath();ctx.roundRect(x+.85,y,30.3,36,[0,0,14,14]);ctx.fill();
        ctx.fillStyle='rgba(61,35,23,.35)';ctx.fillRect(x+.7,y+6,30,3);
        ctx.fillStyle='rgba(255,255,255,.32)';ctx.fillRect(x+3,y+10,1.8,19);
      }
      for(let i=0;i<20000;i++){
        ctx.fillStyle=i%2?'#ffffff30':'#271d1829';
        ctx.fillRect(random()*512,random()*512,2,1.5);
      }
    });
    map.wrapS=map.wrapT=RepeatWrapping;
    map.repeat.set(1/2.95,1/2.62);
    b.materials[id]=surface(map,{roughness:.89,bumpMap:map,bumpScale:.018});
  }
  return id;
}

// Two pitched planes with real gable returns and a projecting soffit.
// The front plane of the house is w=0 and the eave follows the long wall.
export function pitched(b,f,width,depth,eave,rise,render,tiles,{
  verge=.38,overhang=.42,gutter=0x493a32,hip=0,fascia=.13,clay=false,wall=finishes(b).wall,roofMaterial,ridge=tiles,soffit,back=tiles
}={}){
  const half=width/2,a=half+verge,d=depth/2+overhang;
  const top=eave+rise;
  const roof=roofMaterial??(clay?halfRoundTiles(b):finishes(b).roof);
  const p=(u,v,w)=>f(u,v,w-depth/2);
  const edge=(u,w)=>p(u,eave,w),peak=sign=>p(sign*(a-hip),top,0);
  const slope=Math.hypot(d,rise);
  // Each part ends 2 to 3 cm from the next instead of in its plane: the eaves
  // inside the gutter, the gutter behind the verge board, the ridge before it.
  const inside=hip?a:a-.03,past=hip?0:.02;
  for(const sign of [-1,1]){
    const left=edge(-a*sign,d*sign),right=edge(a*sign,d*sign);
    b.quad(roof,left,right,peak(sign),peak(-sign),sign<0?back:tiles,[0,0,a*2,0,a*2-hip,slope,hip,slope]);
    b.tube(edge(-inside*sign,d*sign),edge(inside*sign,d*sign),.076,.076,gutter,7,'trim');
    if(hip){
      b.face(roof,[right,edge(a*sign,-d*sign),peak(sign)],tiles,[0,0,2*d,0,d,Math.hypot(hip,rise)]);
    }else{
      const u=half*sign;
      // The gable stops short of the roof, above the soffit that hides its
      // top. In the plane of the tiles it would draw a dotted line on them.
      const end=depth/2,under=Math.min(.03,fascia/2),apex=p(u,top-under,0);
      const h=Math.max(0,rise*overhang/d-under);
      b.quad(wall,edge(u,end*sign),edge(u,-end*sign),
        p(u,eave+h,-end*sign),p(u,eave+h,end*sign),render,[0,0,depth,0,depth,h,0,h]);
      b.face(wall,[p(u,eave+h,end*sign),p(u,eave+h,-end*sign),apex],render,
        [0,h,depth,h,end,rise-under]);
    }
    for(const side of [-1,1]){
      const s=edge(sign*a,side*d),t=peak(sign);
      if(hip)b.tube(s,t,.07,.07,tiles,6,'trim',false);
      else {
        const lower=([x,y,z])=>[x,y-fascia,z];
        b.quad('trim',s,t,lower(t),lower(s),gutter);
        b.quad('solid',lower(s),lower(t),lower(p(half*sign,top,0)),lower(edge(half*sign,side*d)),soffit??0xb7a58d);
      }
    }
  }
  b.tube(p(hip-a-past,top,0),p(a-hip+past,top,0),.084,.084,ridge,7,'trim');
  const eaves=block(b,f);
  // The soffit ends just inside the verge boards, clear of their plane.
  for(const s of [-1,1]){
    eaves(0,eave-.067,s*(depth/2+overhang/2)-depth/2,
      2*(inside-.03),.099,overhang+.016,soffit??tint(render,.67),'solid',false);
  }
}

export function rainPipe(b,f,u,eave,colour=0x4b3b34,overhang=.42){
  const a=f(u,eave-.02,overhang),c=f(u,eave-.46,.11),d=f(u,-.19,.11);
  b.tube(a,c,.065,.065,colour,7,'trim',false);
  b.tube(c,d,.064,.064,colour,7,'trim',false);
  for(const y of [.24,eave*.58,eave-.56])b.tube(f(u,y,.11),f(u,y+.045,.11),.077,.077,0x736359,7,'trim',false);
}

export function ironwork(b,f,from,to,y,z,h,metal=0x383937,pitch=.145){
  const length=to-from,count=Math.ceil(length/pitch),box=block(b,f);
  for(const v of [y+.065,y+h])box((from+to)/2,v,z,length+.055,.046,.054,metal,'trim',false);
  for(let j=0;j<=count;j++){
    const u=mix(from,to,j/count);
    const thick=j===0||j===count;
    box(u,y+h/2,z,thick?.05:.022,h,thick?.052:.024,metal,'trim');
  }
}

// Two runs of a fence share the post where they meet. The first run draws it.
// The next one adds only what stands above it, or a wider post turned alike.
function sharedPost(b,f,yaw,size,low,top,colour){
  const [x,y,z]=f(0,0,0),posts=b.fencePosts??=new Map();
  const id=[Math.round(x*64),Math.round(z*64),low>0].join(' '),old=posts.get(id);
  if(old){
    yaw=old.yaw;
    if(old.size>=size)low=Math.max(low,old.top);
  }
  if(top<=low)return;
  block(b,frame(x,y,z,yaw))(0,(low+top)/2,0,size,top-low,size,colour);
  posts.set(id,{yaw,size:Math.max(size,old?.size??0),top:Math.max(top,old?.top??top)});
}

// Follow a sloping boundary with independent posts. The beams are split
// at the same stations so they meet the soil even through a grade change.
export function fence(b,start,end,{height=1.12,span=2.28,post=.09,base=.19,colour=0x41403c,
  stone=0xaaa79d,rails=2,pickets=0,wire=false,cap=0,slat=.037,net=colour}={}){
  const [x,z]=start,[a,c]=end,steps=Math.ceil(Math.hypot(a-x,c-z)/span);
  const yaw=Math.atan2(z-c,a-x);
  const p=t=>{
    const u=mix(x,a,t),v=mix(z,c,t);
    return frame(u,elevation(u,v),v,yaw);
  };
  let last;
  for(let i=0;i<=steps;i++){
    const f=p(i/steps);
    sharedPost(b,f,yaw,post,-.21,height+.03,post>.19?stone:colour);
    if(cap)sharedPost(b,f,yaw,post+cap,height+.016,height+.104,stone);
    if(last){
      if(base){
        const r=Math.max(.086,post*.42);
        for(const s of [-r,r])b.quad('solid',last(0,-.31,s),f(0,-.31,s),f(0,base,s),last(0,base,s),stone);
        b.quad('solid',last(0,base,r),f(0,base,r),f(0,base,-r),last(0,base,-r),stone);
      }
      if(wire&&b.materials.wire)b.quad('wire',last(0,base,0),f(0,base,0),f(0,height-.09,0),last(0,height-.09,0),net);
      for(let k=0;k<rails;k++){
        const y=mix(base+.09,height-.097,rails===1?1:k/(rails-1));
        if(slat>.06)b.quad('trim',last(0,y-slat/2,0),f(0,y-slat/2,0),f(0,y+slat/2,0),last(0,y+slat/2,0),colour);
        else b.tube(last(0,y,0),f(0,y,0),slat/2,slat/2,colour,4,'trim',false);
      }
      for(let j=1;j<=pickets;j++){
        const t=(i-1+j/(pickets+1))/steps,g=p(t);
        b.quad('trim',g(-.014,base+.075,0),g(.014,base+.075,0),g(.014,height-.065,0),g(-.014,height-.065,0),colour);
      }
    }
    last=f;
  }
}

// Turned concrete balusters, with a square post and cap at each join.
export function balustrade(b,start,end,{stone=0xa7a596,rail=stone,cap=0xcac6b8,spindle=0xddd8ca}={}){
  const [x,z]=start,[a,c]=end;
  const d=Math.hypot(a-x,c-z),angle=Math.atan2(z-c,a-x);
  const n=Math.ceil(d/2.63);
  for(let j=0;j<=n;j++){
    const u=x+(a-x)*j/n,w=z+(c-z)*j/n;
    const at=frame(u,elevation(u,w),w,angle),q=block(b,at);
    q(0,.381,0,.225,1.26,.225,stone);
    q(0,1.006,0,.33,.083,.32,cap);
    if(j===n)continue;
    const y=elevation(u+(a-x)/n,w+(c-z)/n)-elevation(u,w);
    const next=(h,v)=>at(d/n,h+y,v);
    for(const v of [-.11,.11])b.quad('solid',at(0,-.31,v),next(-.31,v),next(.215,v),at(0,.215,v),0x8e8879);
    b.quad('solid',at(0,.215,.11),next(.215,.11),next(.215,-.11),at(0,.215,-.11),rail);
    b.tube(at(0,.87,0),next(.87,0),.104,.104,rail,4,'trim',false);
    for(let i=1;i<8;i++){
      const s=d/n*i/8,h=y*i/8;
      // Surface of revolution suggested with paired flared sections.
      b.tube(at(s,.215+h,0),at(s,.551+h,0),.094,.035,spindle,4,'trim',false);
      b.tube(at(s,.55+h,0),at(s,.85+h,0),.035,.069,spindle,4,'trim',false);
    }
  }
}

// Square and half pavers laid in offset courses. Only a small shared
// repeating surface is needed, regardless of the size of the courtyard.
export function setts(b){
  const id='pavers court';
  if(!b.materials[id]){
    if(typeof document==='undefined')return 'pavers';
    const random=randomSequence(629);
    const map=paintSurface(512,512,ctx=>{
      ctx.fillStyle='#8c8275';ctx.fillRect(0,0,512,512);
      for(let i=0;i<16;i++){
        for(let x=-32*(i%2);x<512;){
          const width=random()<.42?32:64;
          const light=63+random()*17;
          ctx.fillStyle='hsl('+(7+random()*24)+' '+(9+random()*25)+'% '+light+'%)';
          ctx.fillRect(x+.8,i*32+.8,width-1.6,30.4);
          ctx.fillStyle='rgba(255,244,226,.25)';ctx.fillRect(x+1,i*32+1,width-2,1.3);
          x+=width;
        }
      }
      for(let i=0;i<27000;i++){
        ctx.fillStyle=i%2?'#ffffff19':'#30251519';
        ctx.fillRect(random()*512,random()*512,1.6,1.6);
      }
    });
    map.wrapS=map.wrapT=RepeatWrapping;
    map.repeat.setScalar(1/2.5);
    b.materials[id]=surface(map,{roughness:.92},false);
  }
  return id;
}

// A small repeated tile of fired blocks. Mortar stays light even when the
// blocks vary in colour. UV coordinates for walls are given in metres.
export function blockwork(b){
  if(typeof document==='undefined')return 'solid';
  const id='terracotta block';
  if(!b.materials[id]){
    const rnd=randomSequence(1251);
    const map=paintSurface(384,288,ctx=>{
      ctx.fillStyle='#cec2ad';ctx.fillRect(0,0,384,288);
      for(let j=0;j<6;j++)for(let i=-1;i<6;i++){
        const x=i*64+(j%2)*32,y=j*48;
        ctx.fillStyle='hsl('+(15+rnd()*8)+' '+(34+rnd()*18)+'% '+(41+17*rnd())+'%)';
        ctx.fillRect(x+1.6,y+1.5,61+rnd(),45+rnd());
        for(let l=0;l<45;l++){
          ctx.fillStyle=l%2?'#36252720':'#f9d4b52f';
          ctx.fillRect(x+2+rnd()*59,y+2+rnd()*42,2+rnd()*3,1.4);
        }
      }
    });
    map.wrapS=map.wrapT=RepeatWrapping;
    map.repeat.set(1/1.94,1/1.38);
    b.materials[id]=surface(map,{bumpMap:map,bumpScale:.012,roughness:.97});
  }
  return id;
}

// A street-facing gable referenced by the centre of its front wall. Set
// the floor from that wall and follow the bank down with the foundation.
export function gableHouse(b,x,z,yaw,w,depth,eave,rise,wall,tile,{
  skirt=.26,base=0xa49788,verge=.62,overhang=.55,level=.08,
  clay=false,gutter=0x43332a,sides=true,front=true,material=finishes(b).wall,wallJoint,roofMaterial,ridge,soffit
}={}){
  const at=frame(x,elevation(x,z)+level,z,yaw),box=block(b,at);
  let below=1.6;
  for(const s of [-1,1])for(const v of [-depth,0]){
    const [u,h,t]=at(s*w/2,0,v);
    below=Math.max(below,h-elevation(u,t)+.57);
  }
  // The wall stands on its plinth. Carried down behind it, 2 cm back, the
  // two would flicker from afar. A low horizontal seam gives the contact
  // mesh a continuous wall edge.
  const seam=wallJoint===undefined?[]:[wallJoint];
  const courses=(levels,grow,colour,kind)=>{
    for(let i=1;i<levels.length;i++)
      box(0,(levels[i]+levels[i-1])/2,-depth/2,w+grow,levels[i]-levels[i-1],depth+grow,colour,kind);
  };
  courses([-below,...seam.filter(v=>v<skirt),skirt],.038,base);
  courses([skirt,...seam.filter(v=>v>skirt),eave],0,wall,material);
  const a=frame(...at(w/2,0,-depth/2),yaw+Math.PI/2);
  const c=frame(...at(-w/2,0,-depth/2),yaw-Math.PI/2);
  pitched(b,a,depth,w,eave,rise,wall,tile,{verge,overhang,gutter,clay,wall:material,roofMaterial,ridge,soffit});
  for(const [edge,sign] of [[a,1],[c,-1]]){
    rainPipe(b,edge,sign*(.28-depth/2),eave,gutter,overhang);
    if(sides){
      for(const row of eave>5.1?[1.49,eave-1.42]:[1.47])for(const u of [-.26,.24]){
        const du=u*depth*sign;
        // The frame is a ring that reaches just behind the pane. A whole sheet
        // there would flicker through the glass from afar.
        for(const s of [-1,1]){
          b.panel('trim',edge,du+s*.55,row,.026,.09,1.31,0xeee7d7);
          b.panel('trim',edge,du,row+s*.6075,.026,1.01,.095,0xeee7d7);
        }
        b.roomPanel('glass',edge,du,row,.043,1.04,1.15,0x566268);
        b.panel('solid',edge,du,row,.075,.052,1.16,0xe8e4dc);
        block(b,edge)(du,row-.63,.087,1.24,.081,.167,0xcac1b2,'trim');
      }
    }
  }
  if(front){
    const y=eave>5.2?[1.56,eave-1.31]:[1.51];
    for(const level of y)for(const u of [-.237,.237])
      sash(b,at,u*w,level,.014,1.41,1.47,{wood:0xe9e6d9,transom:null,curtain:true});
    sash(b,at,0,eave+rise*.33,0,.81,.99,{wood:gutter,lip:.084,transom:null});
  }
  return at;
}

// Clipped bushes, conifers and flowering borders share a single cutout
// material. Stagger the layers so the verge has depth from both directions.
export function shrub(b,x,z,height,radius,tone=0x779544,{cone=false,bloom=0,level=0}={}){
  if(!b.materials.orchard)return;
  const y=elevation(x,z)+level,rnd=randomSequence(Math.round(x*1340+z*843));
  for(let i=0;i<3;i++){
    const at=frame(x,y,z,i*Math.PI/3+.26+rnd()*.48);
    for(let j=0;j<3;j++){
      const size=radius*(cone?2.45-j*.63:2.33-.31*Math.abs(j-1));
      b.panel('orchard',at,0,(.204+j*.267)*height,(rnd()-.5)*radius*.86,size,height*.838,
        tint(tone,.72+j*.33+.34*rnd()));
    }
    const soft=b.softVegetation;
    b.softVegetation='bloom';
    if(bloom)for(let k=0;k<8;k++){
      const v=.23+rnd()*.63,u=(rnd()-.5)*radius*1.65;
      b.panel('trim',at,u,v*height,radius*(.61+rnd()*.28),.08,.063,tint(bloom,.8+rnd()*.55));
    }
    b.softVegetation=soft;
  }
}
