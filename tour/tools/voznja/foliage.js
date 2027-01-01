import {ridgeLight,ridgeGlow} from './air.js';
import {readLampAtlas} from './lamp-atlas.js';
import {built,regional} from './areas.js';
import {autumnLeaves} from './autumn.js';
import {canPlaceTree,treeGround} from './tree-clearance.js';
// Procedural crowns, conifers and shrubs for every hand-placed plant that is
// not one of the instanced nursery models. A crown is a shell of overlapping
// leaf clusters around a darker inner shell, the way the Look Around
// photographs show summer limes and chestnuts: a deep volume, lit on top.
import {MeshLambertMaterial,DoubleSide,RepeatWrapping,Vector2} from 'three';
import {paintSurface,unit,cross,tint} from './mesh.js';
import {elevation,site,TAU,randomSequence,mix,clamp,smooth} from './site.js';
import {evergreen} from './saplings.js';

export const leafSources=['ash','aspen','oak','pine'];
const S=512;
// Atlas cells, four per leaf type: a dense cluster, an open cluster, a spray
// fanning from the foot of the cell and a full-width hedge face. The needle
// row carries the scale foliage of garden cypresses and a tintable blossom.
// The ash row has no hedge face: its last cell holds the hanging birch shoots.
export const tile={dense:0,open:1,spray:2,wall:3,tassel:3,scales:13,blossom:15};

// The aspen cutout is an autumn sprig. Keep its shading and make it green.
function sprig(image,recolour){
  if(!recolour)return image;
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=S;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(image,0,0,S,S);
  const data=ctx.getImageData(0,0,S,S),p=data.data;
  for(let i=0;i<p.length;i+=4){
    const light=p[i]*.42+p[i+1]*.52+p[i+2]*.06;
    p[i]=light*.47;p[i+1]=light*.69;p[i+2]=light*.27;
  }
  ctx.putImageData(data,0,0);
  return canvas;
}

// Deep sprigs are painted first and darkened in place, so every cell has a
// shaded heart behind its sunlit outer leaves.
function mass(ctx,image,variant,rand){
  const c=S/2;
  const put=(x,y,size,theta)=>{
    ctx.save();ctx.translate(x,y);ctx.rotate(theta);
    ctx.drawImage(image,-size/2,-size,size,size);ctx.restore();
  };
  const dim=alpha=>{
    ctx.globalCompositeOperation='source-atop';
    ctx.fillStyle=`rgba(17,23,9,${alpha})`;ctx.fillRect(0,0,S,S);
    ctx.globalCompositeOperation='source-over';
  };
  const layers=variant===2?[[10,.44],[9,.22],[7,0]]:variant===1?[[24,.46],[20,.23],[14,0]]
    :variant===3?[[66,.5],[56,.25],[38,0]]:[[50,.52],[42,.27],[27,0]];
  for(const [layer,[count,alpha]] of layers.entries()){
    for(let i=0;i<count;i++){
      if(variant===2){
        const theta=(rand()-.5)*2.3,y=S*(.97-.44*rand());
        put(c+Math.sin(theta)*rand()*S*.15,y,Math.min(S*(.36+.32*rand()),y*.97),theta);
      }else if(variant===3){
        const size=S*(.21+.13*rand()),theta=(rand()-.5)*1.7;
        put(rand()*S,Math.max(size+9,S*(.24+.9*rand())),size,theta);
      }else{
        const size=S*(.2+.13*rand()),a=rand()*TAU;
        const r=Math.sqrt(rand())*(.475*S-.56*size)*(variant===1?1.04:1);
        const lift=layer===2?S*.05:0;
        const theta=Math.atan2(Math.cos(a),-Math.sin(a))*.78+(rand()-.5)*.7;
        put(c+Math.cos(a)*r-Math.sin(theta)*size*.45,c+Math.sin(a)*r*.94-lift+Math.cos(theta)*size*.45,size,theta);
      }
    }
    if(alpha)dim(alpha);
  }
  ctx.globalCompositeOperation='source-atop';
  const fall=ctx.createLinearGradient(0,S*.42,0,S);
  fall.addColorStop(0,'rgba(15,21,9,0)');fall.addColorStop(1,'rgba(15,21,9,.34)');
  ctx.fillStyle=fall;ctx.fillRect(0,0,S,S);
  ctx.globalCompositeOperation='source-over';
}

// Upright feathery fans of thuja and cypress. The foot of the cell is closed
// and dark, the tips are ragged and catch the light.
function scales(ctx,rand){
  const inks=[['#22331d','#293c21','#304526'],['#3a532e','#456036','#516e3f'],['#5d7d49','#6d8d56','#7f9e66','#57764a']];
  ctx.lineCap='round';
  for(const [layer,[count,low,high]] of [[30,.42,1],[30,.42,1.02],[26,.46,1.04]].entries())for(let i=0;i<count;i++){
    const x=S*(.1+.8*(i*.618%1)),y=S*mix(low,high,rand()),length=Math.min(y-10,S*(.2+.2*rand())*(layer===2?.86:1.1));
    const lean=(x/S-.5)*.42+(rand()-.5)*.24,n=Math.round(length/6.5);
    for(let k=0;k<n;k++){
      // Each fan is a stem with short flat scales, longest a third of the way up.
      const t=k/n,px=x+Math.sin(lean)*length*t*(.7+.3*t),py=y-length*t;
      const reach=(12+24*Math.sin(Math.PI*(.16+.72*t)))*(.75+.5*rand());
      for(const side of [-1,1]){
        const a=lean+side*(.75-.35*t)*(.8+.4*rand());
        ctx.strokeStyle=inks[layer][Math.min(inks[layer].length-1,Math.floor(rand()*2.2+t*1.3))];
        ctx.lineWidth=3.6-1.5*t+1.3*rand();
        ctx.beginPath();ctx.moveTo(px,py);
        ctx.quadraticCurveTo(px+Math.sin(a)*reach*.6,py-Math.cos(a)*reach*.35,px+Math.sin(a)*reach,py-Math.cos(a)*reach);
        ctx.stroke();
      }
    }
  }
}

// Birch shoots, attached at the foot of the cell. Fine twigs leave the foot
// at an angle and bend over, with small loose leaves and sky between them.
function tassels(ctx,rand){
  const shades=[['#28361f','#304024','#3a4a2a'],['#4a5c35','#566a3e','#617547'],['#728556','#849666','#98a87b','#667a4c']];
  for(const [layer,inks] of shades.entries())for(let i=0;i<(layer===2?9:11);i++){
    const x0=S*(.5+(rand()-.5)*.5),y0=S*(.985-.2*rand()),length=S*(.4+.5*rand());
    const lean=(rand()-.5)*1.5+(x0/S-.5)*1.1,turn=rand()*TAU;
    const at=t=>[clamp(x0+lean*length*(1-(1-t)**1.8)*.55+9*Math.sin(turn+t*5),14,S-14),Math.max(12,y0-length*(t*.6+t*t*.4))];
    ctx.strokeStyle='#3d3723';ctx.lineWidth=2.2;
    ctx.beginPath();ctx.moveTo(...at(0));
    for(let k=1;k<=8;k++)ctx.lineTo(...at(k/8));
    ctx.stroke();
    // Leaves of 3 to 5 cm on a two-metre card, dense enough to survive the
    // smaller mipmaps (Centar 002 and 009, Centar2 020).
    const n=Math.round(length/2.5);
    for(let k=1;k<=n;k++){
      const [x,y]=at(k/n),size=4.4+3.6*rand();
      const off=(rand()-.5)*(54-22*k/n);
      ctx.save();ctx.translate(x+off,y-8*rand()+Math.abs(off)*.2);ctx.rotate((rand()-.5)*2.3+off*.02);
      ctx.fillStyle=inks[Math.floor(rand()*inks.length)];
      ctx.beginPath();ctx.moveTo(0,-size);ctx.lineTo(size*.68,size*.15);ctx.lineTo(size*.36,size*.72);
      ctx.lineTo(-size*.36,size*.72);ctx.lineTo(-size*.68,size*.15);ctx.fill();
      ctx.restore();
    }
  }
}

// White blossom, tinted by its card: rose, hydrangea, lilac or forsythia.
function blossom(ctx,rand){
  for(let i=0;i<86;i++){
    const a=rand()*TAU,r=Math.sqrt(rand())*S*.43;
    const x=S/2+Math.cos(a)*r,y=S/2+Math.sin(a)*r,size=9+12*rand(),turn=rand()*TAU;
    for(let k=0;k<5;k++){
      const b=turn+k*TAU/5;
      ctx.fillStyle=k%2?'#fffdf4':'#ece6da';
      ctx.beginPath();
      ctx.ellipse(x+Math.cos(b)*size*.48,y+Math.sin(b)*size*.48,size*.52,size*.36,b,0,TAU);
      ctx.fill();
    }
    ctx.fillStyle='#cdbf8d';ctx.beginPath();ctx.arc(x,y,size*.2,0,TAU);ctx.fill();
  }
}

export function makeLeafAtlas(maps,compact){
  const rand=randomSequence(28133);
  const atlas=paintSurface(4*S,4*S,ctx=>{
    for(const [row,name] of leafSources.entries()){
      const image=sprig(maps[name].image,name==='aspen');
      for(let col=0;col<4;col++){
        ctx.save();
        ctx.translate(col*S,row*S);
        ctx.beginPath();ctx.rect(5,5,S-10,S-10);ctx.clip();
        if(row===3&&col===1)scales(ctx,rand);
        else if(row===3&&col===3)blossom(ctx,rand);
        else if(row===0&&col===3)tassels(ctx,rand);
        else mass(ctx,image,col,rand);
        ctx.restore();
      }
    }
  },compact?.5:1);
  // Only the atlas is sampled by the scene. The source images are no longer
  // needed after the canvas has copied their pixels.
  for(const name of leafSources){
    maps[name].dispose();
    delete maps[name];
  }
  // A card may sit one tile to the right of its cell: the texel is the same
  // and the shader knows the plant as one that is bare in winter.
  atlas.wrapS=RepeatWrapping;
  cutout=greyCell(atlas.image,1,0);
  leaves=null;
  return leafAtlas=breeze.twigs.value=atlas;
}

let leafAtlas=null,leaves=null,cutout=null;
// `twigs` is the sheet of bare crowns in winter (seasons.js). In summer it
// points at the leaf atlas, so that nothing else is uploaded. The light map of
// the street lamps comes from weather-surfaces.js.
export const breeze={value:0,direction:{value:new Vector2(.87,.41)},bare:{value:0},snow:{value:0},twigs:{value:null},
  night:{value:0},lamps:{value:null}};

// Snow under a street lamp is bright. A plant standing in it takes the same
// light, or it turns into a blue or black cutout after sunset.
export const lampOnPlants={
  uniforms:{ridgeLight,plantSnow:breeze.snow,plantNight:breeze.night,plantLamps:breeze.lamps},
  head:ridgeGlow+'uniform float plantSnow,plantNight;\nuniform sampler2D plantLamps;\n'+readLampAtlas('plantSpread','plantLamps'),
  light:`
    if(plantSnow>.02&&plantNight>.001){
      vec3 plantAt=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
      if(ridgeLight[0].y>0.)reflectedLight.indirectDiffuse+=diffuseColor.rgb*ridgeGlow(plantAt)*.8;
      vec4 pool=plantSpread(plantAt.xz);
      reflectedLight.indirectDiffuse+=diffuseColor.rgb*plantNight*(vec3(1.,.644,.325)*(pool.r*.935*(1.-smoothstep(7.,21.,plantAt.y))+pool.a)
        +vec3(1.,.691,.4)*pool.g*.89+vec3(.82,.93,1.)*pool.b*(1.3-1.18*smoothstep(-13.1,-11.2,plantAt.y)));
    }`
};

// A round-leaved cluster without its own hue, for the vertex-tinted shrub
// and orchard panels of the outer streets.
function greyCell(atlas,row,col){
  const n=256,canvas=document.createElement('canvas'),size=atlas.width/4;
  canvas.width=canvas.height=n;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(atlas,col*size,row*size,size,size,0,0,n,n);
  const data=ctx.getImageData(0,0,n,n),p=data.data;
  let total=0,count=0;
  for(let i=0;i<p.length;i+=4)if(p[i+3]>128){total+=p[i]*.3+p[i+1]*.59+p[i+2]*.11;count++;}
  const mean=total/Math.max(1,count);
  for(let i=0;i<p.length;i+=4){
    const light=Math.min(1.5,((p[i]*.3+p[i+1]*.59+p[i+2]*.11)/mean)**.85);
    p[i]=Math.min(255,154*light);p[i+1]=Math.min(255,160*light);p[i+2]=Math.min(255,118*light);
  }
  ctx.putImageData(data,0,0);
  return canvas;
}
export const leafCutout=()=>cutout;
export const leafSheet=()=>leafAtlas;

// Fixed phone foliage stores the two texture coordinates in the spare
// byte of its normal. The first short starts at 256, above every ordinary
// leaf coordinate. Decode the same atlas corner for the sun and the wind.
const leafUV=`
  #include <uv_vertex>
  if(uv.x>=256.){
    vec2 corner=vec2(mod(uv.y,32.),mod(floor(uv.y/32.),8.));
    vMapUv=(floor(corner*.5)*250.+6.+238.*mod(corner,2.))/1000.;
  }
`;
const leafNormal=`
  #include <beginnormal_vertex>
  if(uv.x>=256.)objectNormal=(vec3(floor(uv.x/256.),mod(uv.x,256.),floor(uv.y/256.))-128.)/127.;
`;

// One material for every crown, shrub and climber. Normals point out of the
// crown so its clusters share a continuous light field.
export function leafMaterial(){
  if(leaves||!leafAtlas)return leaves;
  leaves=new MeshLambertMaterial({map:leafAtlas,vertexColors:true,transparent:false,alphaTest:.296,alphaToCoverage:true,side:DoubleSide});
  const phone=regional();
  if(phone)leaves.userData.leafAtlas=true;
  leaves.onBeforeCompile=shader=>{
    if(phone)shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',leafUV)
      .replace('#include <beginnormal_vertex>',leafNormal);
    autumnLeaves(shader,'vMapUv.x>=1.&&vMapUv.x<3.&&vMapUv.y>.25','(2.-floor(vMapUv.y*4.))*.14');
    shader.uniforms.breeze=breeze;
    shader.uniforms.bearing=breeze.direction;
    shader.uniforms.bare=breeze.bare;
    // Vertex displacement fades toward the foot of each cell.
    shader.vertexShader='uniform float breeze; uniform vec2 bearing;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float weight=fract(${phone?'vMapUv':'uv'}.y*4.);
      float wave=sin(breeze*1.63+position.x*.57+position.z*.46)
        +.3*sin(3.71*breeze+position.y*4.85+1.93*position.x);
      transformed.xz+=.04*bearing*wave*weight*weight;
    `);
    // Leaves pass and scatter skylight: the shaded side of a crown is
    // about half as bright as its sunlit side, not black.
    shader.uniforms.twigs=breeze.twigs;
    Object.assign(shader.uniforms,lampOnPlants.uniforms);
    shader.fragmentShader='uniform float bare;\nuniform sampler2D twigs;\n'+lampOnPlants.head+shader.fragmentShader
      .replace('#include <normal_fragment_begin>',`#include <normal_fragment_begin>
        normal *= faceDirection;
        if(ridgeLight[0].y>0.&&shoots<.5){
          // Evergreens catch snow on their tips. The deciduous forms
          // below use the shared bare branch texture instead.
          float leaf=dot(sampledDiffuseColor.rgb,vec3(.3,.6,.1));
          float up=inverseTransformDirection(normal,viewMatrix).y;
          float cover=smoothstep(.02,.23,leaf+.085*up+.045*fract(vMapUv.y*4.));
          settled=.46+.53*cover;
          diffuseColor.rgb=mix(vec3(.026,.045,.066),vec3(.78,.86,.98),.13+.84*cover);
        }else if(bare>.5&&shoots<.5){
          // Whatever keeps its leaves is darker and duller through the winter.
          float leaf=dot(diffuseColor.rgb,vec3(.3,.6,.1));
          diffuseColor.rgb=mix(diffuseColor.rgb,leaf*vec3(.84,.98,.86),.5)*.82;
          // Snow lodges on its upper sprays. It lies in pads on the outer
          // leaves, which the atlas paints lightest, and has slid off here and
          // there. The leaves between show dark, under a breath of frost.
          if(plantSnow>.02){
            vec3 at=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
            float lift=inverseTransformDirection(normal,viewMatrix).y;
            float outer=smoothstep(.035,.16,dot(sampledDiffuseColor.rgb,vec3(.3,.6,.1)));
            float slid=sin(at.x*2.3+1.7*sin(at.y*1.9))*sin(at.z*2.6+1.9*sin(at.x*1.4+at.y*3.1));
            float pad=.75*outer+.7*fract(vMapUv.y*4.)+.24*lift+.35*slid;
            // In a thaw the pads shrink to the topmost leaves.
            float hold=1.82-.78*min(1.,1.35*plantSnow);
            settled=.94*smoothstep(-.3,.4,lift)*smoothstep(hold,hold+.46,pad);
            diffuseColor.rgb=mix(diffuseColor.rgb*(1.-.2*plantSnow),vec3(.4,.44,.45),.13*plantSnow);
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.8,.85,.92)*(.66+.34*outer),settled);
          }
        }`)
      .replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
        reflectedLight.indirectDiffuse*=1.9-.9*max(settled,shoots);
        #if NUM_DIR_LIGHTS > 0
        {
          // A leaf passes about a third of the sunlight that strikes it,
          // yellower than it reflects. Seen against the sun the thin rim
          // of a crown glows while its core stays in shade.
          float against=max(0.,dot(-geometryViewDir,directionalLights[0].direction));
          float rim=1.-abs(dot(normal,geometryViewDir));
          float through=against*against*against*(.3+.7*rim*rim)*(1.-plantSnow)*(1.-shoots);
          reflectedLight.directDiffuse+=directionalLights[0].color*diffuseColor.rgb*vec3(.62,.6,.2)*through;
        }
        #endif
        `+lampOnPlants.light)
      // A card seen edge-on is a smeared streak of texture: let it thin out.
      .replace('#include <alphatest_fragment>',`
        // In winter a card either keeps its leaves, or is gone, or shows bare
        // shoots that rise from the same foot. Blossom, in the last cell of
        // the sheet, goes in any case.
        float shoots=0.,settled=0.,closed=1.;
        if(bare>.5){
          float form=floor(vMapUv.x);
          vec2 cell=vec2(vMapUv.x-form,vMapUv.y),spray=(fract(cell*4.)-.024)/.952;
          if(form==1.||cell.x>.75&&cell.y<.25)discard;
          if(form==2.){
            shoots=1.;
            float ink=1.;
            if(cell.x>.75&&cell.y>.75){
              // Birch and willow shoots hang from the foot of the card, thin
              // and each of its own length. They never get finer than a pixel.
              float strand=(spray.x-.5)*8./(.4+.6*smoothstep(0.,.6,spray.y))+.3*sin(spray.y*6.);
              float at=floor(strand+.5),reach=.55+.45*fract(sin(at*12.7+4.1)*437.5);
              float fine=fwidth(strand),slim=max(.07,.6*fine);
              diffuseColor.a=(1.-smoothstep(.6*slim,1.3*slim,abs(strand-at)))*step(spray.y,reach)*step(abs(at),3.5);
              settled=.42*(1.-spray.y);
              ink=.78;
            }else{
              // Every other spray takes the shared bare crown. Shoots rise: a
              // card that lies foot up over the dome of a shrub is turned round.
              vec3 lie=vec3(vMapUv,-dot(vViewPosition,viewMatrix[1].xyz)),dx=dFdx(lie),dy=dFdy(lie);
              if((dy.z*dx.x-dx.z*dy.x)*(dx.x*dy.y-dy.x*dx.y)<0.)spray.y=1.-spray.y;
              vec4 wood=texture2D(twigs,spray);
              diffuseColor.a=wood.a;
              closed=mix(.5,1.,smoothstep(.4,.95,wood.a));
              settled=.07+.8*(1.-smoothstep(.25,.75,texture2D(twigs,spray+vec2(0.,.012)).a));
              ink=.18+1.9*dot(wood.rgb,vec3(.3,.6,.1));
            }
            diffuseColor.rgb=mix(vec3(.3,.235,.18)*ink*(.62+.5*min(1.,dot(vColor.rgb,vec3(.3,.6,.1)))),
              vec3(.84,.88,.94),min(.92,settled*plantSnow*1.25));
          }else if(form>2.5){
            // Ivy on a bank sinks into the snow. Some leaves still stand out.
            float poke=.5+.5*sin(spray.x*12.+3.*sin(spray.y*7.))*sin(spray.y*11.+2.*sin(spray.x*8.));
            diffuseColor.a*=step(1.12*plantSnow,poke+.35*smoothstep(.03,.16,dot(sampledDiffuseColor.rgb,vec3(.3,.6,.1))));
          }
        }
        vec3 facet=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition)));
        // Loose birch shoots (last cell of the top row) smear sooner.
        float loose=step(.75,fract(vMapUv.x))*step(.75,vMapUv.y)*.17;
        diffuseColor.a*=smoothstep(.09+loose,.3+loose,abs(dot(facet,normalize(vViewPosition))));
        #include <alphatest_fragment>
        // Fine twigs let the light through where the sheet blurs them into one.
        // Below a half the alpha would read as the mirror of a wet road.
        #ifdef ALPHA_TO_COVERAGE
          diffuseColor.a*=closed;
        #endif`);
  };
  return leaves;
}

// The sun's shadow pass draws every cutout from its plain sheet. A card that is
// gone or bare in winter casts the shadow of its twigs, not of its leaves.
export function leafShadow(renderer,object,camera,shadowCamera,geometry,depth){
  if(depth.userData.leafless)return;
  depth.userData.leafless=true;
  depth.onBeforeCompile=shader=>{
    if(regional())shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',leafUV);
    shader.uniforms.bare=breeze.bare;
    shader.uniforms.twigs=breeze.twigs;
    shader.fragmentShader='uniform float bare;\nuniform sampler2D twigs;\n'+shader.fragmentShader
      .replace('#include <alphatest_fragment>',`
        if(bare>.5){
          float form=floor(vMapUv.x);
          vec2 cell=vec2(vMapUv.x-form,vMapUv.y);
          if(form==1.||cell.x>.75&&cell.y<.25)discard;
          if(form>1.5)diffuseColor.a=texture2D(twigs,(fract(cell*4.)-.024)/.952).a;
        }
        #include <alphatest_fragment>`);
  };
}

// The cutouts are a saturated studio green. Summer crowns in the street
// photographs are greyer and more olive, also in full sun.
const grade=c=>[c[0]*1.3,c[1]*.84,c[2]*1.85];
const scale=(v,s)=>[v[0]*s,v[1]*s,v[2]*s];
const sum=(a,b,s=1)=>[a[0]+b[0]*s,a[1]+b[1]*s,a[2]+b[2]*s];
// Horizontal tangent of a direction, defined also straight up.
const tangent=n=>Math.hypot(n[0],n[2])<1e-4?[1,0,0]:unit([n[2],0,-n[0]]);

// One atlas card around its centre. `up` is the direction in which the
// leaves sway: the wind shader holds the foot of every cell still.
// seasonal: 0 keeps its leaves in winter, 1 is gone, 2 stands as bare shoots,
// 3 is ivy on the ground, which the snow covers.
// The cards of a tree follow its kind.
let habitInWinter=0;
function card(batch,centre,side,up,w,h,cell,normal,colour,mirror,seasonal=habitInWinter,soil){
  const col=cell%4,row=cell>>2,pad=.006;
  let u0=col*.25+pad+seasonal,u1=col*.25+.25-pad+seasonal;
  if(mirror)[u0,u1]=[u1,u0];
  const v0=.75-row*.25+pad,v1=1-row*.25-pad;
  const left=-w/2,down=-h/2;
  const l=[centre[0]+side[0]*left+up[0]*down,centre[1]+side[1]*left+up[1]*down,centre[2]+side[2]*left+up[2]*down];
  const r=sum(l,side,w),a=sum(r,up,h),d=sum(l,up,h);
  if(soil){
    l[1]=Math.min(l[1],soil(l[0],l[2]).height-.12);
    r[1]=Math.min(r[1],soil(r[0],r[2]).height-.12);
  }
  batch.quad('leaves',l,r,a,d,0xffffff,[u0,v0,u1,v0,u1,v1,u0,v1],
    [normal(l),normal(r),normal(a),normal(d)],[colour(l),colour(r),colour(a),colour(d)]);
}

// Crown outline from the lowest branch (t = 0) to the tip, as a fraction of
// the half width. `under` is the flat of the base and `pow` rounds the top.
const outline=(f,t)=>t<f.belly
  ?f.under+(1-f.under)*(f.flare?(t/f.belly)**f.flare:Math.sqrt(Math.max(0,1-((f.belly-t)/f.belly)**2)))
  :Math.max(0,1-((t-f.belly)/(1-f.belly))**f.pow)**(1/f.pow);

// row: atlas leaf type. tint multiplies the painted leaf. clear: bare stem
// as a fraction of the height (derived from the height when absent).
// airy: 0 closed crown … 1 open. droop: hanging outer sprays.
const broad={row:1,tint:[1.02,1.05,.82],belly:.42,pow:2.1,under:.42,lobe:1,airy:.1,droop:0,
  bark:[.9,.84,.8],girth:.018,limbs:4,crook:1};
export const forms={
  lime:{...broad,tint:[.98,1.07,.78],belly:.38,pow:2.3,under:.5},
  globeMaple:{...broad,row:0,tint:[.95,1.14,.74],clear:.51,girth:.0145,limbs:6,crook:.22,bark:[1.2,1.1,.89]},
  catalpa:{...broad,row:2,tint:[1.32,1.56,.79],clear:.746,girth:.01,limbs:4,crook:.06},
  whiteWillow:{...broad,row:0,tint:[1.5,1.46,2.38],belly:.53,pow:1.92,under:.19,clear:.19,
    lobe:.71,airy:.45,droop:.45,girth:.018,crook:1.36,limbs:6},
  gateLime:{...broad,tint:[.9,1.02,.72],belly:.4,pow:2.4,under:.55,clear:.27,girth:.03},
  chestnut:{...broad,row:2,tint:[1.02,1.2,.86],belly:.42,pow:2.8,under:.6,lobe:1.14,airy:0,girth:.024,bark:[.8,.74,.7]},
  // Alone at a lane mouth. Its underside rises from the trunk to the rim
  // (Dobrava 001, 014 and 016).
  laneChestnut:{...broad,row:2,tint:[1.02,1.2,.86],belly:.5,pow:2.3,under:.14,clear:.285,lobe:1,airy:.04,girth:.03,bark:[.8,.74,.7]},
  oak:{...broad,row:2,tint:[.8,.95,.72],belly:.5,pow:2.5,under:.48,lobe:1.08,girth:.022,crook:1.6,bark:[.82,.77,.72]},
  // Street planes: pale flaking bole, bare to well above the shelter roofs, and a
  // broad closed head (Centar 011, Centar3-square 025, Centar3-road 006 and 009).
  plane:{...broad,row:2,roots:0,tint:[.9,1.1,.8],belly:.44,pow:2.5,under:.52,lobe:1,airy:.2,clear:.34,girth:.024,limbs:5,crook:1.1,bark:[1.38,1.46,1.55],flaking:true},
  maple:{...broad,row:2,tint:[.92,1.1,.66],belly:.45,pow:2.2,under:.5},
  ash:{...broad,row:0,tint:[1.14,1.18,.96],belly:.5,pow:1.9,under:.36,airy:.42,lobe:.94},
  walnut:{...broad,row:0,tint:[1.32,1.34,.94],belly:.5,pow:2.6,under:.5,airy:.3,lobe:1.1,girth:.022,bark:[1.05,1.0,.98]},
  robinia:{...broad,row:0,tint:[1.28,1.36,1.02],belly:.55,pow:1.8,under:.3,airy:.55,lobe:.9,crook:1.8,bark:[.74,.68,.62]},
  // Birches are grown bough by bough (birchCrown). `fall` is the length of
  // the hanging shoots as a fraction of the height.
  birch:{...broad,tint:[1,1,1],belly:.36,pow:1.5,under:.42,lobe:.8,fall:.145,foot:.13,limbs:0,
    bark:[4,4.65,6.5],girth:.014,crook:.6},
  // Pruned street trees have a higher clear stem and fissured older bark.
  roadBirch:{...broad,tint:[1.04,1.02,.98],belly:.42,pow:1.7,under:.5,lobe:.76,clear:.25,fall:.16,foot:.2,limbs:0,
    bark:[3.25,3.8,5.5],girth:.0155,crook:.71},
  weepingBirch:{...broad,tint:[.95,.97,.95],belly:.46,pow:1.7,under:.45,lobe:.84,fall:.165,foot:.12,limbs:0,
    bark:[4,4.65,6.5],girth:.014,crook:.6},
  // Old garden birches: olive curtains that hang almost to the lawn from
  // heavy arched boughs. The stem is black and fissured to above head height
  // and white higher up (Leskovara 015, 036–040, 046). `low` is where the
  // shoots end over the grass and `limb` the thickness of the boughs.
  gardenBirch:{...broad,tint:[.78,.77,.68],belly:.55,pow:2.1,under:.72,lobe:.84,clear:.2,fall:.25,foot:.25,limbs:0,hang:1,low:1.1,limb:1.8,
    bark:[3.0,3.4,4.7],girth:.0165,crook:.6},
  // A full-crowned lawn birch on a dark, furrowed stem. Its short grey-green
  // shoots hang in loose bunches to just above head height (Kolarija bend).
  lawnBirch:{...broad,tint:[1.02,.96,.86],belly:.33,pow:1.55,under:.78,lobe:.9,clear:.16,fall:.185,foot:.28,limbs:0,low:1.75,
    bark:[1.7,1.75,2.05],girth:.0175,crook:.6},
  // Old lawn birches with curtains of long plumb shoots that end about two
  // metres above the grass (Centar2 009, 017, 021 and 054, Gaj-r2 038).
  curtainBirch:{...broad,tint:[.74,.8,.84],belly:.36,pow:1.75,under:.8,lobe:.84,clear:.17,fall:.215,foot:.2,limbs:0,hang:1,
    bark:[2.7,3.1,4.4],girth:.017,crook:.8},
  // Full park birches on Kunovićeva: broad oval heads of many short shoots,
  // closed over a dark foot (Centar2 009, 017 and 020). `dense` multiplies
  // the number of boughs.
  parkBirch:{...broad,tint:[.96,1,.94],belly:.4,pow:2.0,under:.6,lobe:.84,clear:.15,fall:.098,dense:2.3,foot:.2,limbs:0,low:1.8,
    bark:[2.0,2.25,2.9],girth:.0165,crook:.7},
  // The clump by the KIKO corner hangs in fuller, shorter bunches than the
  // curtain birches (Gaj-r2 033).
  bunchBirch:{...broad,tint:[.8,.88,.86],belly:.38,pow:2.0,under:.8,lobe:.84,clear:.15,fall:.125,dense:2,foot:.2,limbs:0,low:1.4,
    bark:[2.4,2.7,3.6],girth:.017,crook:.8},
  // The birch by the notice board: black plated bark to above head height,
  // then white with long black fissures (Centar 009).
  platedBirch:{...broad,tint:[.96,.98,.94],belly:.38,pow:1.7,under:.55,lobe:.82,fall:.12,dense:1.4,foot:.17,limbs:0,plates:3.4,
    bark:[3.5,3.7,4.3],girth:.0142,crook:.6},
  willow:{...broad,row:0,tint:[1.5,1.5,.92],belly:.55,pow:2.3,under:.5,airy:.3,droop:1.25,girth:.024,crook:1.5},
  // Park willows by the Rudarska gate, pale and hung almost to the lawn
  // (Centar2 009, 018, 020).
  parkWillow:{...broad,tint:[1.06,1.02,.84],belly:.52,pow:2.3,under:.62,lobe:.8,clear:.34,fall:.24,girth:.034,crook:1.3},
  poplar:{...broad,tint:[.9,1.0,.7],belly:.34,pow:1.4,under:.5,clear:.1,airy:.15,lobe:.8,limbs:2,crook:.3},
  // Upright Lombardy poplar, closed from the grass to a blunt top.
  lombardy:{...broad,tint:[.9,1.0,.7],belly:.36,pow:1.9,under:.7,clear:.02,airy:.08,lobe:1.08,cap:88,limbs:0,crook:.2},
  alder:{...broad,tint:[.82,.94,.68],belly:.36,pow:1.5,under:.4,airy:.3,lobe:.86,crook:.6},
  // Low, round garden fruit trees branch at shoulder height.
  fruit:{...broad,tint:[1.0,1.08,.7],belly:.5,pow:2.6,under:.5,stem:1.15,lobe:.86,limbs:3,crook:1.8,bark:[.74,.68,.64]},
  // Many-stemmed shrubs left to grow, in leaf almost to the lawn (Leskovara 087).
  gardenBush:{...broad,tint:[1.0,1.08,.7],belly:.52,pow:2.2,under:.55,clear:.09,lobe:.8,girth:.012,limbs:4,crook:1.8,bark:[.74,.68,.64]},
  apple:{...broad,tint:[.96,1.06,.72],belly:.5,pow:2.8,under:.55,stem:1.2,lobe:.86,limbs:3,crook:2,bark:[.74,.68,.64]},
  cherry:{...broad,tint:[.9,1.0,.62],belly:.45,pow:2.2,under:.45,stem:1.5,lobe:.9,limbs:3,bark:[.86,.6,.55]},
  plum:{...broad,tint:[1.0,1.06,.7],belly:.48,pow:2.3,under:.45,stem:1.25,lobe:.84,airy:.2,limbs:3,crook:1.6,bark:[.7,.64,.62]},
  // Purple-leaved cherry plum, almost black against the light.
  purplePlum:{...broad,row:2,tint:[.72,.23,1.1],belly:.48,pow:2.3,under:.45,stem:1.3,lobe:.84,airy:.2,limbs:3,bark:[.62,.52,.52]},
  // Older copper maple with a clear stem and an open, spreading head.
  copperMaple:{...broad,row:2,tint:[.8,.36,1.5],belly:.42,pow:2.2,under:.46,clear:.25,lobe:.86,airy:.35,bark:[.7,.62,.6]},
  // Street-side copper maple: pale bole, high open head (Centar3-signs3 005).
  streetMaple:{...broad,row:2,tint:[.8,.36,1.5],belly:.42,pow:2.2,under:.4,clear:.36,lobe:.9,girth:.0155,crook:1.5,bark:[.72,.7,.68],flaking:true},
  // The same tree limbed up over a pavement, with light between the boughs.
  avenueMaple:{...broad,row:2,tint:[.8,.36,1.5],belly:.36,pow:2.2,under:.66,clear:.34,lobe:.78,airy:.8,limbs:5,bark:[1.05,.98,.9]},
  pollard:{...broad,tint:[.94,1.06,.72],belly:.5,pow:2.7,under:.62,clear:.5,lobe:.82,airy:0,girth:.03,limbs:5,crook:.4},
  // Columnar and conical garden conifers stand in leaf to the ground.
  thuja:{...broad,row:3,cell:tile.scales,tint:[.8,.84,.45],belly:.24,pow:1.25,under:.72,clear:.03,lobe:.7,airy:0,limbs:0},
  cypress:{...broad,row:3,cell:tile.scales,tint:[.56,.6,.5],belly:.3,pow:1.5,under:.6,clear:.03,lobe:.68,airy:0,limbs:0},
  juniper:{...broad,row:3,cell:tile.scales,tint:[.68,.78,.62],belly:.3,pow:2,under:.6,clear:.03,lobe:.7,airy:0,limbs:0},
  // Garden conifers with the lower branches sawn off (Leskovara 121).
  limbedCypress:{...broad,row:3,cell:12+tile.spray,tint:[.56,.95,.6],belly:.3,pow:1.5,under:.42,clear:.3,lobe:.7,girth:.022,limbs:3,crook:.3,bark:[.92,.8,.72]},
};
// Layered conifers are grown from whorls, not from the leaf shell.
const whorled={spruce:[.525,.8,.82],blueSpruce:[.55,.84,1.26],fir:[.457,.705,.71]};
// Shrubs: [atlas row, tint, cell, blossom colours, share of lobes in flower].
const shrubs={
  shrub:[1,[.9,1.02,.66]],hazel:[1,[1.0,1.08,.7]],privet:[1,[.7,.86,.56]],
  laurel:[2,[.56,.78,.46]],box:[1,[.6,.78,.48]],
  forsythia:[0,[1.4,1.42,.8],0,[[1.05,.86,.16]],.75],
  lilac:[1,[.86,.98,.66],0,[[.74,.56,.9],[.84,.68,.96]],.5],
  hydrangea:[2,[.8,.98,.62],0,[[.62,.72,1.02],[.98,.64,.84],[.96,.96,.92]],.7],
  rose:[0,[1.06,1.14,.8],0,[[.92,.13,.2],[1.0,.44,.56],[.98,.92,.84]],.55],
  oleander:[0,[1.0,1.12,.84],0,[[1.0,.5,.64],[.98,.96,.94]],.5],
  redShrub:[2,[.6,.2,.26]],
};

export const shrubKinds=shrubs;
export {card as leafCard,grade,tangent};

// A plane sheds its bark in broad flakes, so cream, olive and tan patches lie
// side by side. The grain comes from the most even spot of the shared bark, as
// its grooves and knots do not belong on a plane.
const flakes=[[1.1,1.09,1.04],[.98,.98,.93],[1.05,1.02,.95],[.62,.62,.53],[.8,.71,.58],[1.08,1.07,1.02],[.5,.49,.42]];
function stemTube(batch,f,a,b,r0,r1,color,sides,foot=a[1]){
  if(!f.flaking)return batch.tube(a,b,r0,r1,color,sides,'bark',false);
  const d=sum(b,a,-1),length=Math.hypot(...d),n=scale(d,1/length);
  const u=unit(cross(Math.abs(n[1])>.85?[0,0,1]:[0,1,0],n)),v=cross(n,u);
  const rows=Math.max(1,Math.round(length/(sides>6?.3:.7)));
  // One pass up the patch takes 4.5 m, then it runs back down.
  const along=y=>.8535+.0293*(1-Math.abs(1-Math.abs(y-foot)/4.5%2));
  const ring=j=>{
    const t=j/rows,r=mix(r0,r1,t),c=sum(scale(a,1-t),b,t);
    return Array.from({length:sides},(_,i)=>{
      const angle=i*TAU/sides,out=sum(scale(u,Math.cos(angle)),v,Math.sin(angle));
      // Rings that two lengths of stem share must get the same patches.
      const pick=Math.abs(Math.sin(i*12.9898+Math.round(c[1]*50)*78.233)*43758.5453)%1;
      return {at:sum(c,out,r),out,ink:color.map((q,k)=>q*flakes[Math.floor(pick*flakes.length)][k]),v:along(c[1])};
    });
  };
  for(let j=0,low=ring(0);j<rows;j++){
    const high=ring(j+1);
    for(let i=0;i<sides;i++){
      const k=(i+1)%sides,face=[low[i],low[k],high[k],high[i]];
      const left=.1123+.0137*i/sides,right=.1123+.0137*(i+1)/sides;
      batch.quad('bark',...face.map(p=>p.at),color,[left,face[0].v,right,face[1].v,right,face[2].v,left,face[3].v],
        face.map(p=>p.out),face.map(p=>p.ink));
    }
    low=high;
  }
}

// Whether the tree being grown stands outside the area a phone builds in full.
let sparse=false;
// A trunk leaves its foot at an angle and straightens as it rises.
const leaning=t=>t*(1.4-.4*t);
function trunkOf(batch,rand,base,h,stemTop,girth,f,sides,rich,[east,south]=[0,0]){
  const bend=rand()*TAU,lean=h*.05*f.crook;
  const bx=(rand()-.5)*lean,bz=(rand()-.5)*lean;
  const at=t=>[base[0]+bx*t+east*leaning(t)+Math.sin(t*5.6+bend)*.05*f.crook*Math.min(1,h/7),base[1]+h*t,
    base[2]+bz*t+south*leaning(t)+Math.sin(t*4.7+bend*1.7)*.04*f.crook*Math.min(1,h/7)];
  // Root flare, a near-parallel bole, then the leader into the crown.
  const top=stemTop/h,leader=Math.min(.86,top+(1-top)*.62);
  const rows=sparse?[[0,1.3],[leader,.14]]:batch.lightFoliage?[[0,1.3],[top,.84],[leader,.14]]:[[0,1.95],[.028,1.42],[.07,1.14],[.16,1],[top*.62,.93],[top,.84],
    [mix(top,leader,.5),.5],[leader,.14]];
  for(let j=1;j<rows.length;j++){
    const [t0,r0]=rows[j-1],[t1,r1]=rows[j];
    if(t1<=t0)continue;
    stemTube(batch,f,at(t0),at(t1),girth*r0,girth*r1,f.bark,sides,base[1]);
  }
  if(rich&&girth>.13&&f.roots!==0)for(let k=0;k<5;k++){
    const a=bend+k*TAU/5+(rand()-.5)*.5,reach=girth*(2.3+rand()*1.3);
    const foot=at(.012);
    batch.tube([foot[0]+Math.cos(a)*reach,foot[1]+.2,foot[2]+Math.sin(a)*reach],at(.075),girth*.2,girth*.6,f.bark,5,'bark',false);
  }
  return at;
}

// The grafted avenue trees have a single round crown. Grow whorls of
// small shoots on an ellipsoid, keeping their tips close to the clipped
// outline. An open centre lets the forks show through the leaves from below.
function roundCrown(batch,centre,radius,rise,tone,rand,detail,form,condition){
  const half=rise*.5,phase=rand()*TAU;
  const normal=p=>unit([(p[0]-centre[0])/radius,(p[1]-centre[1])/half+.36,(p[2]-centre[2])/radius]);
  const colour=(p,c)=>scale(c,.63+.55*clamp(.5+(p[1]-centre[1])/rise));
  const sparse=condition==='sparse'||condition==='bare',thin=sparse||condition==='thin';
  const catalpa=form===forms.catalpa;
  const count=Math.round((sparse?.4:1)*(detail?catalpa?48:79:catalpa?31:46)),cell=form.row*4;
  const gap=rand()*TAU;
  for(let i=0;i<count;i++){
    const y=1-2*(i+.22+.56*rand())/count;
    const theta=i*2.399963+phase+(rand()-.5)*.24;
    const ring=Math.sqrt(1-y*y),x=ring*Math.cos(theta),z=ring*Math.sin(theta);
    if(sparse&&(Math.cos(theta-gap)+.8*y>.53||rand()<(condition==='bare'?.966:.37)))continue;
    const out=unit([x,y*radius/half,z]),along=tangent(out),up=unit(cross(out,along));
    const r=(.7+.26*rand())*(1+.086*Math.sin(theta*3-2*y+phase)+.055*Math.cos(theta-y+phase));
    const pos=[centre[0]+radius*x*r,centre[1]+half*y*r,centre[2]+radius*z*r];
    const turn=(rand()-.5)*1.46;
    const side=sum(scale(along,Math.cos(turn)),up,Math.sin(turn));
    const lift=unit(sum(cross(out,side),out,(rand()-.5)*.94));
    const size=(.49+rand()*.34)*Math.sqrt(radius*half)*(detail?1:1.23)*(thin?.86:catalpa?1.31:1);
    const ink=tint(tone,.67+.77*rand());
    const shade=p=>colour(p,ink);
    card(batch,pos,side,lift,size,size,cell+(thin||rand()<.7?tile.open:tile.dense),normal,shade,rand()<.5);
    // Finer radial shoots catch the rim light along the outer silhouette.
    if(i%3===0)card(batch,sum(pos,out,-size*.09),along,unit(sum(up,out,1.73)),size*.76,size*.78,
      cell+tile.open,normal,shade,rand()<.5);
  }
  for(let i=0;i<(sparse?0:thin?4:8);i++){
    const a=phase+i*2.399963,out=[Math.sin(a),0,Math.cos(a)];
    const p=sum(centre,out,radius*.37);
    p[1]+=half*(rand()-.5);
    card(batch,p,tangent(out),[0,1,0],radius*1.35,rise*.80,thin?cell+tile.open:cell,normal,v=>colour(v,scale(tone,.55)),i%2);
  }
}

// White stem with a dark, fissured foot and black lens-shaped marks. The marks
// lie on the flat faces of the stem, so they never cut into its corners.
function birchStem(batch,rand,at,h,girth,f,detail){
  const sides=detail?8:6,dark=f.plates?[.42,.41,.46]:f.limb?[.4,.4,.47]:[.6,.62,.78],foot=Math.min(.285,f.foot*(.8+.6*rand()));
  const rows=[[0,1.9,dark],[.035,1.25,dark],[foot*.7,1.1,f.bark.map((c,i)=>mix(c,dark[i],.88))],
    [foot,1.02,f.bark.map((c,i)=>mix(c,dark[i],f.limb||f.plates?.72:.4))],[.3,.88,f.bark],[.55,.62,f.bark],[.78,.34,f.bark.map(c=>c*.8)],[.95,.06,f.bark.map(c=>c*.45)]];
  for(let j=1;j<rows.length;j++)batch.tube(at(rows[j-1][0]),at(rows[j][0]),girth*rows[j-1][1],girth*rows[j][1],rows[j][2],
    j>5?5:sides,'bark',false);
  const width=t=>{
    const j=rows.findIndex(r=>r[0]>=t),[t0,r0]=rows[j-1],[t1,r1]=rows[j];
    return girth*mix(r0,r1,(t-t0)/(t1-t0));
  };
  for(let k=0;k<(detail>1?64:detail?36:12)*(f.plates??1);k++){
    const t=mix(.03,.52,rand()**1.6),i=Math.floor(rand()*sides);
    const tall=Math.min(f.plates?.26:.16,(.02+.1*rand()**2)*(t<.2?1.5:1)*(f.plates?1.7:1)),r=width(t)*Math.cos(Math.PI/sides)+.006;
    const a=(i+.5)*TAU/sides,out=[Math.cos(a),0,Math.sin(a)],along=[-out[2],0,out[0]];
    const p=sum(at(t),out,r),half=r*Math.tan(Math.PI/sides)*(f.plates?.25+.6*rand():.5+.5*rand()),slip=(rand()-.5)*half*.7;
    batch.quad('bark',sum(p,along,-half),sum(sum(p,along,slip),[0,1,0],-tall),sum(p,along,half),sum(sum(p,along,slip),[0,1,0],tall),
      f.plates?[.24,.23,.26]:[.62,.6,.66],undefined,[out,out,out,out]);
  }
}

// A birch is a tall stem with thin rising boughs. Bunches of fine shoots hang
// from the outer half of each, and the sky shows between the bunches
// (Centar 002 and 009, Trg 002, Centar2 020 and 021).
function birchCrown(batch,rand,f,{h,d,rise,stem,ground,at,axis,tone,girth,phase,wobble,detail,clearance,thin}){
  if(f.foot)birchStem(batch,rand,at,h,girth,f,detail);
  const a=d/2,per=(detail?7:5)+(f.limb?2:0),limb=f.limb??1,wood=f.bark.map(c=>c*(f.limb?.36:f.foot?.27:.7));
  const boughs=Math.round((sparse?.4:1)*(f.dense??1)*clamp(d*rise*(detail?3.1:1.75),detail?42:25,detail>1?266:detail?224:125)/per);
  const sway=f.limb?.26:f.hang?.12:.5;
  const lowest=p=>clearance?.(p[0],p[2])??ground+(f.low??(f.hang?Math.min(2,h*.2):Math.max(Math.min(2.3,h*.24),h*.21))),turn=phase[0];
  for(let j=0;j<boughs;j++){
    const t=clamp(1-(j+.15+.7*rand())/boughs,.03,.97)**.92,theta=turn+j*2.399963+(rand()-.5)*.5;
    const reach=a*outline(f,t)*wobble(theta)*(.74+.34*rand())+.12;
    const value=.8+.42*rand(),shift=(rand()-.5)*.13;
    const ink=[tone[0]*value*(1+shift),tone[1]*value,tone[2]*value*(1-shift)];
    // The bough leaves the stem below its tip, rises and then arches over.
    const climb=Math.min(rise*.17,reach*.9);
    const along=(s,swing=0)=>{
      const c=axis(clamp(t-(1-s)*climb/rise)),dir=theta+swing;
      return [c[0]+Math.cos(dir)*reach*s,c[1]-(s>.7?(s-.7)**2*reach*1.6:0),c[2]+Math.sin(dir)*reach*s];
    };
    if((thin||j%(detail?2:4)===0)&&t<.9)batch.tube(along(0),along(.72),girth*mix(.3,.12,t)*limb,.012*limb,wood,detail?4:3,'bark',false);
    // A failing crown shows its bare boughs (Leskovara 038).
    for(let k=0;k<(thin?t>.75?1:2:per);k++){
      const s=.3+.72*(k+rand())/per,swing=(rand()-.5)*(1.05-.35*s),top=along(s,swing);
      const out=unit([Math.cos(theta+swing)*(.35+s),.2+.6*t,Math.sin(theta+swing)*(.35+s)]);
      const spin=theta+swing+(rand()-.5)*(k%3?1.5:3.1);
      // Leafy sprays stand along the top of the bough, the rest hang from it.
      const standing=f.hang?k===per-1&&(t>.5||j%2===0):k%(detail?3:5)===1||t>.86&&k%3===0;
      const size=Math.min(h*f.fall*(.72+.5*rand())*(1.1-.35*t)*(detail?1:1.2)*(f.hang&&standing?.5:1),Math.max(.55,(top[1]-lowest(top))*1.25));
      const roll=(rand()-.5)*(f.hang&&!standing?.16:.8),cx=Math.cos(spin),cz=Math.sin(spin);
      const up=unit(standing?[out[0]*.7-cz*roll,.62+.5*t,out[2]*.7+cx*roll]:[out[0]*sway*rand()-cz*roll,-1,out[2]*sway*rand()+cx*roll]);
      const side=unit(cross(up,[cx,0,cz]));
      const light=mix(.5,1.06,smooth(.25,1,s))*mix(.76,1.1,t)*(standing?1.05:1);
      const centre=sum(top,up,size*.36),across=size*(.86+.2*rand())*(f.hang&&!standing?.62:1),turned=rand()<.5;
      // A bough too low for the traffic under it carries no shoots there.
      if(clearance&&centre[1]-size*.4<(clearance(centre[0],centre[2])??-1e9))continue;
      card(batch,centre,side,up,across,size,tile.tassel,
        p=>unit([out[0]+(p[0]-centre[0])/size*.8,out[1]+(p[1]-centre[1])/size*.5,out[2]+(p[2]-centre[2])/size*.8]),
        p=>scale(ink,light*(p[1]>centre[1]?1.08:.86)),turned);
    }
  }
}

// Grey willows in leaf from the ground up: a closed oval (Struka5 016) and
// a loose fan of rising limbs, planted in pairs (Struka5 020). Their clusters
// are smaller than those of other crowns, so up to `cap` of them are placed,
// and fine shoots rise out of them all over the outline.
const willowHabits={
  upright:{...forms.whiteWillow,belly:.4,pow:2.6,under:.22,clear:.05,lobe:.56,cap:96,airy:.2,shoots:1.25,droop:0,girth:.02,crook:.6},
  fan:{...forms.whiteWillow,belly:.56,pow:2.2,under:.2,flare:.7,clear:.05,lobe:.5,cap:92,airy:.45,shoots:1.5,droop:0,girth:.013,crook:.8},
};

// Trees planted while drawing houses and gardens are scenery, outside the
// collision survey. Keep their original summer seeds and give them the same
// seasonal switch as the surveyed trees.
const gardenTrees=new WeakMap();
export function collectGardenTrees(scene){
  gardenTrees.set(scene,[]);
}

export function growGardenTrees(scene,summer){
  const garden=gardenTrees.get(scene)??[];
  gardenTrees.delete(scene);
  for(const args of garden)growTree(summer,...args);
  return garden.map(([entry])=>entry);
}

// detail: 0 phone, 1 the wider town on a desktop, 2 beside the square.
// clearance: height the hanging shoots of a birch or park willow end at, or
// nothing where they may hang as low as their kind does.
export function growTree(batch,entry,index,detail,clearance){
  // The trees of the summer group are swapped for their winter frames
  // (winter.js). Any other bare tree keeps its own limbs and shoots.
  habitInWinter=evergreen(entry[4])?0:2;
  try{grow(batch,entry,index,detail,clearance);}
  finally{habitInWinter=0;}
}

function grow(batch,entry,index,detail,clearance){
  const [u,v,h,d,kind,colour,habitCode,tilt=[0,0],ivy]=entry;
  const condition=habitCode==='dense'?undefined:habitCode;
  const [x,z]=site(u,v),ground=treeGround(entry,x,z);
  // A few foreground trees stay connected when the sky shows through
  // their crowns. They still use the phone's reduced leaf count.
  sparse=!built(x,z)&&habitCode!=='dense';
  if(!canPlaceTree(batch.scene,x,z,clamp(h*.035,.22,.52)))return;
  const garden=gardenTrees.get(batch.scene);
  if(garden&&habitInWinter===2){
    garden.push([entry,index,detail,clearance]);
    return;
  }
  if(kind==='pine')return pineCrown(batch,x,ground,z,h,d,colour,index,detail,condition);
  if(kind in whorled)return whorls(batch,x,ground,z,h,d,kind,index,detail,...({slender:[.2,.52],limbed:[.2,1],bare:[.27,.54]}[condition]??[]));
  if(kind in shrubs){
    const [row,hue,cell,flowers,share]=shrubs[kind];
    return mound(batch,x,ground-.05,z,d/2,h,{row,cell,tint:colour??hue,flowers,share,detail,
      rand:randomSequence(9173+index*131),stems:h>1.1});
  }
  const rand=randomSequence(4327+index*127);
  // An open crown shows the sky between smaller clusters. A tall tree of a wood
  // carries such a crown on a slender stem that is bare for a third of its height.
  // Ivy needs a straight one.
  const habit=willowHabits[condition]??forms[kind]??forms.lime,tall=condition==='tall',open=tall||condition==='open';
  const f=open?{...habit,airy:Math.max(.62,habit.airy),lobe:habit.lobe*.74,...(tall&&{clear:.36,girth:habit.girth*.62,low:h*.27}),...(ivy&&{crook:.15})}:habit;
  const golden=condition==='sparse'||condition==='gold';
  const tone=tint(colour??(golden?[3.13,1.65,1.42]:kind==='purplePlum'||f.fall?f.tint:grade(f.tint)),.84+rand()*.3)
    .map((c,n)=>c*(1+(rand()-.5)*(n===1?.06:.2)));
  // Keep a car's height clear beneath street trees. Garden fruit trees and
  // columnar conifers start lower.
  const stem=kind==='globeMaple'?clamp(.16*h+1.41,1.92,2.25):
    f.clear!==undefined?h*f.clear:f.stem?Math.min(f.stem*(.85+.3*rand()),h*.42):clamp(2.5,h*.2,h*.43);
  const a=d/2,rise=h-stem,b=rise/2;
  const base=[x,ground-.28,z];
  const girth=Math.min(.38,h*f.girth);
  const lean=[(rand()-.5)*h*.075,(rand()-.5)*h*.075];
  const at=f.foot?t=>[x+tilt[0]*leaning(t)+lean[0]*t*(1.6-.6*t)+Math.sin(t*5.2+lean[1])*.012*h*t,base[1]+(h+.2)*t,z+tilt[1]*leaning(t)+lean[1]*t*(1.6-.6*t)]:f.limbs||stem>.6?trunkOf(batch,rand,base,h,stem+rise*.12,girth,f,sparse?4:detail?8:6,detail>1,tilt):t=>[x,base[1]+h*t,z];
  const centre=at((stem+b)/h);
  centre[1]=ground+stem+b;
  const phase=[rand()*TAU,rand()*TAU];
  const wobble=theta=>1+(.13*Math.sin(theta*2+phase[0])+.08*Math.sin(theta*3+phase[1]));
  // The crown follows the lean of its stem.
  const axis=t=>{const p=at((stem+rise*t*.9)/h);return [mix(centre[0],p[0],.8),ground+stem+rise*t,mix(centre[2],p[2],.8)];};
  if(f.cell===tile.scales)return column(batch,rand,f,{x,z,h,d,ground,tone,phase,wobble,detail});
  if(f.fall)return birchCrown(batch,rand,f,{h,d,rise,stem,ground,at,axis,tone,girth,phase,wobble,detail,clearance,thin:condition==='thin'});
  // In recovery use fewer, broader clusters on the same trunk and crown.
  // Outside the area a phone builds in full, a crown is a few broad
  // clusters on the same trunk.
  const light=batch.lightFoliage,far=sparse;
  const size=clamp(.33*d*(f.cap&&!detail?.8:f.lobe),1.05,3.1)*(far?2.4:light?1.55:detail?1:1.1);
  const lobes=Math.round(clamp(1.46*Math.PI*d*rise/size**2,far?3:light?6:10,far?6:light?18:detail?f.cap??52:44));
  // The needle row has no open cluster: its second cell is the cypress scale.
  const cellOf=()=>f.cell??(f.row===3?12:f.row*4+(rand()<.28+f.airy*.6?tile.open:tile.dense));
  const depth=p=>Math.hypot((p[0]-centre[0])/a,(p[1]-centre[1])/b,(p[2]-centre[2])/a);
  const hull=p=>[(p[0]-centre[0])/(a*a),(p[1]-centre[1])/(b*b),(p[2]-centre[2])/(a*a)];
  const shellOf=(count,reach,span,light,cards)=>{
    for(let j=0;j<count;j++){
      const t=clamp(1-(j+.25+.5*rand())/count,.02,.985);
      const theta=phase[0]+j*2.399963+(rand()-.5)*.6;
      const radius=a*outline(f,t)*wobble(theta)*reach*(.86+.26*rand());
      const mid=axis(t),dir=[Math.cos(theta),0,Math.sin(theta)];
      const core=[mid[0]+dir[0]*radius,mid[1]+(rand()-.5)*size*.3,mid[2]+dir[2]*radius];
      const r=span*(.44-.1*t+.14*rand());
      // Outward through this cluster, flattened like the crown.
      const out=unit([dir[0]*outline(f,t)+.02,(t-.46)*1.5*a/b,dir[2]*outline(f,t)]);
      const along=tangent(out);
      const over=unit(cross(out,along));
      const hueShift=(rand()-.5)*.14,value=light*(f.shoots?.9+.18*rand():.84+.3*rand()),bulge=f.shoots?.24:.62;
      const ink=[tone[0]*value*(1+hueShift),tone[1]*value,tone[2]*value*(1-hueShift)];
      const normal=p=>unit(sum(sum(scale(unit(hull(p)),.62),[p[0]-core[0],p[1]-core[1],p[2]-core[2]],bulge/r),[0,.3,0]));
      const colourAt=p=>{
        const q=depth(p),level=clamp((p[1]-ground-stem)/rise);
        return scale(ink,mix(.4,1.04,smooth(.42,1.08,q))*mix(.74,1.1,level));
      };
      const flip=()=>rand()<.5;
      const turn=(rand()-.5)*.8,c=Math.cos(turn),s=Math.sin(turn);
      // A face on the crown surface, a shingle seen from below and above,
      // and fins that give the cluster a silhouette from the side.
      card(batch,sum(core,out,r*.22),sum(scale(along,c),over,s),unit(sum(sum(scale(over,c),along,-s),out,-.18)),
        2.2*r,2.2*r,cellOf(),normal,colourAt,flip());
      if(cards>1){
        const pitch=.5+.5*rand(),lie=unit(sum(scale(out,pitch),[0,1,0],-(1-pitch)*.55));
        card(batch,sum(core,[0,1,0],r*.26),along,unit(sum(lie,over,.25)),2.3*r,2.1*r,cellOf(),normal,colourAt,flip());
      }
      for(let k=2;k<cards;k++){
        const spin=(k-2)*1.9+rand()*1.2,fin=unit(sum(scale(along,Math.cos(spin)),over,Math.sin(spin)));
        card(batch,core,fin,unit(sum(out,cross(out,fin),.3)),2.1*r,2.1*r,cellOf(),normal,colourAt,flip());
      }
      if(f.droop&&reach>.5&&t<.72&&rand()<f.droop*.6){
        // Pendent outer shoots of the willows hang from the cluster.
        const fall=Math.min((.16+.22*rand())*h*Math.min(1.4,f.droop),core[1]-ground-2.3);
        if(fall>.6){
          const tip=sum(core,out,r*.6);
          card(batch,[tip[0],tip[1]-fall*.42,tip[2]],along,[0,-1,0],Math.max(1,fall*.62),fall,f.row*4+tile.spray,
            p=>unit(sum(out,[0,.4,0])),p=>scale(ink,mix(.62,.98,smooth(.5,1.1,depth(p)))),flip());
        }
      }
    }
  };
  // The dark heart closes the gaps between the outer clusters.
  if(kind==='globeMaple'||kind==='catalpa')roundCrown(batch,centre,a,rise,tone,rand,detail,f,condition);
  else{
    if(f.airy<.5&&!far)shellOf(Math.max(4,Math.round(lobes*(.3-.2*f.airy))),.36,size*1.5,.5,2);
    shellOf(lobes,.72,size,1,light?2:detail>1?4:3);
    // Loose outer sprays break the outline against the sky.
    // The shoots of the first row are painted greener than its clusters.
    const fine=[tone[0]*.73,tone[1]*1.13,tone[2]*.62];
    if(f.shoots)for(let j=0,n=Math.round(lobes*f.shoots*(detail?1:.5));j<n;j++){
      const t=.06+.86*(j+rand())/n,theta=phase[1]+j*2.399963,dir=[Math.cos(theta),0,Math.sin(theta)];
      const mid=axis(t),radius=a*outline(f,t)*wobble(theta)*(.66+.24*rand()),size=(1.35+rand())*clamp(h/12,.7,1.2);
      const lean=1.05-.55*t,sway=(rand()-.5)*1.1,spin=theta+Math.PI*rand();
      const up=unit([dir[0]*lean-dir[2]*sway,.5+.6*t+.5*rand(),dir[2]*lean+dir[0]*sway]);
      const side=unit(cross(up,[Math.cos(spin),0,Math.sin(spin)])),centre=sum(sum(mid,dir,radius),up,size*.34);
      const out=unit([dir[0]*outline(f,t)+.02,(t-.4)*1.4,dir[2]*outline(f,t)]),light=(.62+.3*rand())*mix(.66,1.03,t);
      card(batch,centre,side,up,size*.8,size,tile.tassel,()=>unit(sum(out,[0,.4,0])),
        p=>scale(fine,light*(p[1]>centre[1]?1.06:.8)),rand()<.5);
    }else if(detail)for(let j=0;j<lobes*.55;j++){
      const t=clamp(.08+.9*rand()),theta=rand()*TAU,dir=[Math.cos(theta),0,Math.sin(theta)];
      const radius=a*outline(f,t)*wobble(theta)*(.9+.14*rand()),mid=axis(t),r=size*(.24+.16*rand());
      const out=unit([dir[0]*outline(f,t)+.02,(t-.4)*1.6*a/b,dir[2]*outline(f,t)]);
      const core=[mid[0]+dir[0]*radius,mid[1],mid[2]+dir[2]*radius],value=.9+.3*rand();
      const along=tangent(out),spin=rand()*TAU;
      const side=unit(sum(scale(along,Math.cos(spin)),cross(out,along),Math.sin(spin)));
      card(batch,core,side,unit(sum(out,cross(out,side),.6)),2.4*r,2.4*r,f.cell??f.row*4+(f.row===3?tile.spray:tile.open),
        p=>unit(sum(out,[0,.35,0])),p=>scale(tone,value*mix(.7,1.08,clamp((p[1]-ground-stem)/rise))),rand()<.5);
    }
  }
  if(light)return;
  // Scaffold limbs fork inside the crown and are seen only from beneath.
  const wood=scale(f.bark,.74);
  for(let k=0;k<Math.min(f.limbs,detail?5:3);k++){
    // On grafted stems the forks all emerge from the same head. Where
    // summer dieback reveals them, split each lead into rising twigs.
    if(kind==='globeMaple'){
      const theta=phase[1]+k*TAU/(detail?5:3)+(rand()-.5)*.66;
      const from=at((stem+.22+.14*rand())/h),spread=a*(.56+.31*rand());
      const tip=(turn,r,t)=>[centre[0]+Math.cos(turn)*r,ground+stem+rise*t,centre[2]+Math.sin(turn)*r];
      const mid=tip(theta,.48*spread,.21+.17*rand()),end=tip(theta+.18,spread,.52+.19*rand());
      batch.tube(from,mid,girth*.48,girth*.27,wood,5,'bark',false);
      batch.tube(mid,end,girth*.28,.007,wood,4,'bark',false);
      if(detail||condition){
        const fork=tip(theta-.35,.77*spread,.55+.25*rand());
        batch.tube(mid,fork,.014,.006,wood,4,'bark',false);
        if(condition)for(const p of [end,fork]){
          const angle=theta+(p===end?.14:-.41);
          for(const side of [-1,1]){
            const point=tip(angle+.23*side,a*(.44+.39*rand()),.8+.15*rand());
            batch.tube(p,point,.007,.0017,wood,3,'bark',false);
          }
        }
      }
      continue;
    }
    const theta=phase[1]+k*TAU/f.limbs+(rand()-.5)*.7,t=.34+.4*rand();
    const from=at((stem*(.8+.1*k)+rise*.02)/h),mid=axis(t),reach=a*outline(f,t)*.5;
    const end=[mid[0]+Math.cos(theta)*reach,mid[1],mid[2]+Math.sin(theta)*reach];
    const elbow=[mix(from[0],end[0],.55),mix(from[1],end[1],.4),mix(from[2],end[2],.55)];
    stemTube(batch,f,from,elbow,girth*.46,girth*.26,wood,5);
    stemTube(batch,f,elbow,end,girth*.26,.012,wood,4);
    if(detail){
      const fork=[elbow[0]-Math.sin(theta)*reach*.5,mix(elbow[1],end[1],.8),elbow[2]+Math.cos(theta)*reach*.5];
      stemTube(batch,f,elbow,fork,girth*.18,.01,wood,4);
    }
  }
}

// Mature pines around the square and Gajeva have open boles and spreading
// limbs, with needles concentrated in fans at the ends of the branches.
// A full crown is a younger black pine, broadest near its lowest whorl.
// shape 'low' keeps its boughs from two metres up, the lowest hanging (Leskovara 013, 014).
// shape 'black' is the old Austrian pine of the town: a dense dark crown with
// uneven boughs (Centar3-side 026, Centar3-square 019, Centar3-radic 033).
function pineCrown(batch,x,ground,z,h,d,colour,index,detail,shape){
  const rand=randomSequence(4327+index*127),wild=shape==='black',low=shape==='low',full=wild||low||shape==='full';
  const girth=Math.min(.38,h*.018),radius=d/2;
  const bark=full?[.86,.8,.76]:[1.21,.95,.79];
  const at=trunkOf(batch,rand,[x,ground-.28,z],h,h*.65,girth,{bark,crook:1.35},detail?8:6,detail>1);
  const tone=tint(colour??grade([.668,.838,.65]),.94+.14*rand());
  const phase=rand()*TAU,tiers=full?(detail?13:9):detail?7:6;
  for(let j=0;j<tiers;j++){
    const t=j/(tiers-1),y=mix(wild?.34:low?.21:full?.29:.42,full?.97:.93,t)+(rand()-.5)*.026;
    const count=t>.85?3:full?7:4;
    const spread=radius*(wild?1-.62*t**2.4:full?1.0-.72*t**1.4:.46+.57*Math.sin(Math.PI*(.08+.92*t)));
    let from=at(y);
    for(let k=0;k<count;k++){
      if(wild)from=at(Math.min(.97,y+(rand()-.5)*.17));
      const theta=phase+j*2.399963+(k+(rand()-.5)*.54)*TAU/count;
      const out=[Math.cos(theta),0,Math.sin(theta)],side=[-out[2],0,out[0]];
      const reach=spread*(wild?.4+.68*rand():.64+.29*rand());
      const elbow=sum(sum(from,out,reach*.52),[0,1,0],h*.024);
      const tip=sum(sum(from,out,reach),[0,1,0],h*((low?mix(-.055,.027,smooth(0,.4,t)):.027)+.072*rand()));
      const wood=scale(bark,.77+.18*t),thickness=girth*mix(.36,.14,t);
      // A full crown hides its limbs, so the phone draws each as one tube.
      if(full&&!detail)batch.tube(from,tip,thickness,.01,wood,3,'bark',false);
      else{
        batch.tube(from,elbow,thickness,thickness*.58,wood,5,'bark',false);
        batch.tube(elbow,tip,thickness*.58,.01,wood,4,'bark',false);
      }
      const width=(wild?1.1+.09*d:d)*(wild?.8+.5*rand():full?.15+.06*rand():.25+.08*rand())*mix(1,.74,t);
      const ink=scale(tone,.76+.29*rand()+.12*t);
      const normal=()=>unit(sum([0,1,0],out,.35));
      const shade=p=>scale(ink,mix(.55,1.08,smooth(elbow[1]-.3,tip[1]+.5,p[1])));
      const fan=unit(sum(out,[0,1,0],.52));
      card(batch,sum(tip,out,-width*.30),side,fan,width*1.35,width*1.57,3*4+tile.dense,normal,shade,rand()<.5);
      card(batch,tip,side,[0,1,0],width*1.22,width*1.19,3*4+tile.spray,normal,shade,rand()<.5);
      if(detail){
        const twig=(rand()<.5?-1:1)*width*.36;
        const fork=sum(sum(elbow,side,twig),fan,width*.45);
        card(batch,fork,unit(sum(side,out,.7)),[0,1,0],width*.96,width*.96,3*4+tile.dense,normal,shade,rand()<.5);
      }
    }
  }
}

// Garden spruces have a continuous shaded crown, with fresh upright shoots
// at the ends of the older branches (Matije Gupca 030 and 073).
// limbed: the lowest boughs sawn off above a parked van (Gupca 052).
// limbed is the share of the height cleared of boughs; slim narrows the trunk.
function whorls(batch,x,ground,z,h,d,kind,index,detail,limbed=0,slim=1){
  const rand=randomSequence(4327+index*127);
  const blue=kind==='spruce'&&rand()<.3;
  const tone=tint(grade(blue?whorled.blueSpruce:whorled[kind]),.92+rand()*.23);
  const a=d/2,girth=Math.min(.3,h*.02)*slim,skirt=h*(limbed||clamp(.115+.07*rand()-.15*d/h,.035,.14));
  const lean=(rand()-.5)*h*.03,turn=rand()*TAU;
  const at=t=>[x+lean*t*Math.cos(turn),ground-.28+(h+.28)*t,z+lean*t*Math.sin(turn)];
  batch.tube(at(0),at(.3),girth*1.5,girth*.9,[1.0,.84,.74],detail?7:5,'bark',false);
  batch.tube(at(.3),at(.99),girth*.9,.009,[1.0,.84,.74],5,'bark',false);
  const rise=h-skirt,axis=t=>at(1-(1-t)*rise/(h+.28));
  const taper=(kind==='fir'?1.23:1.5)+.74*rand();
  const profile=t=>a*(1-t**taper)**.9*(.9+.1*smooth(0,.22,t));
  const up=[0,1,0];

  // Offset each face from the trunk and overlap the translucent margins
  // of the needle clusters. Turn successive groups to cover all azimuths.
  const bands=detail?4:3;
  for(let j=0;j<bands;j++){
    const t=(j+.85)/(bands+.72),r=profile(t),stem=axis(t);
    const height=rise*Math.min(1.86/bands,1.98*Math.min(t+skirt/rise,.945-t));
    for(let k=0;k<3;k++){
      const theta=turn+j*1.28+k*TAU/3,dir=[Math.cos(theta),0,Math.sin(theta)];
      const centre=sum(stem,dir,r*.31);
      card(batch,centre,tangent(dir),sum(up,dir,-.22*r/height),r*1.61,height,3*4+tile.dense,
        p=>unit([p[0]-stem[0],.36*r,p[2]-stem[2]]),()=>scale(tone,.52+.29*t),rand()<.5);
    }
  }

  // The weight of older boughs pulls their tips down. Interleave them
  // with rising shoots, staggered in height to avoid horizontal gaps.
  const tiers=Math.round(clamp(h*(detail?1.1:.76),5,detail?15:11));
  const step=rise/(tiers+.5);
  for(let j=0;j<tiers;j++){
    const count=Math.round(clamp(profile((j+.7)/(tiers+.5))*(detail?2.9:1.95),3,detail?7:5));
    for(let k=0;k<count;k++){
      const t=(j+.7+(rand()-.5)*.62)/(tiers+.5);
      const theta=turn+j*2.399963+(k+rand()*.44)*TAU/count;
      const dir=[Math.cos(theta),0,Math.sin(theta)],stem=axis(t);
      const r=profile(t)*(.9+rand()*.1),mature=rand()<.68-.45*t||j===0;
      // The lowest branches reach back to the trunk. Keep their outer
      // ends inside the same footprint by lengthening only the inner half.
      const inset=j===0?.19:0,centre=sum(stem,dir,r*((mature?.67:.6)-inset));
      const width=r*Math.min(mature?1.04:.8,TAU*1.1/count);
      const height=Math.min(step*((mature?1.94:1.56)+.6*rand()),1.9*Math.min(centre[1]-ground,(.99-t)*rise));
      const roll=(rand()-.5)*.58,span=height*(1-Math.abs(roll));
      const spread=(mature?.28:.24)+.2*rand()+2*inset;
      const ink=scale(tone,(mature?.77:.88)+.28*rand()+.13*t);
      const flip=rand()<.5;
      // Sink the cropped side of the spray into the other needles.
      const across=mature?tangent(dir):sum(scale(tangent(dir),.92),dir,flip?-.39:.39);
      const side=sum(across,up,roll*height/width);
      const shoot=sum(up,dir,r*spread*(mature?-1:1)/span);
      card(batch,centre,side,shoot,width,span,3*4+(mature?tile.dense:tile.spray),
        p=>unit([(p[0]-stem[0])/r,.43+.28*t+.85*(p[1]-centre[1])/height,(p[2]-stem[2])/r]),
        p=>scale(ink,1+.74*(p[1]-centre[1])/height),flip);
    }
  }
  for(let k=0;k<2;k++){
    const theta=turn+k*Math.PI/2,dir=[Math.cos(theta),0,Math.sin(theta)];
    const centre=axis(.921-.038*k);
    card(batch,centre,tangent(dir),up,a*(.18+.13*k),rise*.158,3*4+tile.spray,
      ()=>unit(sum(dir,up,.6)),p=>scale(tone,.99+3*(p[1]-centre[1])/rise),k);
  }
}

// Thuja, cypress and juniper are closed columns of upright fans, laid like
// shingles from the ground to a pointed tip (Trg 026, Centar2 017 and 020).
// Every fan is rounded across its width, which gives the column its fine
// vertical ribs in place of lumps.
function column(batch,rand,f,{x,z,h,d,ground,tone,phase,wobble,detail}){
  // A garden conifer has foliage down to the soil and no visible trunk.
  // Seat the crown on the drawn ground. Only its bottom fans follow the
  // crossfall, keeping the top upright even on a steep roadside bank.
  const soil=batch.ground;
  if(soil)ground=Math.min(ground,soil(x,z).height+.025);
  // Knee-high to head-high plants get by with the phone's larger fans.
  if(h<2.6)detail=0;
  const a=d/2,enlarge=detail?1:1.22,tall=clamp(h*.23,.4,1.35)*enlarge,wide=clamp(d*(detail?.36:.44),.3,1.15)*enlarge;
  const rings=Math.max(3,Math.ceil((h-tall*.55)/(tall*(detail?.34:.42))));
  // Distribute a steep downhill fall over the fans. Stretching just the
  // lowest spray to the soil gives it long, vertical streaks.
  const dx=soil?(soil(x+a,z).height-soil(x-a,z).height)/d:0;
  const dz=soil?(soil(x,z+a).height-soil(x,z-a).height)/d:0;
  // A plain inner skin stops the sky and the far side showing through.
  for(let k=0;k<(detail?3:2);k++){
    const turn=phase[0]+k*Math.PI/(detail?3:2),side=[Math.cos(turn),0,Math.sin(turn)],out=[-side[2],0,side[0]];
    card(batch,[x,ground+h*.43,z],side,[0,1,0],d*.74,h*.92,f.cell,p=>unit(sum(sum([0,.3,0],out,.3),[p[0]-x,0,p[2]-z],1/a)),
      ()=>scale(tone,.4),k%2,habitInWinter,soil);
  }
  for(let j=0;j<rings;j++){
    const t=j/(rings-1),y=mix(-.04,h-tall*.96,t),mid=clamp((y+tall*.5)/h),r=a*outline(f,mid)*.94;
    const count=Math.max(3,Math.round(TAU*r/(wide*.62)));
    for(let k=0;k<count;k++){
      const theta=phase[0]+(k+(j%2)*.5+(rand()-.5)*.5)*TAU/count,dir=[Math.cos(theta),0,Math.sin(theta)];
      // A low branch on the downhill side grows out over the slope.
      // Tuck its foot in and spread the drop across overlapping fans.
      const slope=Math.min(0,dx*dir[0]+dz*dir[2]),drop=Math.min(.55,-slope*r/h);
      const reach=(r*mix(1,wobble(theta),.35)*(.9+.14*rand())-.05)*(1-drop*.65*(1-t)**2);
      const low=y+(rand()-.5)*tall*.3;
      // Follow the taper: the head of each fan leans in toward the axis.
      const above=a*outline(f,clamp((low+tall)/h))*.94,lean=clamp((reach-above)/tall,-.12,.8);
      const shear=clamp(dz*dir[0]-dx*dir[2],-.8,.8)*(1-t)*Math.min(1,drop*8);
      const up=unit([-dir[0]*(lean-.1),1,-dir[2]*(lean-.1)]),across=[-dir[2],shear,dir[0]];
      const size=tall*(.86+.28*rand())*(1+drop*(1-t)),w=Math.min(wide*(.86+.3*rand()),reach*1.9+.16);
      const fall=Math.max(slope*reach,-.55*h)*(1-t);
      const foot=[x+dir[0]*reach,ground+Math.min(low,h-size)+fall,z+dir[2]*reach];
      // Snow settles by the slope of the normal. It lies on some fans only.
      const lift=rand()<.3?.42:.05;
      const value=.88+.22*rand(),shift=(rand()-.5)*.08,ink=[tone[0]*value*(1+shift),tone[1]*value,tone[2]*value*(1-shift)];
      card(batch,sum(foot,up,size/2),across,up,w,size,f.cell,
        p=>{const s=((p[0]-foot[0])*across[0]+(p[2]-foot[2])*across[2])/w;return unit(sum([dir[0],lift+.3*lean,dir[2]],across,s*1.3));},
        p=>scale(ink,(p[1]-foot[1]>size*.4?1.16:.66)*mix(.84,1.1,mid)),rand()<.5,habitInWinter,j===0?soil:null);
    }
  }
}

// A shrub is a low dome of the same clusters, standing in leaf to the soil.
// flowers: blossom tints. share: fraction of clusters in flower.
export function mound(batch,x,y,z,radius,h,{row=1,cell,tint:hue=[.9,1.02,.66],flowers,share=0,detail=1,rand,stems=false,deep=radius,seasonal=habitInWinter}={}){
  rand??=randomSequence(Math.round(x*1543+z*977));
  const tone=tint(grade(hue),.86+.26*rand());
  const far=!built(x,z);
  const size=clamp(Math.min(radius,deep,h)*.9,.26,1.5)*(far?1.7:batch.lightFoliage?1.3:1);
  const count=Math.round(clamp(2.3*(radius+deep)*(h+.4*Math.min(radius,deep))/size**2,far?3:4,far?5:batch.lightFoliage?9:detail?24:16));
  const turn=rand()*TAU,centre=[x,y+h*.32,z];
  if(stems)for(let k=0;k<3;k++){
    const a=turn+k*2.1;
    batch.tube([x,y-.1,z],[x+Math.cos(a)*radius*.4,y+h*.55,z+Math.sin(a)*deep*.4],.035,.012,[.62,.55,.48],4,'bark',false);
  }
  for(let j=0;j<count;j++){
    const t=clamp((j+.2+.6*rand())/count,.04,.98),theta=turn+j*2.399963+(rand()-.5)*.5;
    const girdle=Math.sqrt(1-t**2.6),dir=[Math.cos(theta),0,Math.sin(theta)];
    const r=size*(.5+.2*rand())*(1-.2*t);
    const core=[x+dir[0]*Math.max(0,radius*girdle-r*.7),y+Math.max(r*.62,h*t-r*.5),z+dir[2]*Math.max(0,deep*girdle-r*.7)];
    const out=unit([dir[0]*girdle,t*.9+.12,dir[2]*girdle]);
    const along=[-dir[2],0,dir[0]],over=unit(cross(out,along));
    const value=.8+.34*rand(),shift=(rand()-.5)*.12;
    const ink=[tone[0]*value*(1+shift),tone[1]*value,tone[2]*value*(1-shift)];
    const normal=p=>unit(sum(sum(out,[p[0]-core[0],p[1]-core[1],p[2]-core[2]],.5/r),[0,.3,0]));
    const colourAt=p=>scale(ink,mix(.4,1.06,smooth(-.05,.75,(p[1]-y)/h))*
      mix(.55,1,smooth(.2,.95,Math.hypot((p[0]-x)/radius,(p[2]-z)/deep)+(p[1]-y)/h*.6)));
    const piece=cell??row*4+(rand()<.3?tile.open:tile.dense);
    const lean=(rand()-.5)*.7,c=Math.cos(lean),s=Math.sin(lean);
    card(batch,sum(core,out,r*.2),sum(scale(along,c),over,s),unit(sum(sum(scale(over,c),along,-s),out,-.2)),2.2*r,2.2*r,piece,normal,colourAt,rand()<.5,seasonal);
    card(batch,sum(core,[0,1,0],r*.15),tangent(out),
      unit(sum(out,[0,1,0],.8)),2.1*r,2*r,piece,normal,colourAt,rand()<.5,seasonal);
    if(flowers&&rand()<share){
      const bloom=flowers[Math.floor(rand()*flowers.length)],light=.86+.3*rand();
      card(batch,sum(core,out,r*.42),along,over,1.7*r,1.7*r,tile.blossom,
        ()=>unit(sum(out,[0,1,0],.7)),()=>scale(bloom,light),rand()<.5,seasonal);
    }
  }
}
