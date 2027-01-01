// Garden planting for the street modules: cut hedges, shrubs, flower borders,
// climbers and pots. Every helper takes the caller's Batch and seats its
// plants on the terrain. Leaf cards never stop the car.
//
//   clipped(b,[x,z],[x2,z2],height,{width,tone,dry,rough,kind,level})   cut hedge
//   shrub(b,x,z,height,width,kind,{tint,depth,level,detail})       one shrub
//   sprawl(b,x,z,height,width,depth,{tint,level})                  low juniper
//   border(b,[x,z],[x2,z2],{width,height,kinds,flowers})           mixed bed
//   climber(b,[x,z],[x2,z2],height,{kind,cover,side,flowers})      on a fence
//   potted(b,x,z,{height,kind,pot,level})                          tub or pot
//
// kind: shrub, hazel, privet, laurel, box, forsythia, lilac, hydrangea, rose,
// oleander, redShrub, thuja, cypress, juniper; climbers also ivy and vine.
import {RepeatWrapping} from 'three';
import {frame,paintSurface,surface,tint} from './mesh.js';
import {elevation,mix,randomSequence,TAU} from './site.js';
import {breeze,mound,growTree,leafMaterial,leafCutout,leafCard,shrubKinds,grade,tile} from './foliage.js';
import {evergreen} from './saplings.js';

const headless=typeof document==='undefined';
// The solid material is shared by the street batches, including batches
// that extend the scene palette with their own materials.
const compactGarden=b=>b.materials.solid?.userData?.compact??false;

// The three channels hold leaf light, exposed twigs and clumps. They share
// one tile and the same mip levels, even on a hedge with a lot of dieback.
function leafTile(b){
  const key='clipped hedge';
  if(headless){b.materials[key]??=b.materials.solid;return key;}
  if(b.materials[key])return key;
  const rand=randomSequence(345);
  const map=paintSurface(512,256,(ctx,w,h)=>{
    // Repeat the strokes that touch an edge, including the four corners.
    const scatter=(n,r,draw)=>{
      for(let i=0;i<n;i++){
        const x=rand()*w,y=rand()*h;
        const stroke=draw(i/n);
        for(let u=x>w-r?x-w:x;u<w+r;u+=w)
          for(let v=y>h-r?y-h:y;v<h+r;v+=h)stroke(u,v);
      }
    };
    ctx.fillStyle='#270000';ctx.fillRect(0,0,w,h);
    // Pairs of pointed blades along a shoot. One edge catches the light.
    const inks=['#3c0000','#560000','#740000','#920000','#b30000','#cf0000','#e60000','#ff0000'];
    scatter(1550,24,depth=>{
      const a=rand()*TAU,dx=Math.cos(a),dy=Math.sin(a),light=depth*3.45+rand()*2.55;
      const leaves=[];
      for(let j=0;j<7;j++){
        const turn=a+(j===6?0:(j%2?1:-1)*(.64+rand()*.95)),l=4.9+rand()*5.1;
        leaves.push([dx*j*2.15,dy*j*2.15,l*Math.cos(turn),l*Math.sin(turn),.35+rand()*.35,
          inks[Math.floor(light+rand()*2)]]);
      }
      return (x,y)=>{
        for(const [u,v,p,q,f,ink] of leaves){
          const cx=x+u,cy=y+v;
          ctx.fillStyle=ink;ctx.beginPath();ctx.moveTo(cx,cy);
          ctx.quadraticCurveTo(cx+p*.54-q*f,cy+q*.54+p*f,cx+p,cy+q);
          ctx.quadraticCurveTo(cx+p*.62+q*f,cy+q*.62-p*f,cx,cy);ctx.fill();
          if(f>.52){
            ctx.beginPath();ctx.moveTo(cx+p,cy+q);
            ctx.quadraticCurveTo(cx+p*.62+q*f,cy+q*.62-p*f,cx,cy);
            ctx.fillStyle='#21000080';ctx.fill();
          }
        }
      };
    });
    ctx.globalCompositeOperation='lighter';
    scatter(1460,25,()=>{
      const a=rand()*TAU,l=9+rand()*13,p=Math.cos(a)*l,q=Math.sin(a)*l;
      ctx.strokeStyle=rand()<.4?'#00a300':'#00e200';ctx.lineWidth=.7+rand()*.65;
      return (x,y)=>{
        ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+p*.61,y+q*.61);
        ctx.lineTo(x+p+q*.16,y+q-p*.16);ctx.moveTo(x+p*.39,y+q*.39);
        ctx.lineTo(x+p*.7-q*.36,y+q*.7+p*.36);ctx.stroke();
      };
    });
    ctx.fillStyle='#000016';
    scatter(940,25,()=>{
      const r=6+rand()*18,a=rand()*TAU;
      return (x,y)=>{ctx.beginPath();ctx.ellipse(x,y,r*.75,r,a,0,TAU);ctx.fill();};
    });
  },compactGarden(b)?.5:1);
  map.wrapS=map.wrapT=RepeatWrapping;
  const mat=b.materials[key]=surface(map,{roughness:.97});
  mat.userData.patina=false;
  mat.customProgramCacheKey=()=>'clipped-hedge';
  mat.onBeforeCompile=shader=>{
    // V bands carry dieback on the solid faces and height up the thin
    // fringe on the shoulders. Decode before interpolating the tile.
    const varying='varying float cut;\n';
    shader.vertexShader=varying+shader.vertexShader.replace('#include <uv_vertex>',`
      #include <uv_vertex>
      cut=floor(uv.y/16.)/32.;
      vMapUv.y=mod(uv.y,16.);
    `);
    shader.uniforms.cold=breeze.bare;
    shader.uniforms.snow=breeze.snow;
    shader.fragmentShader='uniform float cold,snow;\n'+varying+shader.fragmentShader
      .replace('#include <map_fragment>',`
        // Change the direction of growth from one clump to the next.
        float clump=texture2D(map,vMapUv*vec2(.23,.18)).b;
        vec3 tips=mix(texture2D(map,vMapUv).rgb,
          texture2D(map,mat2(.72,1.04,-.26,.72)*vMapUv).rgb,smoothstep(.06,.27,clump));
        float patches=.74*(tips.b-.15)+.86*(clump-.15);
        if(cut<0. && -cut>.45+.45*tips.r+.32*patches)discard;
        float light=(.009+1.4*tips.r+.055*tips.g)*(.9+.83*patches);
        vec3 green=mix(vColor.rgb,vec3(vColor.g),.044+.117*tips.r)*light;
        green.r*=1.02+.26*patches;
        float loss=smoothstep(.51,.73,cut+patches+.21*(tips.r-.24))*clamp(4.*cut,0.,1.);
        // Pockets of older wood sit in shade behind the living tips.
        green*=1.-.39*smoothstep(.15,.64,cut);
        vec3 straw=vec3(.586,.418,.26)*(.012+.67*tips.r+1.17*tips.g)*(.92+1.28*patches);
        diffuseColor.rgb*=mix(green,straw,loss);
        // An evergreen hedge dulls in the cold, and frost sits on its tips.
        if(cold>.5){
          float leaf=dot(diffuseColor.rgb,vec3(.3,.6,.1));
          diffuseColor.rgb=mix(diffuseColor.rgb,leaf*vec3(.86,.96,.84),.55)*.8;
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.66,.71,.77),snow*(.07+.34*smoothstep(.34,.95,tips.r+.3*patches)));
        }
      `).replace('#include <color_fragment>','')
      // The reverse of a shoot still faces the sky.
      .replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\n if(cut<0.)normal*=faceDirection;')
      .replace('#include <lights_fragment_end>','#include <lights_fragment_end>\n reflectedLight.indirectDiffuse*=1.36;');
  };
  return key;
}

// The round-leaved cutout behind every 'orchard' panel of the outer streets.
export function orchardCutout(fallback){
  const canvas=leafCutout();
  if(!canvas)return fallback();
  const map=paintSurface(256,256,ctx=>ctx.drawImage(canvas,0,0,256,256));
  return surface(map,{alphaTest:.42});
}

const sorts={
  privet:{tone:0x6f8a45},box:{tone:0x587238,rough:.05},laurel:{tone:0x4f7a3a,rough:.13},
  beech:{tone:0x7c8f48,rough:.1},thuja:{tone:0x5e7a4c,rough:.07},hornbeam:{tone:0x76904a,rough:.1}
};

// A continuous cut hedge has a shaded skirt, almost flat sides and a softer
// crown with a fringe of new shoots.
export function clipped(b,[x,z],[a,c],height,{kind,width=.81,tone=sorts[kind]?.tone??0x83a03c,dry=0,rough=sorts[kind]?.rough??.08,level=0}={}){
  const length=Math.hypot(a-x,c-z);
  if(!length)return;
  const rand=randomSequence(Math.round(x*157+z*1741)),mat=leafTile(b),compact=compactGarden(b);
  const step=compact?(dry?.72:.82):(dry?.46:.48);
  const yaw=Math.atan2(z-c,a-x),n=Math.ceil(length/step);
  const nx=Math.sin(yaw),nz=Math.cos(yaw),offset=rand()*2,phase=rand()*TAU;
  const lip=Math.min(.16,width*.23,height*.23),span=1.34;
  // Extra distance around the curved shoulder beyond its vertical rise.
  const crown=lip*(compact?.34:.53);
  // Scattered dry twigs give way to connected bare branches as the
  // amount of dieback increases. Leave green growth at the foot and top.
  const stress=dry*(.61+.705*dry**3);
  const face=(p,q,r,s)=>b.quad(mat,p.point,q.point,r.point,s.point,tone,[...p.uv,...q.uv,...r.uv,...s.uv],
    [p.normal,q.normal,r.normal,s.normal],[p.color,q.color,r.color,s.color]);
  let prev,previousTips;
  for(let i=0;i<=n;i++){
    const t=i/n,s=length*t,u=mix(x,a,t),v=mix(z,c,t);
    const f=frame(u,elevation(u,v)+level,v,yaw);
    const end=i===0?-1:i===n?1:0;
    // Keep short runs full where they form the edging of a flower bed.
    const taper=end?lip*Math.min(1,length*.5):0;
    const swell=.24*Math.sin(s*1.39+phase)+.17*Math.sin(s*3.24+x);
    const h=height+rough*(swell+(rand()-.5)*.56)-taper*.31;
    const r=width*.5+rough*(swell*.38+(rand()-.5)*.27)-taper*.43;
    const shade=.95+.106*Math.sin(s*1.23+z)+.19*rand();
    const scar=stress*(1.025+.19*Math.sin(s*1.66+phase)+.57*(rand()-.5));
    const section=[],tips=[];
    for(const side of [1,-1]){
      const flank=[];
      const shoulder=r+rough*(rand()-.5)*.24;
      const bend=yaw+side*end*.68;
      const ox=Math.sin(bend)*side,oz=Math.cos(bend)*side;
      const vertex=(w,y,up,light,loss=0)=>{
        const out=Math.sqrt(1-up*up);
        const travel=y===h?h+crown:y;
        const along=side===1?travel:2*(h+r-lip+crown)-travel;
        const band=Math.round(loss*32);
        const normal=[ox*out,up,oz*out];
        return {point:f(0,y,side*w),normal,
          color:tint(tone,light*shade*(.85+.29*rand())),
          uv:[offset+(s+.12*along)/span+.041*rand(),16*band+2*(.46+along)/span+.42*lip*rand()]};
      };
      flank.push(vertex(r-lip*.62,-.29,-.19,.23),vertex(r,lip*(.61+.56*rand()),.045,.81,scar*.24));
      if(dry)flank.push(vertex(shoulder-.047*scar,h*(.32+.1*rand()),.081,.93,scar+(rand()-.5)*stress*.55));
      flank.push(vertex(shoulder,h-lip*(1.15+.45*rand()),.22,1,scar*(.63+.56*rand())));
      if(!compact)flank.push(vertex(shoulder-lip*.25,h-lip*.32,.66,1.08));
      flank.push(vertex(shoulder-lip,h,.98,1.04));
      section.push(...(side===1?flank:flank.reverse()));
      // Short shoots grow through the rounded cut, with the tile thinning
      // towards their tips instead of rows of separate flat tufts.
      tips.push(vertex(shoulder-lip*.17,h-lip*.94,.52,1.05,-.03),
        vertex(shoulder-lip*(.09+.34*rand()),h+lip*(.36+.36*rand()),.81,1.18,-.93));
    }
    if(prev){
      for(let j=1;j<section.length;j++)face(prev[j-1],section[j-1],section[j],prev[j]);
      face(previousTips[0],tips[0],tips[1],previousTips[1]);
      face(previousTips[3],tips[3],tips[2],previousTips[2]);
    }
    if(end){
      // Round the corner and carry the front's texture onto the cut end.
      const last=section.length-1;
      const cap=section.map((p,j)=>{
        if(j<last/2)return p;
        const front=section[last-j];
        const w=(front.point[0]-p.point[0])*nx+(front.point[2]-p.point[2])*nz;
        return {...p,uv:[front.uv[0]+end*w/span,front.uv[1]%16]};
      });
      if(!i)cap.reverse();
      for(let j=1;j<cap.length/2;j++)face(cap[j-1],cap[last-j+1],cap[last-j],cap[j]);
    }
    prev=section;previousTips=tips;
  }
}

// A free-standing shrub cut to a dome, in the same leaf tile as the hedges.
export function clippedDome(b,x,z,height,width,{kind='box',tone=sorts[kind]?.tone??0x83a03c,taper=0,level=0}={}){
  const rand=randomSequence(Math.round(x*157+z*1741)),mat=leafTile(b),compact=compactGarden(b);
  const around=compact?10:18,levels=compact?5:9,y=elevation(x,z)-.05+level,r=width/2,mid=height*.5,offset=rand()*2;
  const rows=[];
  for(let i=0;i<=levels;i++){
    const phi=-1.05+(Math.PI/2+1.05)*i/levels,row=[];
    for(let j=0;j<around;j++){
      const a=TAU*j/around,k=i===levels?1:.95+.1*rand(),up=Math.sin(phi),out=Math.cos(phi)*k*(1-taper*(up+.5)/1.5);
      row.push({point:[x+Math.sin(a)*out*r,y+mid+up*k*mid,z+Math.cos(a)*out*r],
        normal:[Math.sin(a)*Math.cos(phi),up,Math.cos(a)*Math.cos(phi)],
        color:tint(tone,(.72+.3*(up+1)/2)*(.86+.28*rand())),v:.1+height*i/levels/.67});
    }
    row.push(row[0]);
    rows.push(row);
  }
  const uv=(p,j)=>[offset+width*Math.PI*j/around/1.34,p.v];
  for(let i=0;i<levels;i++)for(let j=0;j<around;j++){
    const c=[rows[i][j],rows[i][j+1],rows[i+1][j+1],rows[i+1][j]];
    b.quad(mat,...c.map(p=>p.point),tone,[...uv(c[0],j),...uv(c[1],j+1),...uv(c[2],j+1),...uv(c[3],j)],
      c.map(p=>p.normal),c.map(p=>p.color));
  }
}

// Garden conifers in leaf to the ground have no stem to collide with. Trees
// with a trunk belong in the tree lists, which also register the obstacle.
const columnar=new Set(['thuja','cypress','juniper']);
const withLeaves=b=>!headless&&Boolean(b.materials.leaves??=leafMaterial());
// The shared leaf shader shows deciduous shrubs as bare shoots in winter.
const season=kind=>evergreen(kind)?0:2;
// Raised beds specify their own level. Loose shrubs grow on the visible
// bank, which can run well below the survey between terrain vertices.
function root(b,x,z,level){
  const y=elevation(x,z)+level;
  return level>0||!b.ground?y:Math.min(y,b.ground(x,z).height+.035);
}

// One free-standing shrub or garden conifer. width is the full spread.
export function shrub(b,x,z,height,width,kind='shrub',{tint:hue,depth=width,level=0,seed,detail=compactGarden(b)?0:1,seasonal=season(kind)}={}){
  if(!withLeaves(b))return;
  const rand=randomSequence(seed??Math.round(x*1543+z*977+height*31));
  if(columnar.has(kind))return growTree(b,[800+4*x,500+4*z,height,width,kind,hue],Math.round(x*7+z*13),detail);
  const [row,base,cell,flowers,share]=shrubKinds[kind]??shrubKinds.shrub;
  // The shoots of a dome rise from every card. High on a stem they would hang
  // in the air, so there one bare crown rises from its foot in winter. In
  // summer the same cards are the dark heart of the dome.
  const y=root(b,x,z,level)-.05,head=seasonal===2&&level>.7&&height>.9;
  mound(b,x,y,z,width/2,height,{row,cell,tint:hue??base,flowers,share,detail,rand,deep:depth/2,seasonal:head?1:seasonal});
  if(head){
    const turn=Math.abs(x*7.3+z*3.1)%TAU,ink=tint(grade(hue??base),.42);
    for(let i=0;i<3;i++){
      const a=turn+i*TAU/6,c=Math.cos(a),q=Math.sin(a);
      leafCard(b,[x,y+height*.46,z],[c,0,q],[0,1,0],mix(depth,width,c*c)*.84,height*.92,row*4+tile.dense,
        p=>[(p[0]-x)/width,.7,(p[2]-z)/width],()=>ink,i===1,2);
    }
  }
}

// A spreading juniper: a low mass of feathery evergreen sprays. width runs
// east to west and depth north to south.
export function sprawl(b,x,z,height,width,depth=width,{tint:hue=[.86,1.1,.53],level=0,seed,detail=compactGarden(b)?0:1,seasonal}={}){
  if(!withLeaves(b))return;
  const rand=randomSequence(seed??Math.round(x*1187+z*853));
  mound(b,x,root(b,x,z,level)-.08,z,width/2,height,{cell:3*4+tile.spray,tint:hue,detail,rand,deep:depth/2,seasonal});
}

// The dense body of an old juniper planting, under a few loose sprawls.
export function juniperBank(b,from,to,height,width,tone=0x67873a){
  clipped(b,from,to,height,{width,tone,rough:.34,dry:.12});
}

// A mixed border: low perennials in flower along the front, shrubs behind.
// flowers: blossom tints of the perennials. kinds: the shrubs at the back.
export function border(b,[x,z],[a,c],{width=.9,height=.45,kinds=[],level=0,seed,
  flowers=[[.98,.3,.32],[1,.82,.2],[.86,.5,.92],[.98,.96,.9],[1,.56,.7]]}={}){
  if(!withLeaves(b))return;
  const rand=randomSequence(seed??Math.round(x*811+z*1297));
  const length=Math.hypot(a-x,c-z);
  if(!length)return;
  const nx=(c-z)/length,nz=-(a-x)/length;
  const compact=compactGarden(b),count=Math.max(1,Math.round(length/(width*(compact?.96:.62))));
  for(let i=0;i<count;i++){
    const t=(i+.3+.4*rand())/count,off=(rand()-.5)*width*.5;
    const u=mix(x,a,t)+nx*off,v=mix(z,c,t)+nz*off,tall=height*(.6+.8*rand());
    mound(b,u,elevation(u,v)+level-.03,v,width*(.32+.2*rand()),tall,{row:rand()<.5?0:1,
      tint:[.86+.3*rand(),1.02+.16*rand(),.6+.2*rand()],
      flowers:flowers.length?[flowers[Math.floor(rand()*flowers.length)]]:undefined,
      share:.75,rand,detail:0,seasonal:1});
  }
  for(const [i,kind] of kinds.entries()){
    const t=(i+.5)/kinds.length,u=mix(x,a,t)-nx*width*.2,v=mix(z,c,t)-nz*width*.2;
    shrub(b,u,v,height*(2.2+rand()),width*(.9+.5*rand()),kind,{level,seed:Math.round(u*53+v*71)});
  }
}

// Ivy, vine or a climbing rose over a fence, wall or pergola face.
// cover: 0 a few strands … 1 the whole run. side: offset from the line (m).
export function climber(b,[x,z],[a,c],height,{kind='ivy',cover=.7,side=.06,base=0,seed,shade=1,leaf=1,
  flowers=kind==='rose'?[[.9,.14,.2],[1,.5,.6]]:null,seasonal=kind==='ivy'?0:2}={}){
  if(!withLeaves(b))return;
  const rand=randomSequence(seed??Math.round(x*631+z*1193));
  const length=Math.hypot(a-x,c-z);
  if(!length)return;
  const dir=[(a-x)/length,0,(c-z)/length],out=[dir[2],0,-dir[0]];
  const hue=grade(kind==='ivy'?[.56,.76,.5]:kind==='rose'?[1.02,1.12,.78]:[1.05,1.16,.66]);
  const row=kind==='ivy'?2:kind==='rose'?0:1;
  const compact=compactGarden(b),step=Math.max(.55,Math.min(1.1,height*.7))*leaf;
  const count=Math.max(1,Math.round(length/step*(compact?1:1.5)));
  for(let i=0;i<count;i++){
    if(rand()>cover)continue;
    const t=(i+rand())/count,u=mix(x,a,t),v=mix(z,c,t),ground=elevation(u,v)+base;
    // Growth is fullest along the top of the fence and thins toward the soil.
    const y=ground+height*(1-.85*rand()**1.7),size=step*(1.1+.7*rand());
    const centre=[u+out[0]*side*(rand()<.5?1:-1),y,v+out[2]*side*(rand()<.5?1:-1)];
    const tone=tint(hue,(.78+.4*rand())*shade),lean=(rand()-.5)*.5;
    const up=[dir[0]*Math.sin(lean),Math.cos(lean),dir[2]*Math.sin(lean)];
    const sideways=[dir[0]*Math.cos(lean),-Math.sin(lean),dir[2]*Math.cos(lean)];
    const shadeAt=p=>tone.map(k=>k*mix(.6,1.08,Math.min(1,(p[1]-ground)/height)));
    leafCard(b,centre,sideways,up,size,size,row*4+(rand()<.4?tile.open:tile.dense),
      ()=>[out[0]*.5,.86,out[2]*.5],shadeAt,rand()<.5,seasonal);
    if(!compact&&y-ground>height*.75&&rand()<.6)leafCard(b,[centre[0],y+size*.1,centre[2]],out,
      [dir[0]*.3,.95,dir[2]*.3],size*.8,size*.8,row*4+tile.spray,()=>[0,1,0],shadeAt,rand()<.5,seasonal);
    if(flowers?.length&&rand()<.6){
      const bloom=flowers[Math.floor(rand()*flowers.length)];
      for(const s of compact?[1]:[1,-1])leafCard(b,[centre[0]+out[0]*.05*s,y,centre[2]+out[2]*.05*s],sideways,up,size*.8,size*.8,
        tile.blossom,()=>[out[0]*s*.6,.8,out[2]*s*.6],()=>bloom,rand()<.5,1);
    }
  }
}

// A terracotta pot or tub with a small plant, low enough to be driven over.
export function potted(b,x,z,{height=.7,kind='rose',pot=0xb5603f,radius=.19,level=0,seed}={}){
  const y=elevation(x,z)+level;
  const compact=compactGarden(b),sides=compact?6:8;
  b.tube([x,y,z],[x,y+.27,z],radius*.72,radius,pot,sides,'solid',false);
  b.tube([x,y+.27,z],[x,y+.285,z],radius*.9,radius*.8,0x4a3a2c,sides,'solid',true);
  if(!withLeaves(b))return;
  const rand=randomSequence(seed??Math.round(x*977+z*389));
  if(columnar.has(kind))return growTree(b,[800+4*x,500+4*z,height,radius*2.6,kind],Math.round(x*7+z*13),compact?0:1);
  const [row,base,cell,flowers,share]=shrubKinds[kind]??shrubKinds.shrub;
  mound(b,x,y+.24,z,radius*1.5,height,{row,cell,tint:base,flowers,share:Math.max(share??0,.5),rand,detail:0,seasonal:season(kind)});
}
