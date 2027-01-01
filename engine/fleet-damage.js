import {Vector2} from 'three';

const footprint=`
  uniform vec2 fleetAxles;

  vec3 dentCoordinates(vec3 point,vec4 hit) {
    bool side=abs(hit.w)<1.5;
    vec3 delta=point-vec3(hit.x,side?.56:.49,hit.y);
    return side?delta.zyx:delta;
  }

  float dentMask(vec3 point,vec4 hit) {
    vec3 local=dentCoordinates(point,hit);
    vec3 scale=vec3(.39+hit.z*.28,.23+hit.z*.13,.43);
    float radius=length(local/scale);
    float axle=min(abs(point.z-fleetAxles.x),abs(point.z-fleetAxles.y));
    float tyre=(1.0-smoothstep(.27,.40,axle))*(1.0-smoothstep(.41,.64,point.y));
    return (1.0-smoothstep(.10,1.0,radius))*(1.0-tyre);
  }
`;

export function recordDent(slots,x,z,speed,size) {
  const power=Math.min(1,Math.max(.18,(speed-1.55)/7.6));
  const axis=Math.abs(x/size.x)>Math.abs(z/size.z) ? Math.sign(x)||1 : 2*(Math.sign(z)||1);
  const nearby=slots.findIndex(hit=>hit[3]===axis&&Math.hypot(hit[0]-x,hit[1]-z)<.57);
  if(nearby>=0){
    const hit=slots[nearby];
    hit[2]=Math.min(1,Math.max(hit[2],power)+Math.min(hit[2],power)*.19);
    return;
  }
  if(slots.length===2)slots.shift();
  slots.push([x,z,power,axis]);
}

export const emptyDent=[0,0,0,0];

export function damagedVehicleMaterial(base,axles,uniformDents) {
  const material=base.clone();
  const fleetAxles=new Vector2(axles.front,axles.rear);
  const varyings='varying vec3 vDentPoint; varying vec4 vDentA; varying vec4 vDentB;';
  const storage=uniformDents?'uniform':'attribute';
  material.customProgramCacheKey=()=>base.customProgramCacheKey()+'-fleet-dents-'+storage;
  material.onBeforeCompile=(shader,renderer)=>{
    base.onBeforeCompile(shader,renderer);
    shader.uniforms.fleetAxles={value:fleetAxles};
    if(uniformDents){
      shader.uniforms.fleetDentA={value:uniformDents[0]};
      shader.uniforms.fleetDentB={value:uniformDents[1]};
    }
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>',`#include <common>
        ${storage} vec4 fleetDentA;
        ${storage} vec4 fleetDentB;
        ${varyings}
        ${footprint}
        vec3 indentation(vec3 point,vec4 hit) {
          if(hit.z==0.0)return vec3(0.0);
          vec3 local=dentCoordinates(point,hit);
          float force=.16*hit.z*dentMask(point,hit);
          float fold=force*.26*sin(local.x*17.0+local.y*9.0);
          return abs(hit.w)<1.5 ? vec3(-sign(hit.w)*force,fold,0.0) : vec3(0.0,fold,-sign(hit.w)*force);
        }
        vec3 dentNormal(vec3 point,vec4 hit) {
          if(hit.z==0.0)return vec3(0.0);
          vec2 offset=dentCoordinates(point,hit).xy;
          vec2 slope=-offset*vec2(1.7,3.8)*dentMask(point,hit)*hit.z;
          return abs(hit.w)<1.5 ? vec3(0.0,slope.y,slope.x) : vec3(slope,0.0);
        }`)
      .replace('#include <beginnormal_vertex>',`#include <beginnormal_vertex>
        objectNormal+=dentNormal(position,fleetDentA)+dentNormal(position,fleetDentB);`)
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        vDentPoint=position;
        vDentA=fleetDentA;
        vDentB=fleetDentB;
        transformed+=indentation(position,fleetDentA)+indentation(position,fleetDentB);`);
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>',`#include <common>
        ${varyings}
        ${footprint}
        vec2 scrapes(vec3 point,vec4 hit) {
          if(hit.z==0.0)return vec2(0.0);
          vec3 local=dentCoordinates(point,hit);
          float spot=dentMask(point,hit)*hit.z;
          float stroke=local.y*39.0+local.x*5.0+sin(local.x*12.0)*.22;
          float seed=fract(sin(floor(stroke)*72.37+hit.x*21.7+hit.y*9.3)*4378.4);
          float edge=abs(fract(stroke)-.19-seed*.58);
          float streak=(1.0-smoothstep(.016,.095,edge))*smoothstep(.27,.75,seed);
          float limit=.095+.29*seed;
          float lengthMask=1.0-smoothstep(limit*.60,limit,abs(local.x-(seed-.5)*.49));
          return vec2(spot,spot*streak*lengthMask);
        }`)
      .replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
        vec2 scruff=max(scrapes(vDentPoint,vDentA),scrapes(vDentPoint,vDentB));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.075,.067,.059),scruff.x*.56);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.49,.45,.40),scruff.y*.79);
        roughnessFactor=mix(roughnessFactor,.89,scruff.x);`);
  };
  return material;
}
