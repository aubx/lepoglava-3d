import * as T from 'three';
import {fittingAnchors,floorLift} from './fico.js';

const {abs,atan2,hypot,max,min,sign,sin,cos,sqrt}=Math;
const TAU=2*Math.PI;
const clamp=(x,a,b)=>max(a,min(b,x));
const smooth=(a,b,x)=>{
  const t=clamp((x-a)/(b-a),0,1);
  return t*t*(3-2*t);
};
const fade=x=>{
  const t=clamp(1-abs(x),0,1);
  return t*t*(3-2*t);
};

const threshold=1.55;
const atlasWidth=1024,atlasHeight=128;
const loadSections=48;
const {bumperY,headlamp,tailLamp}=fittingAnchors;
const mirrored=([x,y,z])=>[-x,y,z];
const anchors={
  frontPlate:fittingAnchors.frontPlate,rearPlate:fittingAnchors.rearPlate,
  frontBadge:fittingAnchors.frontBadge,rearBadge:fittingAnchors.rearBadge,modelBadge:fittingAnchors.modelBadge,
  leftHead:mirrored(headlamp),rightHead:headlamp,
  leftTail:mirrored(tailLamp),rightTail:tailLamp
};

function impactAt(x,z,velocity){
  // Match the rounded contact envelope to the orientation of the visible shell.
  let nx=sign(x)*max(0,abs(x)-.46),nz=sign(z)*max(0,abs(z)-1.345);
  if(!nx&&!nz){
    if(.70-abs(x)<1.61-abs(z))nx=sign(x)||1;
    else nz=sign(z)||-1;
  }
  const length=hypot(nx,nz);
  nx/=length;nz/=length;
  const power=smooth(threshold,9.1,velocity),corner=abs(nx*nz)*2;
  const frontal=abs(nz), side=abs(nx);
  const y=.546-.101*frontal;
  return {x,z,nx,nz,y,power,corner,frontal,side,
    width:.31+.24*power+.09*corner,
    vertical:.22+.16*power+.10*frontal,
    reach:.28+.26*power+.09*frontal,
    depth:(.022+.137*power)*(.93+.07*frontal),
    twist:(x+z*.44<0?-1:1)*(.10+.11*power)};
}

// Move adjoining sections with the same continuous displacement. A broad
// bowl ends in a compression fold and a shallow raised ridge toward the rim.
function collapse(out,x,y,z,impact,bumper=false){
  const {nx,nz,power,frontal,side}=impact;
  const ax=x-impact.x,az=z-impact.z;
  const depth=ax*nx+az*nz;
  if(depth<-.72||depth>.45)return false;
  const lateral=ax*nz-az*nx;
  const vertical=y-(bumper?bumperY:impact.y);
  const v=vertical/(bumper?.205:impact.vertical);
  const u=lateral/(impact.width*(bumper?1.13:1));
  const w=depth/impact.reach;
  const cross=u-impact.twist*v;
  const radius=sqrt(cross*cross+v*v+w*w*.54);
  if(radius>=1)return false;
  const envelope=fade(radius);
  const bowl=fade(radius*.88)*.74+envelope*.26;
  const crease=fade((cross+.19+v*.45)*4.15)*envelope;
  const small=fade((cross-.28+v*.25)*5.9)*envelope;
  const rim=fade((radius-.68)*5.25)*fade(v*.93);
  let amount=impact.depth*(bowl+.42*crease+.22*small-.105*rim*power);
  // The shallow front bumper sits close to the nose pressing. Let the bar
  // bridge the sharpest part of a fold instead of cutting through the panel.
  if(bumper)amount*=z<0?.69:1.02+.025*power;
  // Retain the tire envelope, particularly where a side load catches a wing.
  const tire=fade((abs(z)-1.012)/.31)*(1-smooth(.39,.61,y));
  const lateralLimit=1-.78*tire*side;
  const warp=.031*power*envelope*vertical+.016*power*rim;
  const kick=(bumper?.053:.026)*power*envelope;
  const fold=(crease-small)*(.008+.061*power);
  const response=impact.response;
  out[0]=(-nx*amount*lateralLimit+nz*fold*.23)*response;
  out[1]=(warp+kick*(.64+.47*frontal)-fold*.31)*response;
  out[2]=(-nz*amount-nx*fold*.23)*response;
  return true;
}

function makeAtlas(){
  const canvas=document.createElement('canvas');
  canvas.width=atlasWidth;canvas.height=atlasHeight;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#000';ctx.fillRect(0,0,atlasWidth,atlasHeight);
  ctx.globalCompositeOperation='lighter';
  const texture=new T.CanvasTexture(canvas);
  texture.wrapS=T.RepeatWrapping;
  texture.magFilter=T.LinearFilter;
  texture.minFilter=T.LinearMipmapLinearFilter;
  texture.anisotropy=2;
  // Each scrape is drawn into this canvas and uploaded again.
  texture.userData.keepSource=true;
  return {ctx,texture};
}

function angle(x,z){return atan2(x/.69,z/1.61)/TAU+.5;}

function retainedResponse(load,x,z,power){
  const center=angle(x,z)*load.length;
  let nearby=0;
  for(let step=-3;step<=3;step++){
    const section=Math.round(center)+step;
    const wrapped=(section+load.length)%load.length;
    nearby=max(nearby,load[wrapped]*fade((section-center)/3.4));
  }
  const response=Math.exp(-1.9*nearby*nearby);
  // A crease hardens and uses up space within the panel. Distribute load over
  // a narrow arc so slightly offset strikes cannot punch through its edge.
  const target=Math.round(center)%load.length;
  load[target]=min(3,load[target]+.28+.72*power);
  return response;
}

function scuff({ctx,texture},impact,count){
  const {x,z,y,power,frontal,nx,nz}=impact;
  let seed=(Math.round((x+1)*3379)*1664525+Math.round((z+2)*2861)*1013904223+count*3364471)>>>0;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const u=angle(x,z)*atlasWidth;
  const v=atlasHeight*(1-(y-.16)/.88);
  const toU=angle(x+nz*.024,z-nx*.024)-angle(x-nz*.024,z+nx*.024);
  const scale=abs(toU-Math.round(toU))*atlasWidth/.048;
  const span=clamp(scale*(.17+.27*power),19,109);
  const tall=5.0+10.2*power;
  const wraps=u<span?[0,atlasWidth]:u>atlasWidth-span?[-atlasWidth,0]:[0];
  const start=seed;
  ctx.save();
  ctx.globalAlpha=impact.response;
  for(const copy of wraps){
    const cx=u+copy;
    const a=ctx.createRadialGradient(cx,v,.3,cx,v,span*.7);
    a.addColorStop(0,`rgba(0,0,160,${.32+.51*power})`);
    a.addColorStop(.46,`rgba(0,0,100,${.18+.26*power})`);
    a.addColorStop(1,'rgba(0,0,0,0)');
    ctx.save();
    ctx.translate(cx,v);
    ctx.scale(1,tall*1.72/(span*.70));
    ctx.translate(-cx,-v);
    ctx.fillStyle=a;ctx.fillRect(cx-span,v-span,span*2,span*2);
    ctx.restore();
    // Scuffed finish follows the slip across the bend. The long streaks are
    // broken by small primer chips, concentrated near the sharpest fold.
    for(let i=0;i<18+Math.round(17*power);i++){
      const a=(random()-.5)*span*1.17,b=(random()-.5)*tall*1.90;
      if(hypot(a/(span*.67),b/(tall*1.05))>1)continue;
      const len=(3+random()**1.49*span*.42)*(.51+.49*power);
      const slope=(impact.twist*.83+.10*sin(a*.33))*.53;
      ctx.beginPath();
      ctx.moveTo(cx+a-len*.55,v+b+slope*(-len*.55));
      ctx.lineTo(cx+a+len*.09,v+b+(random()-.55)*1.95);
      ctx.lineTo(cx+a+len*.45,v+b+slope*len*.45);
      ctx.strokeStyle=`rgba(${i%3===0?94:157},${i%7===0?120:0},${i%3===0?182:72},${.32+random()*.62*power})`;
      ctx.lineWidth=.42+random()*(.56+.75*power);
      ctx.stroke();
    }
    for(let i=0;i<17+Math.round(power*38);i++){
      const a=(random()-.5)*span*1.12,b=(random()-.5)*tall*1.72;
      if(hypot(a/(span*.56),b/(tall*.87))>1)continue;
      const size=.41+random()**2*(1.9+power*2.7);
      ctx.fillStyle=i%8===0&&power>.36?`rgba(33,161,39,${.38+random()*.40})`:
        `rgba(157,9,71,${.31+random()*(.42+power*.21)})`;
      ctx.beginPath();
      ctx.moveTo(cx+a-size,v+b+.26*size);
      ctx.lineTo(cx+a-.38*size,v+b-.48*size);
      ctx.lineTo(cx+a+.79*size,v+b-.42*size);
      ctx.lineTo(cx+a+size*1.23,v+b+.43*size);
      ctx.fill();
    }
    if(power>.40){
      for(let i=0;i<4;i++){
        const line=(i-1.6)*tall*.22, run=span*(.32+random()*.23);
        ctx.strokeStyle=`rgba(148,${i===1?116:36},158,${.33+.36*power})`;
        ctx.lineWidth=i===1?1.26:.73;
        ctx.beginPath();ctx.moveTo(cx-run,v+line-2.7);
        ctx.quadraticCurveTo(cx-span*.12,v+line+.3,cx-run*.09,v+line+.63);
        ctx.lineTo(cx+run*.64,v+line+1.6);
        ctx.stroke();
      }
    }
    if(frontal>.72&&power>.47){
      ctx.strokeStyle='rgba(128,74,128,.47)';ctx.lineWidth=1;
      ctx.beginPath();ctx.moveTo(cx-span*.24,v+tall*.62);
      ctx.quadraticCurveTo(cx-span*.1,v-tall*.04,cx-span*.06,v-tall*.54);
      ctx.stroke();
    }
    seed=start;
  }
  ctx.restore();
  texture.needsUpdate=true;
}

function wornPaint(base,scuffs){
  const material=base.clone();
  material.color=base.color;
  // Reflection intensity still comes from the same weather-controlled finish.
  material.onBeforeRender=()=>{material.envMapIntensity=base.envMapIntensity;};
  material.customProgramCacheKey=()=>base.customProgramCacheKey()+'-fico-wear';
  material.onBeforeCompile=(shader,renderer)=>{
    base.onBeforeCompile(shader,renderer);
    shader.uniforms.ficoScuffs=scuffs;
    shader.vertexShader='attribute vec3 ficoRest; varying vec3 vFicoRest;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\n vFicoRest=ficoRest;');
    shader.fragmentShader='uniform sampler2D ficoScuffs; varying vec3 vFicoRest;\n'+shader.fragmentShader
      .replace('#include <color_fragment>',`#include <color_fragment>
        float fioU=atan(vFicoRest.x/.69,vFicoRest.z/1.61)*.15915494+.5;
        vec3 wear=texture2D(ficoScuffs,vec2(fioU,clamp((vFicoRest.y-.16)/.88,0.,1.))).rgb;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.214,.202,.178),wear.r*.84);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.31,.329,.32),wear.g*.79);
        diffuseColor.rgb=mix(diffuseColor.rgb,min(vec3(1.),diffuseColor.rgb*1.59+.027),wear.b*.29);
      `)
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        roughnessFactor=mix(roughnessFactor,.73,max(wear.r*.82,wear.b*.70));`)
      .replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
        metalnessFactor=mix(metalnessFactor,.57,wear.g*.76);`)
      .replace('#include <lights_physical_fragment>',`#include <lights_physical_fragment>
        #ifdef USE_CLEARCOAT
          material.clearcoat*=1.-max(wear.r,wear.b*.78)*.93;
          material.clearcoatRoughness=mix(material.clearcoatRoughness,.50,max(wear.g,wear.b)*.67);
        #endif`);
  };
  return material;
}

function crackedLens(base,fracture,front){
  const material=base.clone();
  material.color=base.color;
  material.emissive=base.emissive;
  material.onBeforeRender=()=>{
    material.emissiveIntensity=base.emissiveIntensity;
    material.envMapIntensity=base.envMapIntensity;
  };
  material.customProgramCacheKey=()=>base.customProgramCacheKey()+(front?'-fico-head-crack':'-fico-tail-crack');
  material.onBeforeCompile=(shader,renderer)=>{
    base.onBeforeCompile(shader,renderer);
    shader.uniforms.ficoFracture=fracture;
    shader.vertexShader='attribute vec3 ficoRest; varying vec3 vFicoLens;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\n vFicoLens=ficoRest;');
    const [center,y,width,height]=front?[headlamp[0],headlamp[1],.184,.184]:[tailLamp[0],tailLamp[1]-.031,.107,.136];
    shader.fragmentShader='uniform sampler2D ficoFracture; varying vec3 vFicoLens;\n'+shader.fragmentShader
      .replace('#include <color_fragment>',`#include <color_fragment>
        float fioWhich=step(0.,vFicoLens.x);
        vec2 ficoFract=vec2((abs(vFicoLens.x)-${center.toFixed(3)})/${width.toFixed(3)}+.5,
                           (vFicoLens.y-${y.toFixed(3)})/${height.toFixed(3)}+.5);
        vec2 lensCrack=texture2D(ficoFracture,vec2(.5*(ficoFract.x+fioWhich),ficoFract.y)).rg;
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*.23,lensCrack.r*.70);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.69,.66,.59),lensCrack.g*.63);
      `)
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        roughnessFactor=mix(roughnessFactor,.62,max(lensCrack.r,lensCrack.g)*.79);`)
      .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
        totalEmissiveRadiance*=1.-lensCrack.r*.32;`);
  };
  return material;
}

function fractureLens(state,car,impact,count){
  if(impact.power<.80||impact.frontal<.37||impact.response<.35)return;
  const isFront=impact.z<0;
  const [lampX,,lampZ]=isFront?headlamp:tailLamp;
  if(abs(abs(impact.x)-lampX)>.225||abs(impact.z-lampZ)>.272)return;
  const side=impact.x<0?0:1;
  const key=isFront?'head':'brake';
  let lens=state.lenses[key];
  if(!lens){
    const canvas=document.createElement('canvas');canvas.width=256;canvas.height=128;
    const ctx=canvas.getContext('2d');ctx.fillStyle='#000';ctx.fillRect(0,0,256,128);
    const texture=new T.CanvasTexture(canvas);
    texture.userData.keepSource=true;
    const finish=state.finishes.get(car.materials[key]);
    finish.map.value=texture;
    lens=state.lenses[key]={ctx,texture};
    for(const piece of state.parts)if(piece.material===car.materials[key]){
      piece.mesh.geometry.setAttribute('ficoRest',new T.BufferAttribute(piece.rest,3));
      piece.mesh.material=finish.material;
    }
  }
  const {ctx,texture}=lens;
  const ax=64+side*128+clamp((abs(impact.x)-lampX)*131,-19,19), ay=65+(isFront?11:3);
  ctx.save();
  ctx.beginPath();ctx.rect(side*128+4,4,120,120);ctx.clip();
  const ray=(path,style,w,shift=0)=>{
    ctx.strokeStyle=style;ctx.lineWidth=w;ctx.beginPath();
    for(const [i,[x,y]] of path.entries()){
      if(i)ctx.lineTo(x+shift,y);else ctx.moveTo(x+shift,y);
    }
    ctx.stroke();
  };
  for(let i=0;i<7;i++){
    const a=TAU*(i+.22*sin(i*7.61+count))/7;
    const length=23+22*(.5+.5*cos(i*3.13+side))+(isFront?9:0);
    const pivot=[ax+.47*length*cos(a-.09),ay+.47*length*sin(a-.09)];
    const points=[[ax,ay],pivot,[ax+.71*length*cos(a+.13),ay+.71*length*sin(a+.13)],
      [ax+length*cos(a+.08),ay+length*sin(a+.08)]];
    ray(points,'#c40000',1.8);ray(points,'#008b00',.96,.97);
    if(i%2===0){
      const fork=[pivot,[pivot[0]+length*.27*cos(a+.81),pivot[1]+length*.27*sin(a+.81)]];
      ray(fork,'#9b0000',1.10);ray(fork,'#007100',.68,.7);
    }
  }
  ctx.fillStyle='#006900';ctx.beginPath();ctx.arc(ax,ay,1.35,0,TAU);ctx.fill();
  ctx.restore();texture.needsUpdate=true;
}

function originalParts(car){
  const pieces=[];
  car.root.traverse(mesh=>{
    if(!mesh.userData.damageParts)return;
    const {position,normal}=mesh.geometry.attributes;
    const rest=position.array.slice();
    pieces.push({mesh,position,normal,rest,normals:normal.array.slice(),
      moved:new Uint8Array(position.count),stamps:new Uint16Array(position.count),
      sequence:0,adjacency:null,material:mesh.material,
      sphere:mesh.geometry.boundingSphere,box:mesh.geometry.boundingBox});
  });
  return pieces;
}

function adjacentFaces(state){
  const index=state.mesh.geometry.index.array;
  const offsets=new Uint32Array(state.position.count+1);
  for(const v of index)offsets[v+1]++;
  for(let i=1;i<offsets.length;i++)offsets[i]+=offsets[i-1];
  const cursor=offsets.slice(0,-1),faces=new Uint32Array(index.length);
  for(let i=0;i<index.length;i+=3){
    const a=index[i],b=index[i+1],c=index[i+2];
    faces[cursor[a]++]=i;faces[cursor[b]++]=i;faces[cursor[c]++]=i;
  }
  return {index,offsets,faces};
}

function adjustNormals(state,changed){
  const {index,offsets,faces}=state.adjacency??=adjacentFaces(state);
  const {moved,stamps,normal,sequence,position,normals}=state;
  const p=position.array,n=normal.array;
  const work=[];
  let first=Infinity,last=-Infinity;
  for(const v of changed){
    first=min(first,v);last=max(last,v);
    if(moved[v]!==1)continue;
    if(stamps[v]!==sequence){stamps[v]=sequence;work.push(v);}
    for(let i=offsets[v];i<offsets[v+1];i++){
      const face=faces[i];
      for(let j=face;j<face+3;j++){
        const u=index[j];
        if(moved[u]!==1||stamps[u]===sequence)continue;
        stamps[u]=sequence;work.push(u);
      }
    }
  }
  let lo=Infinity,hi=-Infinity;
  for(const v of work){
    let x=0,y=0,z=0;
    for(let i=offsets[v];i<offsets[v+1];i++){
      const j=faces[i],a=3*index[j],b=3*index[j+1],c=3*index[j+2];
      const ux=p[b]-p[a],uy=p[b+1]-p[a+1],uz=p[b+2]-p[a+2];
      const vx=p[c]-p[a],vy=p[c+1]-p[a+1],vz=p[c+2]-p[a+2];
      x+=uy*vz-uz*vy;y+=uz*vx-ux*vz;z+=ux*vy-uy*vx;
    }
    const len=hypot(x,y,z),k=3*v;
    n[k]=len>1e-10?x/len:normals[k];
    n[k+1]=len>1e-10?y/len:normals[k+1];
    n[k+2]=len>1e-10?z/len:normals[k+2];
    lo=min(lo,v);hi=max(hi,v);
  }
  if(work.length){normal.addUpdateRange(lo*3,(hi-lo+1)*3);normal.needsUpdate=true;}
  position.addUpdateRange(first*3,(last-first+1)*3);position.needsUpdate=true;
}

function applyImpact(pieces,impact,paint,liners){
  const shift=[0,0,0];
  const rigid=new Map();
  for(const [part,pivot] of Object.entries(anchors)){
    if(!collapse(shift,...pivot,impact,part==='frontPlate'))continue;
    const isLamp=part.endsWith('Head')||part.endsWith('Tail');
    const weight=isLamp?.31+impact.power*.14:part==='frontPlate'?.90:.66;
    rigid.set(part,shift.map(value=>value*weight));
  }
  const side=Math.sign(impact.nx);
  const sideIndex=side===-1?0:1;
  const earlier=liners[sideIndex];
  const loading=smooth(.45,.84,abs(impact.nx))*(1-smooth(.67,1.03,abs(impact.z)));
  liners[sideIndex]=min(.053,earlier+loading*(.016+.052*impact.power)*impact.response);
  const travel=liners[sideIndex]-earlier;
  if(travel)rigid.set(side<0?'leftLiner':'rightLiner',[-side*travel,0,0]);
  for(const state of pieces){
    const {mesh,position,rest,moved}=state;
    const changed=[];
    if(++state.sequence>=65536){state.sequence=1;state.stamps.fill(0);}
    const data=position.array;
    for(const {part,start,end} of mesh.userData.damageParts){
      const hold=rigid.get(part);
      // A missed fitting stays rigid. Skip its entire range, including
      // badges, lamp lenses and wheel liners on the opposite side.
      if(!hold&&(part in anchors||part.endsWith('Liner')))continue;
      const bumper=part.endsWith('Bumper');
      const s=part==='frontBumper'?-1:1;
      if(bumper&&s*impact.z<.88)continue;
      for(let v=start;v<end;v++){
        const i=v*3;
        if(!hold&&!collapse(shift,rest[i],rest[i+1],rest[i+2],impact,bumper))continue;
        const [dx,dy,dz]=hold??shift;
        if(abs(dx)+abs(dy)+abs(dz)<.000022)continue;
        const maxMove=hold? .075 : bumper?.188:.156;
        const x=data[i]-rest[i]+dx,z=data[i+2]-rest[i+2]+dz;
        const scale=min(1,maxMove/(hypot(x,z)||1));
        let nextX=rest[i]+x*scale;
        if(part==='panel'&&abs(rest[i])>.56){
          // The door skin stops outside the inner trim. On a hard side hit
          // the backing behind that trim also yields, with its own limit.
          const wallSide=sign(rest[i]);
          const along=smooth(-.75,-.53,rest[i+2])*(1-smooth(.918,1.09,rest[i+2]));
          const height=rest[i+1]-floorLift;
          const panel=along*smooth(.183,.251,height)*(1-smooth(.724,.793,height));
          const liner=liners[wallSide===-1?0:1];
          const edge=max(.591+.017*smooth(.666,.768,height),.620-liner);
          const room=.158+(.631-edge-.158)*panel;
          const inward=wallSide*(rest[i]-nextX);
          if(inward>room)nextX=rest[i]-wallSide*room;
        }
        data[i]=nextX;
        data[i+1]=rest[i+1]+clamp(data[i+1]-rest[i+1]+dy,-.054,.086);
        data[i+2]=rest[i+2]+z*scale;
        changed.push(v);
        moved[v]=hold?2:1;
      }
    }
    if(!changed.length)continue;
    adjustNormals(state,changed);
    if(!state.padded){
      const g=mesh.geometry;
      if(!g.boundingSphere)g.computeBoundingSphere();
      g.boundingSphere=g.boundingSphere.clone();
      g.boundingSphere.radius+=.24;
      if(g.boundingBox)g.boundingBox=g.boundingBox.clone().expandByScalar(.24);
      state.padded=true;
    }
    if(state.material===paint.base&&mesh.material!==paint.worn){
      mesh.geometry.setAttribute('ficoRest',new T.BufferAttribute(rest,3));
      mesh.material=paint.worn;
    }
  }
}

// What a strike makes of the paint and the lenses.
export const struck={
  paint:wornPaint,
  head:(base,map)=>crackedLens(base,map,true),
  brake:(base,map)=>crackedLens(base,map,false)
};

export function createDamage(car){
  let state=null,hitCount=0;
  // Retain the three linked programs across repairs. Only a real strike
  // needs the canvas textures, original vertex copies and dent history.
  const finishes=new Map();
  function add(base,create){
    const map={value:null};
    finishes.set(base,{map,material:create(base,map)});
  }
  for(const [name,create] of Object.entries(struck))add(car.materials[name],create);
  return {
    prepare(group){
      const seen=new Set();
      car.root.traverse(mesh=>{
        const finish=finishes.get(mesh.material);
        if(!finish||!mesh.userData.damageParts||seen.has(finish))return;
        seen.add(finish);
        group.add(new T.Mesh(mesh.geometry,finish.material));
      });
    },
    hit(x,z,velocity){
      if(!Number.isFinite(x)||!Number.isFinite(z)||!Number.isFinite(velocity)||velocity<=threshold)return false;
      if(!state){
        const atlas=makeAtlas();
        const paint=finishes.get(car.finish);
        paint.map.value=atlas.texture;
        state={parts:originalParts(car),liners:[0,0],lenses:{},atlas,finishes,load:new Float32Array(loadSections),paint:{base:car.finish,worn:paint.material}};
      }
      const impact=impactAt(clamp(x,-.77,.77),clamp(z,-1.69,1.69),min(velocity,16));
      impact.response=retainedResponse(state.load,impact.x,impact.z,impact.power);
      if(impact.response<.012)return false;
      scuff(state.atlas,impact,++hitCount);
      applyImpact(state.parts,impact,state.paint,state.liners);
      fractureLens(state,car,impact,hitCount);
      return true;
    },
    repair(){
      if(!state)return;
      for(const {mesh,position,normal,rest,normals,material,moved,sphere,box} of state.parts){
        if(moved.some(Boolean)){
          position.array.set(rest);
          normal.array.set(normals);
          position.clearUpdateRanges();normal.clearUpdateRanges();
          position.needsUpdate=true;normal.needsUpdate=true;
          mesh.geometry.boundingSphere=sphere;
          mesh.geometry.boundingBox=box;
        }
        if(mesh.material!==material){
          mesh.geometry.deleteAttribute('ficoRest');
          mesh.material=material;
        }
      }
      for(const finish of finishes.values())finish.map.value=null;
      state.atlas.texture.dispose();
      for(const lens of Object.values(state.lenses))lens.texture.dispose();
      state=null;hitCount=0;
    },
    get damaged(){return state!==null;},
  };
}
