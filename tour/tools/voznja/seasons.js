import {autumnLeaves,autumnStems} from './autumn.js';
import {breeze,lampOnPlants,leafSheet} from './foliage.js';
import {paintSurface} from './mesh.js';
import {randomSequence} from './site.js';

// Painted plants that drop their leaves carry a second, dormant map, or
// are simply hidden where no woody frame would remain in view. Every
// landscape batch owns its copy of such a material and some are built
// after the weather is known, so the current season is kept here.
const plants=[];
let dormant=false;

function show(material){
  const {summer,winter}=material.userData.seasons;
  if(winter)material.map=dormant?winter:summer;
  else material.visible=!dormant;
}

export function seasonal(material,winter){
  const before=material.onBeforeCompile,key=material.customProgramCacheKey();
  material.onBeforeCompile=function(shader,renderer){
    before.call(this,shader,renderer);
    autumnStems(shader);
  };
  material.customProgramCacheKey=()=>key+'-seasonal';
  return register(material,winter);
}

function register(material,winter){
  material.userData.seasons={summer:material.map,winter};
  plants.push(material);
  show(material);
  return material;
}

export function setSeason(winter){
  dormant=Boolean(winter);
  plants.forEach(show);
  breeze.twigs.value=dormant&&bareTwigs()||leafSheet();
}

// Winter crown of a fruit tree or shrub: scaffold limbs and a haze of twigs.
// Every bare crown shares this sheet. The planting tint multiplies it, so the
// bark is painted against that tint.
let twigs=null;
export function bareTwigs(){
  if(twigs||typeof document==='undefined')return twigs;
  const random=randomSequence(4409);
  return twigs=paintSurface(256,256,ctx=>{
    ctx.lineCap='round';
    // Shoots leave a stem left and right in turn. They spread evenly and never
    // close up into a web.
    const shoot=(x,y,angle,length,width,depth)=>{
      const steps=[3,4,6][depth];
      let side=random()<.5?1:-1;
      ctx.strokeStyle=['#9c7997','#8b6787','#7b5878'][depth];
      for(let i=0;i<steps;i++){
        angle+=(random()-.5)*.26-angle*.05;
        const u=x+Math.sin(angle)*length/steps,v=y-Math.cos(angle)*length/steps;
        ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);
        ctx.lineWidth=Math.max(1.05,width*(1-.6*i/steps));ctx.stroke();
        x=u;y=v;
        if(depth===1||depth&&i){
          side=-side;
          ctx.save();
          shoot(x,y,angle+side*(.45+.45*random()),length*(.62-.07*i)*(.75+.4*random()),width*.5,depth-1);
          ctx.restore();
        }
      }
    };
    for(let i=-2.5;i<3;i++)shoot(128+i*4,238,i*.3+(random()-.5)*.12,150*(1-.035*i*i)*(.88+.24*random()),4.2,2);
  });
}

const dress={
  // Leafless shoots lose the hue of the leaves and carry snow along their
  // upper edges, where the cutout ends.
  twig:`
    float plantTone=dot(texture2D(map,vMapUv).rgb,vec3(.3,.6,.1));
    diffuseColor.rgb=vec3(.3,.235,.18)*(.18+1.9*plantTone);
    float plantEdge=1.-smoothstep(.25,.75,texture2D(map,vMapUv+vec2(0.,.011)).a);
    float plantLodged=.07+.8*plantEdge;`,
  // Tall grasses and reeds stand dry through the winter.
  straw:`
    float plantTone=dot(diffuseColor.rgb,vec3(.3,.6,.1));
    diffuseColor.rgb=vec3(.6,.47,.29)*(.3+1.15*plantTone);
    float plantLodged=.12+.6*smoothstep(.45,1.,vMapUv.y);`,
  evergreen:`
    float plantLodged=smoothstep(-.1,.62,inverseTransformDirection(normal,viewMatrix).y)
      *smoothstep(.0,.16,dot(diffuseColor.rgb,vec3(.3,.6,.1)));`
};

// Snow on a cutout plant. The town's own snow leaves cutouts alone, because
// most of them are wire mesh and lettering.
export function wintered(material,kind){
  const before=material.onBeforeCompile,key=material.customProgramCacheKey();
  material.onBeforeCompile=function(shader,renderer){
    before.call(this,shader,renderer);
    if(kind==='twig')autumnLeaves(shader);
    if(kind==='straw')autumnStems(shader);
    shader.uniforms.plantBare=breeze.bare;
    Object.assign(shader.uniforms,lampOnPlants.uniforms);
    shader.fragmentShader='uniform float plantBare;\n'+lampOnPlants.head+shader.fragmentShader
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        if(plantBare>.5){
          ${dress[kind]}
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.84,.88,.94),min(.92,plantLodged*plantSnow*1.25));
        }`)
      .replace('#include <lights_fragment_end>','#include <lights_fragment_end>\n'+lampOnPlants.light);
  };
  material.customProgramCacheKey=()=>key+'-winter-'+kind;
  return material;
}

// Solid evergreens: the hedges by the bridge, the low clumps by the roundabout.
// They dull in the cold, and frost sits on the lightest tips.
export function frosted(material){
  const before=material.onBeforeCompile,key=material.customProgramCacheKey();
  material.onBeforeCompile=function(shader,renderer){
    before.call(this,shader,renderer);
    shader.uniforms.plantBare=breeze.bare;
    shader.uniforms.plantSnow=breeze.snow;
    shader.fragmentShader='uniform float plantBare,plantSnow;\n'+shader.fragmentShader
      .replace('#include <color_fragment>',`#include <color_fragment>
        if(plantBare>.5){
          float leaf=dot(diffuseColor.rgb,vec3(.3,.6,.1));
          #ifdef USE_MAP
            float tip=smoothstep(.05,.24,dot(sampledDiffuseColor.rgb,vec3(.3,.6,.1)));
          #else
            float tip=smoothstep(.04,.3,leaf);
          #endif
          diffuseColor.rgb=mix(diffuseColor.rgb,leaf*vec3(.86,.96,.84),.55)*.8;
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.66,.71,.77),plantSnow*(.07+.34*tip));
        }`);
  };
  material.customProgramCacheKey=()=>key+'-frosted';
  return material;
}

// Crowns and shrubs that drop their leaves show the shared bare shoots.
export const deciduous=material=>wintered(register(material,bareTwigs()),'twig');
