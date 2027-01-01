import * as T from 'three';
import {clamp,smooth} from './site.js';

// A street photograph holds deeper shade and fuller colour than the filmic
// curve alone. Grade its result about middle grey, in every material and in
// the finishing pass alike, so both rendering paths share one look.
const grade=`
vec3 CustomToneMapping( vec3 color ) {
  vec3 film=ACESFilmicToneMapping(color);
  film=mix(vec3(dot(film,vec3(.2126,.7152,.0722))),film,1.13);
  vec3 tone=sqrt(max(film,0.));
  tone=mix(tone,tone*tone*(3.-2.*tone),.2);
  return tone*tone;
}`;
const stub='vec3 CustomToneMapping( vec3 color ) { return color; }';

// One array shared by reference between every fogged material, built-in or
// custom. [0] is the unit direction to the sun and the clear-air extinction
// per metre. [1] is the forward-scatter gain and the strength of the veil.
const air=new Float32Array(8);
// What the finishing pass needs to know about the weather.
export const lookState={night:0,wet:0};
// Set only while the finishing pass draws the scene into its own buffer,
// where the alpha byte is free to carry the wetness of the road.
export const mirrorStore={value:0};

// Project onto the valley-facing baseline of the greeting (local X -75 to 91).
// Round the ends of the spill and carry it downhill over the visible treetops.
// Keep the castle flash local to its courtyard.
// The uniform stays off for ordinary driving, including winter nights.
// First vector is the greeting. Three pairs hold footprint (x,z,1/r²)
// and linear colour for overlapping flashes, with no new scene lights.
export const ridgeLight={value:new Float32Array(21)};
export const ridgeGlow=`
  uniform vec3 ridgeLight[7];
  vec3 ridgeGlow(vec3 at){
    vec3 d=ridgeLight[0]-at;
    vec2 uv=vec2(.934*d.x-.357*d.z,.357*d.x+.934*d.z);
    float span=smoothstep(-1950.,-600.,ridgeLight[0].z);
    uv.x+=8.*span;
    uv.x-=clamp(uv.x,-79.*span,79.*span);
    uv=(uv+vec2(0.,36.*span))/vec2(71.,91.);
    vec3 glow=vec3(0.);
    for(int i=1;i<7;i+=2){
      vec2 offset=at.xz-ridgeLight[i].xy;
      float w=max(0.,1.-dot(offset,offset)*ridgeLight[i].z);
      glow+=w*w*ridgeLight[i+1];
    }
    return glow+vec3(1.,.51,.115)*exp(-1.65*dot(uv,uv))*smoothstep(20.,75.,d.y);
  }
`;

const parsVertex=`
#ifdef USE_FOG
  varying float vFogDepth;
  varying vec3 vFogRay;
#endif
`;
const vertex=`
#ifdef USE_FOG
  vFogDepth=-mvPosition.z;
  vFogRay=mvPosition.xyz*mat3(viewMatrix);
#endif
`;
// Phones work the same haze out once per vertex. The town's triangles are
// small beside the distances over which air changes, and every pixel is
// spared a square root, an exponential and a division.
const parsVertexLean=parsVertex+`
#ifdef USE_FOG
  uniform highp vec4 fogAir[2];
  varying vec4 vFogAir;
#endif
`;
const vertexLean=vertex+`
#ifdef USE_FOG
  float fogRange=length(vFogRay);
  float fogSunward=max(0.,dot(vFogRay,fogAir[0].xyz)/max(fogRange,.001));
  vFogAir=vec4(1.+fogAir[1].rgb*fogSunward*fogSunward*fogSunward,fogAir[1].w*(1.-exp(-fogAir[0].w*fogRange)));
#endif
`;
const parsFragment=`
#ifdef USE_FOG
  uniform vec3 fogColor;
  uniform vec4 fogAir[2];
  varying float vFogDepth;
  varying vec3 vFogRay;
  #ifdef FOG_EXP2
    uniform float fogDensity;
  #else
    uniform float fogNear;
    uniform float fogFar;
  #endif
  // Haze scatters sunlight forward, so it is brighter and warmer toward the
  // sun. Clear air also veils distance in blue long before any weather does.
  vec3 airLight(vec3 ray,float range){
    float sunward=max(0.,dot(ray,fogAir[0].xyz)/max(range,.001));
    return fogColor*(1.+fogAir[1].rgb*sunward*sunward*sunward);
  }
  vec3 airVeil(vec3 rgb,vec3 lit,float range){
    float veil=fogAir[1].w*(1.-exp(-fogAir[0].w*range));
    return mix(rgb,lit*vec3(.9,.97,1.06),veil);
  }
#endif
`;
const fragment=`
#ifdef USE_FOG
  #ifdef FOG_EXP2
    float fogFactor=1.-exp(-fogDensity*fogDensity*vFogDepth*vFogDepth);
  #else
    float fogFactor=smoothstep(fogNear,fogFar,vFogDepth);
  #endif
  float fogRange=length(vFogRay);
  vec3 fogLit=airLight(vFogRay,fogRange);
  gl_FragColor.rgb=mix(airVeil(gl_FragColor.rgb,fogLit,fogRange),fogLit,fogFactor);
#endif
`;
// Both stages now read the uniform, so they must name the same precision
// even in a shader that lowers its own default.
const parsFragmentLean=parsFragment.replace('uniform vec4 fogAir[2];','uniform highp vec4 fogAir[2];')+`
#ifdef USE_FOG
  varying vec4 vFogAir;
#endif
`;
const fragmentLean=`
#ifdef USE_FOG
  #ifdef FOG_EXP2
    float fogFactor=1.-exp(-fogDensity*fogDensity*vFogDepth*vFogDepth);
  #else
    float fogFactor=smoothstep(fogNear,fogFar,vFogDepth);
  #endif
  vec3 fogLit=fogColor*vFogAir.rgb;
  gl_FragColor.rgb=mix(mix(gl_FragColor.rgb,fogLit*vec3(.9,.97,1.06),vFogAir.a),fogLit,fogFactor);
#endif
`;


// Install the shared tone curve and the directional atmosphere. Call before
// any material is compiled or any custom shader clones the fog uniforms.
export function installAir(renderer,compact=false){
  const chunks=T.ShaderChunk;
  const curves=chunks.tonemapping_pars_fragment;
  if(curves.includes(stub))chunks.tonemapping_pars_fragment=curves.replace(stub,grade);
  renderer.toneMapping=chunks.tonemapping_pars_fragment.includes(grade)?T.CustomToneMapping:T.ACESFilmicToneMapping;
  chunks.fog_pars_vertex=compact?parsVertexLean:parsVertex;
  chunks.fog_vertex=compact?vertexLean:vertex;
  chunks.fog_pars_fragment=compact?parsFragmentLean:parsFragment;
  chunks.fog_fragment=compact?fragmentLean:fragment;
  T.UniformsLib.fog.fogAir={value:air};
  for(const lib of Object.values(T.ShaderLib))if(lib.uniforms?.fogColor)lib.uniforms.fogAir={value:air};
}

export function setAir(w){
  ridgeLight.value.fill(0);
  if(w.greeting)ridgeLight.value.set(w.greeting);
  const {x,y,z,day}=w.solar;
  const length=Math.hypot(x,y,z)||1;
  const open=clamp(1-w.cloud*.8-w.haze*.6-w.rain*.5-w.snow*.5);
  const low=1-smooth(.06,.5,y);
  air[0]=x/length;air[1]=y/length;air[2]=z/length;
  // A visual range of about 35 km in clear summer air and less in winter.
  air[3]=.00011+.00007*(w.winter?1:0);
  const gain=day*open*(.5+.9*low);
  air[4]=gain*1.15;air[5]=gain*(.95-.3*low);air[6]=gain*(.72-.42*low);
  air[7]=.3+.5*day;
  lookState.night=w.solar.night;
  lookState.wet=w.wet;
}
