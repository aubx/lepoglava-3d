import {autumn,autumnStems} from './autumn.js';
import {liveWinterGrass} from './climate.js';
import {poolReflection} from './kostel-pool-reflection.js';
import {atlasWidth,lampAtlas,readLampAtlas} from './lamp-atlas.js';
import {appleTouch} from './graphics.js';
import * as T from 'three';
import {bladeShift,frame,roofKind} from './mesh.js';
import {streetLampHeads} from './streetkit.js';
import {grassWear,groundRelief,patina,patinaUniforms,wear} from './patina.js';
import {edgeCoordinates,roadWear} from './road-wear.js';
import {mirrorStore,ridgeLight,ridgeGlow} from './air.js';
import {gateFeet,spruce} from './festive-square.js';
import {fittingAnchors} from './fico.js';
import {iron} from './castings.js';
import {breeze,leafMaterial,leafShadow} from './foliage.js';
import {struka,thierry,kostelpromet,fieldArm} from './struka-roads.js';
import {kun,skreblina} from './circuit.js';
import {schoolSopot,chapelSopot} from './sopot-road.js';

const winterGrass={value:0};

// Where traffic turns, blend the parallel snow tracks into the crossing.
// This also covers both ends of the chapel lane and the school turn.
const roadMouths=[kun[0],skreblina.at(-1),struka.points[0],struka.points.at(-1),fieldArm.points[0],
  kostelpromet.points[0],kostelpromet.points.at(-1),thierry.points.at(-1),
  schoolSopot[0],chapelSopot[0],chapelSopot.at(-1)];

// Pool the static street lighting into one local irradiance map, so another
// lantern doesn't add a light loop to hundreds of meshes on mobile devices.
export function streetLighting(scene,lights) {
  const {pixels,pool}=lampAtlas();
  const bright=[],temperatures=[];
  const sources=[...lights];
  scene.traverse(o=>{
    if(o.userData.streetLights)sources.push(...o.userData.streetLights);
  });
  for(const {type,x,y,z,yaw,single,fourWay,cool,radius=16.28,power=.97} of sources){
    if(type==='led'){
      if(y!==undefined){
        bright.push(x,y-.05,z);
        temperatures.push(cool?1:0);
      }
      // Preserve the roof cutoff for central lamps and the cool shop canopy.
      pool(x,z,radius,power,cool?2:z>701||y>12?3:0);
      continue;
    }
    const tall=type==='tallLamp',f=frame(x,y,z,yaw);
    for(const {side,turn,reach,top,neck} of streetLampHeads(tall,single,fourWay)){
      const p=f(side*reach*Math.cos(turn),top-.477-1.42*neck,-side*reach*Math.sin(turn));
      bright.push(...p);
      temperatures.push(0);
      pool(p[0],p[2],tall?13.85:9.78,tall?.71:.55);
    }
  }
  for(const [x,z,r,l] of [[-60.4,-48,20,.96],[-80.4,-37,24,.98],[-71.85,-42.3,17,.6],
    [-20.25,25.9,17,.56],[-25.05,46.6,18,.59],[-21.45,35.9,12,.64],[-25,184,22,.55],
    [-22.3,202.1,14.4,.51],[-20.67,166,10,.37],[4.4,57.84,8,.35],[-41.6,174.77,12,.69],
    [-33.05,-27.41,3.2,.95],[-29.89,146,18,.44],[-11.36,74.9,10,.33],[9.85,22.72,13,.44]])pool(x,z,r,l,1);
  const texture=new T.DataTexture(pixels,atlasWidth,atlasWidth);
  texture.magFilter=T.LinearFilter;
  texture.minFilter=T.LinearFilter;
  texture.needsUpdate=true;
  // Nothing here reads the atlas once the graphics card has it. A phone
  // hands its four megabytes back.
  if(appleTouch)texture.onUpdate=()=>{
    texture.onUpdate=null;
    texture.source.data={width:atlasWidth,height:atlasWidth};
  };
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(bright,3));
  geometry.setAttribute('cool',new T.Float32BufferAttribute(temperatures,1));
  const strength={value:0};
  const glow=new T.Points(geometry,new T.ShaderMaterial({
    uniforms:{strength},depthWrite:false,transparent:true,blending:T.AdditiveBlending,
    vertexShader:`
      attribute float cool;
      varying float level,whiteLight;
      void main(){
        whiteLight=cool;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        gl_PointSize=clamp(1280./gl_Position.w,4.,148.);
        level=1.-smoothstep(70.,240.,gl_Position.w);
      }
    `,
    fragmentShader:`
      uniform float strength;
      varying float level,whiteLight;
      void main(){
        vec2 d=gl_PointCoord-.5;
        float r=dot(d,d)*4.;
        gl_FragColor=vec4(mix(vec3(1.,.693,.331),vec3(.76,.88,1.),whiteLight),strength*level*(exp(-r*36.)*.79+exp(-r*5.7)*.192));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  }));
  glow.name='Ulična rasvjeta';
  glow.visible=false;
  scene.add(glow);
  const bulbs=new Set(),illuminated=new Set();
  scene.traverse(o=>{
    if(!o.isMesh)return;
    if(o.name==='lens'&&o.material.emissive)bulbs.add(o.material);
    if(o.material.userData?.nightEmission)illuminated.add(o.material);
  });
  return {texture,set(w){
    const night=w.solar.night;
    glow.visible=night>.015;
    strength.value=night*(.78+w.haze*.29);
    for(const bulb of bulbs)bulb.emissiveIntensity=.066+night*3.86;
    for(const mat of illuminated)mat.emissiveIntensity=night*mat.userData.nightEmission;
  }};
}

// These two long fragments go into many programs. Keep the notes on the
// script side so the driver never gets a copy of them for each program.
const deposit=`
  vec2 townXZ=townPos.xz;
  float townMirror=0.,townGlint=0.;
  if(weather.x>.001||weather.y>.001){
    float townUp=clamp(inverseTransformDirection(normal,viewMatrix).y,0.,1.);
    float moisture=weather.y*smoothstep(.72,.99,townUp);
    float kindOfSnow=weather.x;`+
    // Sample gradients before the per-fragment test, so neighboring wall
    // and roof fragments keep the same mip selection at their boundary.
    `
    vec2 dx=dFdx(townXZ),dy=dFdy(townXZ);
    #ifdef TOWN_ROAD
      bool receivesWeather=true;
    #else
      bool receivesWeather=townUp>.06;
    #endif
    if(receivesWeather&&(kindOfSnow>.001||moisture>.001)) {
      float drift=textureGrad(winterMap,townXZ*.0048,dx*.0048,dy*.0048).r*.52+
        textureGrad(winterMap,townXZ*.033,dx*.033,dy*.033).r*.36+
        textureGrad(winterMap,townXZ*.194,dx*.194,dy*.194).r*.12;
      float cover=smoothstep(.06,.79,townUp)*smoothstep(.2,.52,kindOfSnow*.84+drift*.52-.251);
      vec3 snowTone=vec3(.83,.878,.94)*(.89+.195*drift);
      #ifdef TOWN_ROAD`+
        // Traffic wears two wheel paths in each lane down to wet asphalt
        // and throws grey slush to either side. Packed snow lies between.
        `
        float packed=textureGrad(winterMap,townXZ*.61+.29,dx*.61,dy*.61).r;
        float wheel=abs(abs(abs(pos.x)+.083*sin(pos.y*.11)-1.752)-.745)+.3*(packed-.5)+.16*(drift-.5);`+
        // Cars turn across a junction from every side, so the lines fade out
        // before it into the evenly driven snow of the crossing street.
        `
        float settled=1.;
        for(int i=0;i<ROAD_MOUTHS;i++)settled=min(settled,smoothstep(12.,30.,distance(townXZ,roadMouths[i])));
        float rut=(1.-smoothstep(.12,.36,wheel))*settled;
        float spill=(1.-smoothstep(.36,.82,wheel))*settled*(1.-rut);
        cover*=mix(.65,mix(.6,.95,kindOfSnow),settled)*(1.-rut*mix(.96,.62,smoothstep(.72,1.,kindOfSnow)));
        snowTone=mix(snowTone,vec3(.6,.59,.585),spill*(.4+.3*packed))*(.94+.09*packed);
        moisture=max(moisture,kindOfSnow*(.41*settled+.45*rut));
      #endif
      #ifdef TOWN_APRON
        cover*=.65;
      #endif
      #ifdef JUG_TRACKS`+
        // ŽC 2151 past Sopot is laid in the seal of the country roads. The
        // same two wheel paths in each lane carry on over the join.
        `
        if(jugTraffic.z>.5){
          float packed=textureGrad(winterMap,townXZ*.61+.29,dx*.61,dy*.61).r;
          float wheel=abs(abs(abs(jugTraffic.x)+.083*sin(jugTraffic.y*.11)-1.752)-.745)+.3*(packed-.5)+.16*(drift-.5);
          float rut=1.-smoothstep(.12,.36,wheel);
          float spill=(1.-smoothstep(.36,.82,wheel))*(1.-rut);
          cover*=mix(.6,.95,kindOfSnow)*(1.-rut*mix(.96,.62,smoothstep(.72,1.,kindOfSnow)));
          snowTone=mix(snowTone,vec3(.6,.59,.585),spill*(.4+.3*packed))*(.94+.09*packed);
          moisture=max(moisture,kindOfSnow*(.41+.45*rut));
        }
      #endif
      #ifdef TOWN_LANE`+
        // Few cars use an unpaved lane. They press the snow down to a dull
        // crust and wear two wheel tracks into it, so the way stays in sight
        // between the untouched verges.
        `
        float lanePack=textureGrad(winterMap,townXZ*.61+.29,dx*.61,dy*.61).r;
        float laneAt=abs(TOWN_LANE);
        float driven=1.-smoothstep(1.3,1.85,laneAt+.5*(lanePack-.5));
        float worn=1.-smoothstep(.14,.4,abs(laneAt-.78)+.3*(lanePack-.5)+.16*(drift-.5));
        cover*=1.-driven*(.08+.5*worn);
        snowTone=mix(snowTone,vec3(.6,.585,.555),driven*(.34+.26*lanePack));
      #endif`+
      // Snow lies thin on iron lids, cracks and patches, so that they don't
      // stand out as white squares on a driven road.
      `
      #ifdef TOWN_IRON
        cover*=.36;
      #elif defined(TOWN_PAINT)
        cover*=mix(.4,1.,smoothstep(.12,.42,diffuseColor.g));
      #endif
      #ifdef TOWN_TARMAC
        float puddle=smoothstep(.74,.97,moisture)*smoothstep(.56,.74,drift);
        diffuseColor.rgb*=1.-moisture*.53;
        roughnessFactor=mix(roughnessFactor,.171+(1.-drift)*.20,moisture);
        roughnessFactor=mix(roughnessFactor,.085,puddle*.78);
        metalnessFactor+=.097*moisture;
        normal=normalize(mix(normal,mat3(viewMatrix)*vec3(0.,1.,0.),.7*puddle));
      #endif
      diffuseColor.rgb=mix(diffuseColor.rgb,snowTone,cover);
      roughnessFactor=mix(roughnessFactor,.91,cover);
      if(cover>.02){`+
        // Settled snow is never level. Lean the surface with a swell a
        // stride or two long, so low sun and lamplight model it.
        `
        const float reach=.13;
        float swell=textureGrad(winterMap,townXZ*.83+.37,dx*.83,dy*.83).r;
        float east=textureGrad(winterMap,(townXZ+vec2(reach,0.))*.83+.37,dx*.83,dy*.83).r;
        float south=textureGrad(winterMap,(townXZ+vec2(0.,reach))*.83+.37,dx*.83,dy*.83).r;
        normal=normalize(normal+mat3(viewMatrix)*vec3(swell-east,0.,swell-south)*(.5*cover));
        diffuseColor.rgb*=1.-.05*cover*(1.-swell);`+
        // A few crystals in every handful face the light. Each catches it
        // from one direction only, so they twinkle as the viewer moves.
        `
        // A shared facet direction makes glints line up in rings around
        // the camera. Hash each world cell into a density sample and three
        // independent direction components, even far from the town centre.
        uvec2 grainCell=uvec2(ivec2(floor(townXZ*64.)));
        uint grain=grainCell.x*1597334677u ^ grainCell.y*3812015801u;
        grain=(grain^(grain>>16u))*2246822519u;
        grain=(grain^(grain>>13u))*3266489917u;
        grain^=grain>>16u;
        float crystal=float(grain&255u)/256.;
        vec3 direction=vec3((uvec3(grain)>>uvec3(8u,16u,24u))&255u)-127.5;
        vec3 toEye=normalize(cameraPosition-townPos);
        float facet=fract(crystal*37.+dot(toEye,direction)*.6);
        float fine=max(length(dx),length(dy))*64.;
        townGlint=cover*step(.84,crystal)*smoothstep(.9,1.,facet)/(1.+2.*fine*fine);
      }`+
      // How much of a mirror the film of water makes, for the finishing pass.
      `
      #ifdef TOWN_TARMAC
        townMirror=(.3*smoothstep(.12,.6,moisture)+.7*puddle)*(1.-cover);
      #elif defined(TOWN_PAINT)
        townMirror=.34*smoothstep(.12,.6,moisture)*(1.-cover);
      #endif
    }
  }
`;
// Uncut blades stand dry above the snow, with some of it caught on them.
// The shaded core of a leafless hedge stays dark behind its twigs.
const dryBlades=`
  if(weather.x>.02&&townBlade>.5&&diffuseColor.g>diffuseColor.r&&diffuseColor.g>diffuseColor.b){
    float bladeTone=dot(diffuseColor.rgb,vec3(.3,.6,.1));
    diffuseColor.rgb=mix(vec3(.56,.45,.29)*(.3+1.5*bladeTone)*smoothstep(-.02,.1,bladeTone),
      vec3(.83,.878,.94),(.06+.36*smoothstep(.06,.12,bladeTone))*weather.x);
  }
`;
// Sunflowers, umbels and other petals fold away with the first snow. Stalks,
// leaves and dry seed heads are never as white, yellow or red as these.
const petals=`
  #ifdef USE_COLOR
    &&(min(color.r,min(color.g,color.b))>.6||color.r>.45&&color.b<.12*color.r||color.r>.7&&color.g>.95*color.r
      ||color.r>.1&&color.r>2.*color.g||color.b>1.25*color.g)
  #endif
`;
// Sealed cracks and lids are a thin dark sheet on the road. Under a closed
// cover of snow the road shows through in their place, driven or not.
const buriedCracks=`
  #ifdef USE_COLOR
    if(weather.x>.45&&uv.x>-8192.&&uv.x<2048.&&normal.y>.9&&max(color.r,max(color.g,color.b))<.2)transformed=vec3(0.);
  #endif
`;
// Upright blades would turn black beside the bright snow at dusk. Thin and
// frosted, they take the light of the sky from above as the snow does.
const bladeSky=`
  if(weather.x>.02&&townBlade>.5&&diffuseColor.r>.05)
    normal=normalize(normal+mat3(viewMatrix)*vec3(0.,1.4,0.));
`;
// Look Around on Tuškanova and Gajeva shows pale sky across the upper
// panes and a dark broken reflection below. Project the reflected ray
// onto a distant canopy so it moves continuously across adjoining panes.
const daylightGlass=`
  #ifdef TOWN_WINDOWS
    vec2 grid=vec2(paneUv.x*8.,(1.-paneUv.y)*(16./3.));
    vec2 pane=fract(grid);
    float index=floor(grid.x)+8.*floor(grid.y);
    float glass=smoothstep(.04,.087,min(pane.x,1.-pane.x))*smoothstep(.026,.078,min(pane.y,1.-pane.y));
    if(mod(index,2.)<.5||index<16.)glass*=smoothstep(.017,.032,abs(pane.x-.5));
    if(mod(index,3.)!=1.)glass*=smoothstep(.011,.026,abs(pane.y-(index<24.?.275:.158)));
  #endif
  #if defined(TOWN_WINDOWS) || defined(TOWN_ROOM_GLASS) || defined(TOWN_GLASS)
  {
    vec3 n=inverseTransformDirection(nonPerturbedNormal,viewMatrix);
    vec3 incident=normalize(townPos-cameraPosition);
    vec3 ray=reflect(incident,n);
    vec2 canopy=(townPos.xz+ray.xz*19.)*.0038;
    float crown=texture2D(winterMap,canopy).r;
    float leaf=texture2D(winterMap,canopy*8.).r;
    float sky=smoothstep(.035,.088,ray.y+.42*(crown-.57)+.095*(leaf-.5));
    float edge=1.-abs(dot(n,incident));
    float amount=(.64+.36*edge*edge)*(1.-weather.z)*(1.-smoothstep(.14,.58,abs(n.y)));
    #ifdef TOWN_WINDOWS
      amount*=glass*(1.-smoothstep(.24,.34,diffuseColor.r));
    #else
      // Glass panels use unit UVs, with the head at y=1.
      vec2 rim=min(paneUv,1.-paneUv);
      float recess=smoothstep(0.,.086,rim.x)*smoothstep(0.,.14,1.-paneUv.y);
      diffuseColor.rgb*=.57+.43*recess;
      amount*=.48+.52*recess;
    #endif
    vec3 blue=mix(vec3(.103,.163,.24),vec3(.113,.133,.154),max(weather.x,weather.y));
    reflectedLight.indirectSpecular+=amount*mix(vec3(.016,.03,.021)*leaf,blue,sky);
  }
  #endif
`;
// Sunlit crystals flash far brighter than the snow around them.
const snowGlint=`
  reflectedLight.directSpecular+=townGlint*reflectedLight.directDiffuse*7.;
`;
// Blades stand up from the ground: across a lawn the eye meets their lit
// sides, so turf pales with distance, and warms where the sun shines
// through it toward the viewer.
// Match the grass on both sides of the regional perimeter. On the outer
// mesh the highlight falls away with distance and never reaches the crowns.
const grassSheen=horizon=>`
  #if NUM_DIR_LIGHTS > 0
  {
    float graze=1.-max(0.,dot(normal,geometryViewDir));
    float against=max(0.,dot(-geometryViewDir,directionalLights[0].direction));
    float nap=graze*graze*(1.-weather.x)${horizon?'*(1.-vCrown)*(1.-smoothstep(0.,320.,vOuterRim))':''};
    reflectedLight.directDiffuse*=1.+nap*(.32+vec3(.75,.62,.1)*against*against);
    reflectedLight.indirectDiffuse*=1.+.16*nap;
  }
  #endif
`;
// Reuse the ground shader for the spill from the strings. These radii are
// smaller than the street light map's two-metre texels.
const xz=p=>`vec2(${p.x.toFixed(3)},${p.z.toFixed(3)})`;
const nightLighting=`
  if(weather.z>.001||weather.w>.001){
    vec3 streetPower=vec3(0.);
    if(weather.z>0.){
      vec4 spread=lampSpread(townXZ);
      float tall=1.-smoothstep(7.,21.,townPos.y);`+
      // The valley LEDs sit below the roofline. Keep their wash on the walls
      // beneath the canopy instead of lighting the entire silver parapet.
      `
      float canopy=1.-.91*smoothstep(-13.1,-11.2,townPos.y);
      streetPower=vec3(1.,.644,.325)*(spread.r*tall*.935+spread.a)
        +vec3(1.,.691,.4)*spread.g*.89+vec3(.82,.93,1.)*spread.b*1.3*canopy;`+
      // The amber street light dominates. The fountain only tints nearby stone.
      `
      float basin=distance(townPos,fountainAt);
      streetPower+=vec3(.36,.38,1.)*fountainLit*.34*(1.-smoothstep(3.2,8.,basin));
      // Snow on the hut roof and porch catches the same light as the court.
      if(ridgeLight[0].y>0.){
        float up=inverseTransformDirection(normal,viewMatrix).y;
        streetPower+=ridgeGlow(townPos)*(.17+1.23*max(0.,up));
      }
      #ifdef TOWN_GROUND
        if(festive>.5 && basin<32.){
          float feet=min(distance(townXZ,${xz(gateFeet[0])}),distance(townXZ,${xz(gateFeet[1])}));
          float fir=distance(townXZ,${xz(spruce)});
          float gold=1.16*(1.-smoothstep(.0,1.04,feet))
            +.69*(1.-smoothstep(.0,1.71,abs(basin-4.02)))+.56*(1.-smoothstep(.8,4.36,fir));
          streetPower+=vec3(1.,.51,.13)*gold;
        }
      #endif
      #ifdef TOWN_CHURCH`+
        // Magenta floodlights at the foot of the front, fading into the warm
        // light on the towers. Christmas keeps the plain warm front.
        `
        vec3 nave=(churchFrame*vec4(townPos,1.)).xyz;
        vec3 outward=mat3(churchFrame)*inverseTransformDirection(normal,viewMatrix);
        float front=smoothstep(-9.5,-6.5,nave.z)*(.25+.75*smoothstep(-.1,.6,outward.z));
        float wash=front*(1.-smoothstep(9.,23.,nave.y))*(1.-.5*smoothstep(6.5,13.,abs(nave.x)))*(1.-festive);
        streetPower=mix(streetPower,vec3(1.05,.0,.50),wash*churchColorWash);`+
        // The floods stop at the belfries and leave the spires dark.
        `
        streetPower*=1.-.86*smoothstep(25.,28.,nave.y)*(1.-festive);
      #endif
    }
    vec2 delta=townXZ-townCar.xy;`+
    // Dipped beams for right-hand traffic. Work in slopes about the two
    // lenses. Pitch and roll move the cut-off across walls and road crests.
    `
    float station=dot(delta,townCar.zw);
    float forward=station+beamLens.y;
    float across=dot(delta,vec2(-townCar.w,townCar.z));
    vec3 bulbs=vec3(0.);
    if(weather.w>.0 && forward>.20 && forward<51. && abs(across)<1.1+forward*.52){
      float inv=1./max(.42,forward);
      float slope=(townPos.y-beamPose.x-station*beamPose.y-across*beamPose.z)*inv;
      vec2 angles=(vec2(across)+vec2(beamLens.x,-beamLens.x))*inv;
      vec2 cutoff=-.012+clamp((angles-.018)*.215,vec2(0.),vec2(.048));
      vec2 height=vec2(slope)-cutoff;
      vec2 dipped=vec2(1.)-smoothstep(vec2(-.011),vec2(.013),height);
      vec2 hot=angles-vec2(.009,.032);
      vec2 core=1./(1.+59.*hot*hot);
      vec2 fan=vec2(1.)-smoothstep(vec2(.115),vec2(.46),abs(angles));
      vec2 pattern=fan*(.28+core*1.14)*dipped;`+
      // Beyond either angular cutoff the beam is zero regardless of the
      // depth-filter taps. Keep the existing transition for every lit pixel.
      `
      if(slope>-.68&&any(greaterThan(pattern,vec2(0.)))){`+
        // Compare first, then filter the visibility of each lamp separately.
        // Interpolating distances here would invent a moving wall in the gap
        // between a near obstacle and the far side of the street.
        `
        vec2 beamUV=.5+angles*.82;
        vec2 phase=fract(beamUV*112.)-.5;
        vec2 visibility=vec2(0.);
        const vec2 codeWeights=vec2(256.,1.)*(52./257.);
        for(int tap=-2;tap<=2;tap++){
          vec2 angle=beamUV+float(tap)/112.;
          vec2 reach=vec2(dot(texture2D(beamDepth,vec2(angle.x,.5)).rg,codeWeights),
            dot(texture2D(beamDepth,vec2(angle.y,.5)).ba,codeWeights));`+
          // The outer tap fades to zero before the nearest texel advances.
          `
          vec2 weight=min(vec2(1.),2.5-abs(float(tap)-phase))*.25;
          visibility+=(vec2(1.)-smoothstep(reach+.18,reach+1.02,vec2(forward)))*weight;
        }
        float beam=dot(pattern,vec2(.09)+visibility*.91)*smoothstep(-.68,-.103,slope);
        float incidence=clamp(dot(inverseTransformDirection(normal,viewMatrix),
          normalize(vec3(-delta.x,beamPose.x-townPos.y,-delta.y))),0.,1.);
        float intensity=beam*(.48+.65*incidence);
        intensity*=smoothstep(.20,1.66,forward)*(1.-smoothstep(33.,51.,forward));
        bulbs=weather.w*vec3(1.,.844,.573)*intensity*3.48/(1.+forward*forward*.0081);
      }
    }
    #ifdef TOWN_PLATE`+
      // The sheeting of a road sign sends even the stray light above the
      // cut-off straight back to the driver.
      `
      if(weather.w>.0&&forward>1.&&forward<90.){
        vec3 toCar=normalize(vec3(-delta.x,beamPose.x-townPos.y,-delta.y));
        float facing=smoothstep(.2,.65,dot(inverseTransformDirection(normal,viewMatrix),toCar));
        float aim=1.-smoothstep(.3,.85,abs(across)/forward);
        bulbs+=weather.w*weather.z*vec3(1.,.95,.86)*facing*aim*1.5/(1.+forward*forward*.0011);
      }
    #endif
    #ifdef TOWN_WINDOWS
      if(weather.z>0.){`+
        // An atlas cell describes a complete opening. Stable room colours keep
        // adjacent panes together even as the camera passes the building.
        `
        float occupied=fract((index+5.)*.618034);
        float gleam=smoothstep(.006,.034,diffuseColor.b)*(1.-smoothstep(.29,.64,diffuseColor.r));
        vec3 warm=mix(vec3(.81,.362,.12),vec3(.69,.505,.289),occupied);
        vec3 festiveTint=occupied<.33?vec3(.91,.18,.057):occupied<.56?vec3(.11,.49,.35):vec3(.24,.386,.86);
        vec3 inside=mix(warm,festiveTint,festive*.51*step(.40,fract(index*.721)));
        totalEmissiveRadiance+=inside*glass*gleam*weather.z*(.50+.33*pane.y)*step(.48-.16*festive,occupied);
      }
    #endif
    #ifdef TOWN_ROOM_GLASS`+
      // Only marked opaque panes receive interior light. Real frames, blinds
      // and balcony rails still occlude the light through the existing depth.
      `
      if(weather.z>0.&&windowSeed>.5) {
        float resident=windowSeed-1.;
        float occupied=step(.62-.17*festive,resident);
        vec2 rim=min(paneUv,1.-paneUv);
        float glass=smoothstep(.008,.066,rim.x)*smoothstep(.006,.078,rim.y);
        float roomTone=fract(resident*14.37);
        vec3 warm=mix(vec3(.82,.36,.115),vec3(.69,.505,.313),roomTone);
        vec3 accent=roomTone<.32?vec3(.87,.111,.048):roomTone<.62?vec3(.092,.56,.295):vec3(.14,.289,.77);
        vec3 inside=mix(warm,accent,.65*festive*step(.68,fract(resident*5.73)));
        float curtain=.81+.19*smoothstep(-.8,.85,sin((paneUv.x+roomTone)*24.));
        float spill=(.51+.29*smoothstep(.07,.84,paneUv.y))*(.74+.26*fract(resident*11.11));
        totalEmissiveRadiance+=inside*glass*curtain*spill*occupied*weather.z;
      }
    #endif
    reflectedLight.indirectDiffuse+=diffuseColor.rgb*(streetPower*weather.z+bulbs);
    reflectedLight.directSpecular+=townGlint*diffuseColor.rgb*(streetPower*weather.z+bulbs)*9.;`+
    // A wet road throws each lantern back as a streak that points at the
    // viewer. Follow the mirrored ray up to lantern height and read the
    // pooled street lighting there.
    `
    if(townMirror>.02&&weather.z>0.){
      vec3 sight=normalize(townPos-cameraPosition);
      float climb=max(-sight.y,.02);
      vec4 lantern=lampSpread(townXZ+sight.xz*(6.2/climb));
      vec4 hot=smoothstep(vec4(.3),vec4(.62),lantern);
      vec3 streak=vec3(1.,.66,.33)*(hot.r+hot.a)+vec3(1.,.71,.42)*hot.g*.7+vec3(.8,.92,1.)*hot.b;
      float sheen=.02+.98*pow(1.-min(1.,climb),5.);
      reflectedLight.directSpecular+=streak*sheen*townMirror*weather.z*(2.6-1.7*smoothstep(.0,.2,climb));
    }
  }
`;

// The noise stays in wheel coordinates so the same clumps follow each turn.
// tyreMud carries coverage, rolling radius in metres and a per-wheel offset.
function coatTyre(shader,mud){
  shader.uniforms.tyreMud={value:mud};
  const inputs=`uniform vec3 tyreMud;
    varying vec3 rubberPoint;
  `;
  shader.vertexShader=inputs+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    rubberPoint=position;
    // Fill part of the gap between the rear bars, leaving the tips proud.
    float radius=length(position.yz);
    float gap=tyreMud.y-radius;
    if(tyreMud.y>.5&&gap>.02){
      float layer=.015*tyreMud.x*(1.-smoothstep(.045,.105,gap));
      transformed.yz+=position.yz*(layer/radius);
    }
  `);
  shader.fragmentShader=inputs+shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
    #include <roughnessmap_fragment>
    if(tyreMud.x>0.){
      vec2 patchUV=rubberPoint.xy+rubberPoint.z*vec2(.61,-.87);
      float clumps=texture2D(winterMap,patchUV*.052+tyreMud.z).r;
      float grit=texture2D(winterMap,(rubberPoint.zy+rubberPoint.x*vec2(.54,1.3))*.22+tyreMud.z).r;
      float flecks=texture2D(winterMap,patchUV*.71).r;
      float soil=.5*clumps+.32*grit+.18*flecks;
      float reach=length(rubberPoint.yz)/tyreMud.y;
      // The road scours the raised tread first. Pockets between bars
      // retain dirt longer and a broken band splashes onto the sidewall.
      float tip=smoothstep(.96,.995,reach);
      float wall=1.-smoothstep(.70,.92,reach);
      float threshold=.16+.50*tip+.92*wall+1.23*(.5-soil);
      float cover=smoothstep(threshold-.12,threshold+.12,tyreMud.x)*smoothstep(0.,.2,tyreMud.x);
      vec3 clay=mix(vec3(.041,.019,.008),vec3(.276,.135,.053),soil);
      clay*=.66+.36*tip+.37*(flecks-.5);
      diffuseColor.rgb=mix(diffuseColor.rgb,clay,cover);
      roughnessFactor=mix(roughnessFactor,.72-.19*weather.y,cover);
    }
  `);
}

// The moving car receives the same light as the road beneath it. Keep the
// low beams off its own paint and exclude moving parts from snow deposits.
const vehicleLighting=`
  if(weather.z>.001){
    vec4 spread=lampSpread(townPos.xz);
    vec3 n=inverseTransformDirection(normal,viewMatrix);
    float up=clamp(.48+.52*n.y,0.,1.);
    vec3 softSky=vec3(.14,.168,.218)*(.49+.51*up);
    vec3 street=(vec3(1.,.72,.44)*dot(spread,vec4(.65,.39,0.,.65))
      +vec3(.68,.77,.89)*spread.b)*(.21+.79*up);
    vec3 ground=vec3(.17,.18,.21)*weather.x*(1.-up);
    reflectedLight.indirectDiffuse+=diffuseColor.rgb*(softSky+ground+street)*weather.z;
  }
`;

// Batches are named after their finish. Any roof covering gathers lichen.
const cleanFinish=/(?:signs?|signFace|signWhite|signRed|letters|lettering|glass|marketWall|^render) /i;
const roadSigns=/^(?:signFace|gorickaSigns|kolarijaWarning|Leskovara sign faces|Leskovara field signs|leskovara camera signs|leskovara signs|Kostel signs|Sopot signs)\b/;

const patrolLighting=`
  // The roof LEDs throw a broad fan along the street. The steep downward
  // directions under the patrol car fall outside that fan.
  if(townPatrol.w>0.){
    vec3 toBar=townPatrol.xyz-townPos;
    float rangeSq=dot(toBar,toBar);
    if(rangeSq<1024.){
      vec3 direction=toBar*inversesqrt(max(.01,rangeSq));
      float fan=1.-smoothstep(.085,.44,abs(direction.y));
      vec3 lightDir=mat3(viewMatrix)*direction;
      float incidence=max(0.,dot(normal,lightDir));
      float up=abs(inverseTransformDirection(nonPerturbedNormal,viewMatrix).y);
      float surfaceGain=mix(1.,.07,smoothstep(.35,.91,up));
      float falloff=(1.-smoothstep(324.,1024.,rangeSq))/(1.+.007*rangeSq);
      float power=townPatrol.w*mix(.57,2.7,weather.z)*fan*falloff*surfaceGain*incidence;
      // Warm plaster still scatters a little blue. Smooth panes get a
      // separate view-dependent highlight even when the room behind is dark.
      float paint=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
      vec3 reflectance=max(diffuseColor.rgb,vec3(.023+.37*paint));
      vec3 halfDirection=lightDir+geometryViewDir;
      float alignment=dot(normal,halfDirection*inversesqrt(max(.001,dot(halfDirection,halfDirection))));
      float finish=1.-smoothstep(.12,.53,roughnessFactor);
      float glint=finish*pow(max(0.,alignment),20.)*.45;
      reflectedLight.indirectDiffuse+=reflectance*vec3(.023,.16,1.)*power;
      reflectedLight.directSpecular+=vec3(.06,.28,1.)*power*glint;
    }
  }
`;

const patrolContact=`
  // Soft contact under the chassis and at the four tyre patches, following
  // the actual receiving ground even when the lightbar is dark.
  if(townPatrolBody.w<99.){
    vec3 delta=townPos-townPatrolBody.xyz;
    if(abs(delta.y)<.34&&dot(delta.xz,delta.xz)<12.){
      float c=cos(townPatrolBody.w),s=sin(townPatrolBody.w);
      vec2 local=abs(vec2(dot(delta.xz,vec2(c,-s)),dot(delta.xz,vec2(s,c))));
      vec2 body=max(vec2(0.),local-vec2(.48,1.52))*vec2(2.4,1.9);
      vec2 tyre=(local-vec2(.79,1.4))*vec2(7.5,4.6);
      float nearGround=1.-smoothstep(.06,.34,abs(delta.y));
      float occlusion=(.25*exp(-dot(body,body))+.31*exp(-dot(tyre,tyre)))*nearGround;
      reflectedLight.indirectDiffuse*=1.-occlusion;
      reflectedLight.directDiffuse*=1.-.72*occlusion;
    }
  }
`;

const lightInputs=`
  uniform vec4 weather,townCar,townPatrol,townPatrolBody;
  ${ridgeGlow}
  uniform vec3 beamPose;
  uniform vec2 beamLens;
  uniform float festive,townMirrorStore,fountainLit,churchColorWash;
  uniform vec3 fountainAt;
  uniform mat4 churchFrame;
  uniform sampler2D beamDepth;
  uniform sampler2D winterMap,townLamps;
  ${readLampAtlas('lampSpread','townLamps')}
  varying vec3 townPos;
`;

// Preserve the Ferguson's existing effective beam origin on a vehicle swap.
const tractorBeam=[.511,.619,-1.589];
// A narrow range texture shades the low beams behind solid objects. The
// native collision grid includes parked cars and walls. Skip the sweep when
// stopped and bound its cost while driving. There is no second shadow pass.
function beamRange(contact){
  // Preserve centimetre-scale occluder motion near the car. Two bytes
  // per lamp fit one ordinary RGBA8 texture without another texture fetch.
  const count=112,depth=new Uint8Array(count*4).fill(255);
  const texture=new T.DataTexture(depth,count,1,T.RGBAFormat);
  texture.minFilter=texture.magFilter=T.NearestFilter;
  texture.needsUpdate=true;
  let x0,z0,yaw,lastLens;
  function update(p,lens){
    if(!contact||(p.x===x0&&p.z===z0&&p.yaw===yaw&&lens===lastLens))return;
    x0=p.x;z0=p.z;yaw=p.yaw;lastLens=lens;
    const [offset,,z]=lens;
    const c=Math.cos(p.yaw),s=Math.sin(p.yaw);
    const leftX=p.x+z*s-offset*c,leftZ=p.z+z*c+offset*s;
    const lensX=2*offset*c,lensZ=-2*offset*s;
    for(let i=0;i<count;i++){
      const side=((i+.5)/count-.5)/.82,ux=-s+side*c,uz=-c-side*s;
      for(let lamp=0;lamp<2;lamp++){
        const x=leftX+lamp*lensX,z=leftZ+lamp*lensZ;
        const initial=.18;
        const dist=initial+contact.rayDistance(x+ux*initial,z+uz*initial,ux,uz,51.5-initial);
        const value=Math.round(65535*dist/52);
        const byte=(i*2+lamp)*2;
        depth[byte]=value>>>8;
        depth[byte+1]=value&255;
      }
    }
    texture.needsUpdate=true;
  }
  return {texture,update};
}

// The finishes and buildings that the weather treats in their own way.
export const landmarks=(scene,m)=>({m,
  church:scene.getObjectByName('Crkva Uznesenja Blažene Djevice Marije'),
  ground:new Set([m.grass,m.pavers,m.stones,m.marking,m.roadPaintOverlay,m.asphalt,m['asphalt gravel'],m.carriageway,m.square,
    scene.getObjectByName('Kunagora')?.material])});

// How the weather treats a finish, judged by the first mesh that wears it:
// the key of the shader program, and its text. The finish is not changed
// here, so shader-links.js can ask before the town is complete.
export function weathering(mat,o,moving,{m,ground,church}){
  if(mat.userData.pool)return poolReflection(mat);
  const horizon=mat.userData.horizonTerrain;
  // Most cutouts are wire mesh and lettering, which stay as they are. Road
  // signs are cutouts too, and take the light of the lamps and the car.
  const plate=roadSigns.test(o.name),cutout=mat.alphaTest>.02;
  if(!mat.isMeshStandardMaterial||mat.transparent&&!horizon||cutout&&!plate)return null;
  if(cutout)return {key:mat.customProgramCacheKey()+'-road-sign',write(shader){
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 townPos;')
      .replace('#include <project_vertex>','#include <project_vertex>\n townPos=(modelMatrix*vec4(transformed,1.)).xyz;');
    shader.fragmentShader='#define TOWN_PLATE\n'+lightInputs+shader.fragmentShader
      .replace('#include <lights_fragment_end>','#include <lights_fragment_end>\n vec2 townXZ=townPos.xz;float townMirror=0.,townGlint=0.;\n'+nightLighting);
  }};
  const road=mat===m.carriageway,asphalt=mat===m.asphalt,windows=mat===m.casement;
  const roomGlass=mat.userData.roomGlazing,floodlit=o.parent===church;
  const roadPaint=mat===m.roadPaintOverlay;
  const paint=roadPaint||mat===m.marking,flags=mat===m.square||mat===m.pavers;
  const casting=o.name.startsWith(iron);
  const blades=(mat===m.trim||mat===m.solid)&&!moving;
  const grass=mat.map===m.grass.map||o.name.startsWith('grass inn ');
  const roadside=asphalt||mat===m.grass||mat===m['grass verge']||mat===m['asphalt gravel']||mat.defines?.TOWN_GRAVEL;
  const glazing=mat===m.glass;
  // The running streams stay open under snow.
  const stream=/^water (?:Kosteljina|Sopotnica)| water$/.test(o.name);
  const pane=windows||roomGlass||glazing||paint;
  // A car can stand in the shallows of the lake too.
  const pond=o.name.startsWith('pond ');
  const receiver=pond||mat.userData.ground||ground.has(mat)||/^(?:pavers |stones |marking )/.test(o.name);
  // Finishes made by surface() weather. Ground layers have their own wear.
  // Preserve graphics, glazing and the freshly rendered market façades.
  const clean=windows||roomGlass||glazing||cleanFinish.test(o.name)||
    (o.name.startsWith('plaster ')&&mat!==m.plaster);
  const weathered=!moving&&!clean&&mat.userData.patina===true&&(pond||!receiver);
  const roofing=weathered&&(mat===m.tiles||roofKind.test(o.name));
  const finish=(roadside?'-verge':'')+(weathered?roofing?'-roofing':'-patina':'')+(grass?'-grass':'')+(floodlit?'-church':'')+(casting?'-iron':'')+(stream?'-stream':'')+(blades?'-blades':'')+(plate?'-road-sign':'');
  // Equal keys share one program, so the key names every choice made above.
  const key=mat.customProgramCacheKey()+(roadPaint?'-road-paint':paint?'-precipitation-paint':flags?'-precipitation-paving':
    moving?'-vehicle-light':road?'-road':asphalt?'-apron':windows?'-casement':roomGlass?'-room-glass':glazing?'-glass':'-precipitation-v1')+
    finish+(receiver?'-car-shadow':'')+(mat.userData.tyreMud?'-tyre-mud':'');
  return {key,clean,receiver,write(shader){
    const defs=(receiver?'#define TOWN_GROUND\n':'')+(floodlit?'#define TOWN_CHURCH\n':'')+(glazing?'#define TOWN_GLASS\n':'')+(weathered?'#define TOWN_PATINA\n':'')+(roofing?'#define TOWN_ROOFING\n':'')+(windows?'#define TOWN_WINDOWS\n':'')+(roomGlass?'#define TOWN_ROOM_GLASS\n':'')+(paint?'#define TOWN_PAINT\n':'')+(flags?'#define TOWN_FLAGS\n':'')+(road?`#define TOWN_ROAD\n#define ROAD_MOUTHS ${roadMouths.length}\nuniform vec2 roadMouths[ROAD_MOUTHS];\n`:'')+(asphalt?'#define TOWN_APRON\n':'')+(mat.userData.lane?`#define TOWN_LANE (${mat.userData.lane})\n`:'')+(casting?'#define TOWN_IRON\n':'')+(plate?'#define TOWN_PLATE\n':'')+((road||asphalt||mat===m.square||mat===m.pavers)?'#define TOWN_TARMAC\n':'');
    shader.vertexShader=(pane?'varying vec2 paneUv;\n':'')+(roomGlass?'attribute float roomSeed; varying float windowSeed;\n':'')+'varying vec3 townPos;\n'+shader.vertexShader.replace('#include <worldpos_vertex>',`
      #include <worldpos_vertex>
      vec4 surfacePoint=vec4(transformed,1.);
      #ifdef USE_INSTANCING
        surfacePoint=instanceMatrix*surfacePoint;
      #endif
      townPos=(modelMatrix*surfacePoint).xyz;
    `);
    // The horizon already binds autumn for the crowns along its ridges.
    if((grass||roadside)&&!horizon){
      shader.uniforms.autumn=autumn;
      shader.fragmentShader='uniform float autumn;\n'+shader.fragmentShader;
    }
    if(grass||roadside){
      shader.uniforms.winterGrass=winterGrass;
      shader.fragmentShader='uniform float winterGrass;\n'+shader.fragmentShader;
    }
    if(blades)autumnStems(shader,'townBlade>.5');
    if(roadside)edgeCoordinates(shader,asphalt||mat===m['asphalt gravel']);
    if(blades)shader.vertexShader='varying float townBlade;\nuniform vec4 weather;\n'+shader.vertexShader
      .replace('#include <uv_vertex>','#include <uv_vertex>\n townBlade=step(uv.x,'+(bladeShift/2).toFixed(1)+');')
      .replace('#include <begin_vertex>','#include <begin_vertex>\n if(weather.x>.02&&(uv.x<'+(bladeShift*1.5).toFixed(1)+
        '||uv.x<'+(bladeShift/2).toFixed(1)+petals+'))transformed=vec3(0.);');
    if(paint)shader.vertexShader='uniform vec4 weather;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n'+buriedCracks);
    if(pane)shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\n paneUv=uv;'+(roomGlass?'\n windowSeed=roomSeed;':''));
    shader.fragmentShader=(roadPaint?'#define TOWN_ROAD_PAINT\n':'')+defs+(blades?'varying float townBlade;\n':'')+(pane?'varying vec2 paneUv;\n':'')+(roomGlass?'varying float windowSeed;\n':'')+lightInputs+patinaUniforms+shader.fragmentShader
      .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n'+(moving?'':(blades?dryBlades:'')+patina+wear+(grass?grassWear(horizon):'')+(roadside?roadWear:'')+(stream?deposit.replace('float cover=','float cover=0.*'):deposit)+(blades?bladeSky:'')))
      .replace('#include <lights_fragment_end>','#include <lights_fragment_end>\n'+
        (horizon?(grass?grassSheen(true):''):(moving?vehicleLighting:snowGlint+(grass?grassSheen(false):'')+daylightGlass+nightLighting)+patrolLighting+(receiver?patrolContact:'')));
    if(mat.userData.tyreMud)coatTyre(shader,mat.userData.tyreMud);
    // The opaque pass leaves alpha unused. A wet road keeps its mirror
    // strength in the lower half, clear of antialiased leaf edges.
    if(!moving)shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',
      '#include <opaque_fragment>\n if(townMirror*townMirrorStore>.02)gl_FragColor.a=.5-.5*townMirror;');
  }};
}

// Add a thin film of water and uneven settled snow in world metres. Roofs
// receive snow on the tiles, never on a vertical wall or a shop window.
export function weatherSurfaces(scene,m,noise,fountain,vehicle,contact,shade){
  const pool=streetLighting(scene,fountain.lamps),beams=beamRange(contact);
  const relief=groundRelief(scene,m.compact);
  breeze.lamps.value=pool.texture;
  const church=scene.getObjectByName('Crkva Uznesenja Blažene Djevice Marije');
  fountain.root.updateWorldMatrix(true,false);
  church.updateWorldMatrix(true,false);
  const vars={
    ridgeLight,fountainLit:fountain.lights.lit,
    fountainAt:{value:new T.Vector3().setFromMatrixPosition(fountain.root.matrixWorld)},
    churchFrame:{value:church.matrixWorld.clone().invert()},churchColorWash:{value:1},
    townRelief:{value:relief.texture},reliefFrame:{value:relief.frame},
    weather:{value:new T.Vector4()},winterMap:{value:noise},townLamps:{value:pool.texture},
    // w is the lightbar's strength, and a bare Vector4 would start it at 1.
    townCar:{value:new T.Vector4()},townPatrol:{value:new T.Vector4(0,0,0,0)},beamPose:{value:new T.Vector3()},
    townPatrolBody:{value:new T.Vector4(0,0,0,99)},
    beamLens:{value:new T.Vector2()},beamDepth:{value:beams.texture},festive:{value:0},townMirrorStore:mirrorStore,
    roadMouths:{value:roadMouths.map(p=>new T.Vector2(...p))}
  };
  const town=landmarks(scene,m),attached=new Set();
  function applyLighting(o,moving){
    if(!o.isMesh||o.isSkinnedMesh)return;
    for(const mat of Array.isArray(o.material)?o.material:[o.material]){
      const look=attached.has(mat)?null:weathering(mat,o,moving,town);
      if(!look)continue;
      attached.add(mat);
      if(look.clean)mat.userData.patina=false;
      const old=mat.onBeforeCompile;
      mat.customProgramCacheKey=()=>look.key;
      mat.onBeforeCompile=function(shader,renderer){
        old.call(this,shader,renderer);
        Object.assign(shader.uniforms,vars);
        look.write(shader);
        if(look.receiver)shade.bind(shader);
      };
    }
  }
  scene.traverse(o=>applyLighting(o,false));
  scene.traverse(o=>{if(o.isMesh&&o.material===leafMaterial())o.onBeforeShadow=leafShadow;});
  vehicle.traverse(o=>applyLighting(o,true));
  return {
    patrolLight(x,y,z,strength,body){
      vars.townPatrol.value.set(x,y,z,strength);
      const shadow=vars.townPatrolBody.value;
      if(body)shadow.set(body.position.x,body.position.y,body.position.z,body.rotation.y);
      else shadow.w=99;
    },
    set(w){
      pool.set(w);
      vars.festive.value=w.christmas?1:0;
      vars.churchColorWash.value=w.churchColorWash??1;
      breeze.night.value=w.solar.night;
      vars.weather.value.set(w.depth,w.wet,w.solar.night,0);
      winterGrass.value=liveWinterGrass(w);
      m.glow.emissiveIntensity=.34+w.solar.night*2.19;
    },
    update(p,y,active){
      vars.weather.value.w=active?.18+.82*vars.weather.value.z:0;
      vars.townCar.value.set(p.x,p.z,-Math.sin(p.yaw),-Math.cos(p.yaw));
      if(active){
        const tractor=p.vehicle==='tractor',lens=tractor?tractorBeam:fittingAnchors.headlamp;
        const base=tractor?y:vehicle.position.y;
        vars.beamPose.value.set(base+lens[1],Math.tan(vehicle.rotation.x),Math.tan(vehicle.rotation.z));
        vars.beamLens.value.set(lens[0],lens[2]);
        beams.update(p,lens);
      }
    }
  };
}
