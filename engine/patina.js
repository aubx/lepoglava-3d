import * as T from 'three';

// Weathering shared by every static finish in the town. It is evaluated in
// world metres from the existing noise field and one coarse height map, so a
// wall, roof or kerb built anywhere receives it without its own texture.

// A phone hands the land to the graphics card while the town is still being
// built, so it reads the relief first and the weather takes it from here.
const reliefs=new WeakMap();
export function groundRelief(scene,compact){
  let relief=reliefs.get(scene);
  if(!relief)reliefs.set(scene,relief=readRelief(scene,compact));
  return relief;
}

// The street uses several separate meshes, with no rectangular height map.
// Use the original neutral sample for the shared weathering shader.
function readRelief(){
  const texture=new T.DataTexture(new Uint16Array([T.DataUtils.toHalfFloat(-99)]),1,1,T.RedFormat,T.HalfFloatType);
  texture.needsUpdate=true;
  return {texture,frame:new T.Vector4(0,0,0,0)};
}

export const patinaUniforms=`
  uniform sampler2D townRelief;
  uniform vec4 reliefFrame;
`;

// Mottled render, runs of rain-borne dirt, a damp band above the ground and
// the dark line where anything upright meets it. Roof coverings also gather
// lichen, mostly on the slopes that face away from the sun.
export const patina=`
  #ifdef TOWN_PATINA
  {
    vec3 face=inverseTransformDirection(nonPerturbedNormal,viewMatrix);
    float upright=1.-smoothstep(.3,.62,abs(face.y));
    vec2 run=normalize(vec2(-face.z,face.x)+.0001);
    vec2 sheet=mix(townPos.xz,vec2(dot(townPos.xz,run),townPos.y),step(abs(face.y),.96));
    float cloudy=texture2D(winterMap,sheet*.0127).r;
    float broad=texture2D(winterMap,sheet*.0021+.37).r;
    float streak=texture2D(winterMap,vec2(sheet.x*.173,sheet.y*.0052)+.61).r;
    vec2 reliefUv=(townPos.xz-reliefFrame.xy)*reliefFrame.zw;
    float rise=townPos.y-texture2D(townRelief,reliefUv).r;
    vec2 margin=min(reliefUv,1.-reliefUv);
    rise=mix(9.,rise,step(0.,min(margin.x,margin.y)));
    float porous=smoothstep(.62,.8,roughnessFactor)*(1.-min(1.,metalnessFactor*5.));
    float runs=smoothstep(.66,.93,streak)*smoothstep(.46,.69,broad*.72+cloudy*.28);
    float damp=1.-smoothstep(.03,.3+.66*broad,rise);
    float foot=1.-smoothstep(-.03,.21,rise);
    float tone=1.+porous*((cloudy-.5)*.08+(broad-.5)*.13);
    #ifdef TOWN_ROOFING
      // Soot and lichen follow the fall of the roof below each ridge.
      float pitch=porous*smoothstep(.2,.45,face.y);
      float lichen=smoothstep(.5,.83,cloudy*.52+broad*.48+.13*max(0.,-face.z));
      tone*=1.-pitch*(.3*runs+.16*(1.-cloudy)*broad);
      diffuseColor.rgb=mix(diffuseColor.rgb,dot(diffuseColor.rgb,vec3(.3,.5,.2))*vec3(.57,.6,.46),pitch*lichen*.52);
      #ifdef USE_COLOR
        // A dull vertex tint marks an old clay roof. It has lost its red to
        // brown and grey, unevenly from course to course (Trg 001 and 004).
        float dull=smoothstep(.42,.7,vColor.g/max(vColor.r,.01))*(1.-smoothstep(.42,.52,dot(vColor.rgb,vec3(.3,.5,.2))));
        dull*=pitch*smoothstep(.12,.4,1.-diffuseColor.b/max(diffuseColor.r,.001));
        float aged=dot(diffuseColor.rgb,vec3(.3,.5,.2));
        diffuseColor.rgb=mix(diffuseColor.rgb,aged*mix(vec3(1.95,1.5,1.06),vec3(1.2,1.16,.92),smoothstep(.3,.7,cloudy)),dull*.8);
      #endif
    #endif
    tone*=1.-porous*upright*(.17*runs+.19*damp);
    diffuseColor.rgb*=tone;
    diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.93,.86,.76),porous*upright*damp*.55);
    diffuseColor.rgb*=1.-upright*.36*foot;
  }
  #endif
`;

// The same growth pattern runs across lawns, verge strips and terrain
// regardless of their UVs. Rotate each scale to hide the noise lattice.
// The noise cells are about 8 m, 1.3 m, 30 cm and 6 cm across, and the
// smaller ones fade into the field colour through the noise mipmaps.
export const grassWear=horizon=>`
  {
    vec2 p=townPos.xz;
    float meadow=texture2D(winterMap,mat2(.00043,.00027,-.00027,.00043)*p).r;
    float patchy=texture2D(winterMap,mat2(.0028,-.0012,.0012,.0028)*p+.31).r;
    float clump=texture2D(winterMap,mat2(.007,.011,-.011,.007)*p+.17).r;
    float fleck=texture2D(winterMap,mat2(.054,-.032,.032,.054)*p+.63).r;
    // The builders tint their turf separately, many of them towards emerald.
    // Pull those back to the yellow-green of the street photographs and keep
    // hay, soil and the winter colour of the finish as they are.
    vec3 turf=diffuseColor.rgb/diffuse;
    // Trodden earth comes in a tint of its own (soil in gorica-lakeside.js), far
    // redder than any turf. The red says how light it is, the green how far the
    // grass is worn away and the blue how grey it is with stone dust. Tufts break
    // its edge, it takes only light and dark from the scan, and it does not dry
    // to straw. Stone dust keeps its colour in every season.
    float bare=0.;
    vec3 earth=turf;
    #ifdef USE_COLOR
      if(vColor.r>max(2.*vColor.g,1.)){
        vec3 scan=turf/vColor.rgb;
        float tufts=.4*(clump+fleck);
        bare=smoothstep(tufts,tufts+.2,(vColor.g/vColor.r-.1)/.3);
        float grit=clamp(2.*vColor.b/vColor.r-.6,0.,1.);
        vec3 dirt=mix(vec3(.93,.62,.35),vec3(.87,.78,.63)/diffuse,grit);
        earth=vColor.r*dirt*(.038+.7*dot(scan,vec3(.3,.6,.1)));
        turf=vColor.r*vec3(.305,.455,.186)*scan;
      }
    #endif
    turf.r+=.6*max(0.,.74*turf.g-turf.r);
    turf.b+=.7*max(0.,.19*turf.g-turf.b)-.6*max(0.,turf.b-.19*turf.g);
    // Clover and rank tufts hold on in the damp, and the sward between them
    // dries to straw in patches a stride or two wide.
    float growth=.27*meadow+.36*patchy+.24*clump+.13*fleck;
    float lush=smoothstep(.50,.68,growth);
    float dry=1.-smoothstep(.30,.47,growth);
    vec3 tone=mix(vec3(.61,.85,.7),vec3(.43,.68,.45),lush);
    // Mown grass stays an even green in the summer views and only pales
    // where it is dry. Hay and winter turf keep their straw.
    float straw=max(smoothstep(.9,1.12,turf.r/max(turf.g,.001)),weather.x);
    tone=mix(tone,mix(vec3(.78,.94,.84),vec3(1.42,1.14,1.24),straw),dry);
    vec3 sward=turf*tone;
    // October pasture fades first on the dry rises. Keep damp hollows olive
    // and leave the exposed soil and already golden hay alone.
    float pasture=max(autumn,winterGrass);
    if(pasture>0.${horizon?'&&vCrown<.5':''}){
      float light=dot(sward,vec3(.3,.6,.1));
      vec3 faded=mix(vec3(1.55,.93,.36),vec3(.99,1.08,.38),smoothstep(.36,.64,growth));
      sward=mix(sward,light*faded,.87*pasture*(1.-straw));
    }
    diffuseColor.rgb=mix(sward,earth,bare)*diffuse*(.52+.40*clump+.56*fleck);
  }
`;

// Road paint thins under traffic and kerbstones are laid in metre lengths.
// Both share the unmapped paint finish. A kerb top is flagged in its UVs,
// and so is the line of grit in the gutter below it.
export const wear=`
  #ifdef TOWN_PAINT
  {
    float grit=texture2D(winterMap,townPos.xz*.137).r;
    float scuff=texture2D(winterMap,townPos.xz*.019+.23).r;
    float span=fwidth(paneUv.y);
    float joint=(1.-smoothstep(.007,.013+span,abs(fract(paneUv.y)-.5)))/(1.+span*14.);
    float stone=fract(sin(floor(paneUv.y+.5)*91.7)*43758.5453);
    vec3 kerb=diffuseColor.rgb*(.52+.2*stone+.16*scuff)*(.86+.22*grit)*(1.-.6*joint);
    // Grit gathers against the kerb and moss takes hold where it stays damp.
    float speck=texture2D(winterMap,townPos.xz*.43+.6).r;
    float moss=smoothstep(.5,.72,speck*.55+scuff*.5);
    vec3 gutter=mix(diffuseColor.rgb*(.5+.9*speck),vec3(.085,.1,.036),moss*.75);
    kerb=mix(kerb,gutter,step(6144.,paneUv.x));
    float bare=smoothstep(.45,.78,grit*.42+scuff*.64);
    vec3 paint=mix(diffuseColor.rgb*(.9+.07*scuff),diffuseColor.rgb*vec3(.5,.51,.52),bare*.62);
    diffuseColor.rgb=mix(paint,kerb,step(2048.,paneUv.x));
  }
  #endif
  #ifdef TOWN_FLAGS
  {
    // Laid paving weathers in broad drifts under trees and along walls.
    float drift=texture2D(winterMap,townPos.xz*.0031+.19).r;
    float fleck=texture2D(winterMap,townPos.xz*.047+.4).r;
    diffuseColor.rgb*=.7+.16*drift+.1*fleck;
    diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.9,.86,.78),.6*smoothstep(.56,.9,drift));
  }
  #endif
`;
