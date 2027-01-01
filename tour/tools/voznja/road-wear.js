import {gravelTag} from './gravel-edges.js';
import {sealOrigin} from './jug-seal.js';

// These finishes normally take their texture coordinates from world XZ.
// At an open edge put the distances to the two sides in that same pair,
// negative on the road and positive on the grass. The vertex shader restores
// the original texture coordinates. No extra surface or contact triangles.
const tag=16384;
export function edgeUV(a,b,c,d){
  return [a,tag+a,b,tag+b,c,tag+c,d,tag+d];
}

// A flared entrance only wears along the exposed runs of its outline.
// Keep the buried ends clean where they overlap the road or the next patch.
export function patchMargins(...runs){
  const segments=runs.flatMap(run=>run.slice(1).map(([a,b],i)=>{
    const [x,z]=run[i],u=a-x,v=b-z;
    return {x,z,u,v,lengthSq:u*u+v*v};
  }));
  return ([x,,z])=>{
    let nearest=Infinity;
    for(const segment of segments){
      const {u,v,lengthSq}=segment,dx=x-segment.x,dz=z-segment.z;
      const t=Math.max(0,Math.min(1,(dx*u+dz*v)/lengthSq));
      nearest=Math.min(nearest,(dx-t*u)**2+(dz-t*v)**2);
    }
    const d=-Math.sqrt(nearest);
    return [d,tag+d];
  };
}

// Across a full-width face, interpolate each side separately. A single
// zero at all four corners would make the whole lane look like its edge.
export function roadUV(width,next=width,terminal=false){
  const end=terminal?2*tag:tag;
  return [0,tag-width,0,end-next,-next,end,-width,tag];
}

// A course beside a second course only wears on its outside.
export function marginUV(quad,left,right){
  const [a,b,c,d]=quad;
  const from=Math.hypot(d[0]-a[0],d[2]-a[2]),to=Math.hypot(c[0]-b[0],c[2]-b[2]);
  if(left&&right)return roadUV(from,to);
  return left?edgeUV(0,0,-to,-from):edgeUV(-from,-to,0,0);
}

// The outside of a narrow shoulder and the start of the grassy bank
// share this distance, so the loose stone fades on the bank itself.
export const shoulderWear=.068;

// A southern ribbon already uses both coordinates for the seal, repairs
// and wheel paths. Shift station into an unused range, reflecting it for
// corners under an apron. Decode before interpolation so each side of an
// entrance fades independently into the original uninterrupted surface.
// High enough for the longest southern road (Marinci, 5.56 km).
// Allow short overlaps at the start of an untagged ribbon.
const ribbonTag=8192;
export function wornRibbon(uv,right,nextRight,nextLeft,left){
  uv[1]=(right?uv[1]:-uv[1])-ribbonTag;
  uv[3]=(nextRight?uv[3]:-uv[3])-ribbonTag;
  uv[5]=(nextLeft?uv[5]:-uv[5])-ribbonTag;
  uv[7]=(left?uv[7]:-uv[7])-ribbonTag;
}

export function edgeCoordinates(shader,ribbon=false){
  const distances='varying vec4 roadMargins;\n';
  shader.vertexShader=distances+shader.vertexShader.replace('#include <uv_vertex>',`
    #include <uv_vertex>
    roadMargins=vec4(-1.);
    ${ribbon?`if(uv.y<-${ribbonTag/4}.&&abs(uv.x-(${sealOrigin}.))<12.){
      float station=uv.y+${ribbonTag}.;
      float offset=uv.x-(${sealOrigin}.);
      // Only the seal carries station tags. A narrow lane can have an
      // offset below 1.5 m, and a one-sided bus bay can exceed 6 m.
      roadMargins.xy=min(vec2(0.),vec2(offset,-offset)*2.)+(station<0.?-.32:0.);
      #ifdef USE_MAP
        vMapUv=(mapTransform*vec3(uv.x,abs(station),1.)).xy;
      #endif
      #ifdef USE_NORMALMAP
        vNormalMapUv=(normalMapTransform*vec3(uv.x,abs(station),1.)).xy;
      #endif
    }else ` : ''}if(uv.y>${tag-128}.){
      bool terminal=uv.y>${2*tag-128}.;
      roadMargins.xyz=vec3(uv.x,uv.y-(terminal?${2*tag}.:${tag}.),terminal?.065:-1.6);
      #ifdef TOWN_GRAVEL
      if(uv.y>=${gravelTag}.){
        vec2 pair=uv-vec2(0.,${gravelTag}.);
        roadMargins=vec4(mod(pair,2048.),floor(pair/2048.))*.01;
      }
      #endif
      #ifdef USE_MAP
        vMapUv=(mapTransform*vec3(position.xz,1.)).xy;
      #endif
      #ifdef USE_BUMPMAP
        vBumpMapUv=(bumpMapTransform*vec3(position.xz,1.)).xy;
      #endif
      #ifdef USE_NORMALMAP
        vNormalMapUv=(normalMapTransform*vec3(position.xz,1.)).xy;
      #endif
    }
  `);
  shader.fragmentShader=distances+shader.fragmentShader;
}

// The same patches of worn soil, scattered stone and small tufts run over
// the join from both sides. Use the town's mipmapped noise in metres so
// the fine grit disappears smoothly in the distance and stays put in turns.
export const roadWear=`
  {
    #ifdef TOWN_GRAVEL
    bool loose=roadMargins.w>=0.;
    float edge=loose?-min(min(roadMargins.x,roadMargins.y),min(roadMargins.z,roadMargins.w)):
      max(max(roadMargins.x,roadMargins.y),roadMargins.z);
    #else
    float edge=max(max(roadMargins.x,roadMargins.y),roadMargins.z);
    #endif
    vec2 p=townPos.xz,dx=dFdx(p),dy=dFdy(p);
    if(edge>-.24&&edge<.51){
      float track=textureGrad(winterMap,p*.0029+.31,dx*.0029,dy*.0029).r;
      float tuft=textureGrad(winterMap,p*.014+.17,dx*.014,dy*.014).r;
      float chip=textureGrad(winterMap,p*.061+.63,dx*.061,dy*.061).r;
      float dust=textureGrad(winterMap,p*.23+.41,dx*.23,dy*.23).r;
      float wear=.39*track+.31*tuft+.2*chip+.1*dust;
      float drift=.20*(track-.5)+.13*(tuft-.5)+.095*(chip-.5)+.09*(dust-.5);
      float verge=edge+drift;
      float stone=smoothstep(.35,.76,.32*tuft+.3*chip+.38*dust-.95*verge);
      vec3 soil=mix(vec3(.104,.086,.053),vec3(.264,.242,.196),stone);
      soil*=.32+.36*chip+.98*dust;
      float sprouts=smoothstep(.49,.65,wear+.87*verge);
      vec3 sproutTint=max(autumn,winterGrass)>.5
        ?mix(vec3(.115,.087,.038),vec3(.089,.092,.035),smoothstep(.36,.64,wear))
        :vec3(.076,.11,.029);
      vec3 worn=mix(soil,sproutTint*(.22+.67*chip+.85*dust),sprouts);
      float inside=smoothstep(-.165,-.028,edge+drift*.57);
      float outside=1.-smoothstep(.052,.31,verge);
      float amount=inside*outside;
      #ifdef TOWN_GRAVEL
      if(loose){
        // The land under a yard has its own grass, shade and snow. Let
        // that show through the stones instead of painting a green line.
        diffuseColor.a*=smoothstep(.0,.21,-edge-drift*.88);
        amount*=.48;
      }else{
        // A surveyed gravel margin already has a matching grass bank.
        // Let it show between the last loose stones at the lip.
        diffuseColor.a*=smoothstep(-.035,.13,-edge-drift*.81);
      }
      #endif
      diffuseColor.rgb=mix(diffuseColor.rgb,worn,amount);
    }
  }
`;
