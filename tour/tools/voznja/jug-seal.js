// The same batches still carry yards, footpaths and streets elsewhere in
// town. Mark only these road ribbons in UVs, retaining both local metres
// (wheel paths, seams) and world metres (aggregate, loose dirt).
export const sealOrigin=-7168;

// Local repairs seen looking along the road. Extents are estimates in
// station metres and signed offsets, independent of the direction of view.
// Reversed station limits denote a filled hole. Reversed lateral limits
// denote a patch whose top is breaking up, as on the Gorjakovo climb.
const repairs=[
  ['D',[3037,3045,-3.15,-.36],[3044,3051,.05,1.71]],
  ['D',[3115,3121,-2.67,-.36]],
  ['T',[1566,1578,-3.12,-.06]],
  ['T',[1639,1657,.02,3.06]],
  ['T',[1672,1685,-3.17,.02]],
  ['T',[1828,1845,-3.26,3.26]],
  ['T',[1932,1956,-1.7,.35]],
  ['T',[2120,2150,-.3,2.1]],
  ['T',[2222,2241,-1.34,1.41],[2241,2250,-3.29,-.01]],
  ['T',[2282,2307,-2.9,-.05]],
  ['T',[2308,2323,.01,3.13],[2329,2341,.05,3.29]],
  ['T',[2376,2389,-.05,3.1],[2392,2552,-1.75,.35]],
  ['T',[2791,2809,-2.8,-.7],[2862,2921,-1.4,.45]],
  ['C',[484,504,-2.44,2.44],[609,610.6,-.55,.5],[713,716.5,.3,2.35]],
  ['C',[1200,1216.7,1.37,2.43],[1207.3,1212.9,-2,1.34],[1205.3,1206.5,-1.6,-.45]],
  ['C',[1214.5,1217.9,-1.5,.1]],
  ['C',[1603,1611,-.28,.08],[1611,1614,-2.43,2.44]],
  ['C',[1672,1691,1.38,2.48],[1694,1697,-.81,1.82]],
  ['C',[3811,3812.9,-1.9,-.25],[3811.2,3812.8,.55,2.44],[3819.4,3820.6,-2.44,2.44]],
  ['C',[4142,4165,-2.44,-1.2],[4175,4210,.95,2.44]],
  ['C',[2122,2166,-2.3,-.45]],
  ['C',[2228,2262,1.15,2.42]],
  ['G',[2,182,-2.36,-1.34],[1099,1338,1.05,2.36]],
  ['G',[2445.5,2457,2.3,-.5],[2462.7,2465.2,-2.36,2.1],[2465.2,2474,-1.2,-2.36]],
  ['G',[2499,2534.5,-.36,-2.32],[2522.7,2522.3,-1.64,-1.08]],
  ['G',[2554,2572.5,-.9,-2.39],[2557,2560,1.31,2.42],[2579.5,2585.5,2.2,-.7]],
  ['G',[2871,2881,.67,2.39]],
  ['G',[3011,3034,.75,2.3],[3095.5,3106,-.35,2.05],[3181.4,3184.3,-.8,2.39]],
  ['W',[1414,1446,.08,2.85],[1583,1607,.1,2.8]],
  ['M',[5438.6,5443.4,-2.55,2.55]],
  ['V',[1051,1058,-1.96,2.01],[1224,1236,1.72,-1.86]],
];
// A single road quad can touch successive repairs. Keep adjacent records
// together, with an empty box terminating each road's list.
const cuts=[],runs={};
for(const [key,...group] of repairs){
  for(const [a,b,x,y] of group){
    (runs[key]??=[]).push({start:Math.min(a,b),end:Math.max(a,b),
      box:[(x+y)*.5,(a+b)*.5,(y-x)*.5,(b-a)*.5]});
  }
}
for(const list of Object.values(runs)){
  for(const run of list.sort((a,b)=>a.end-b.end)){
    run.first=cuts.length/4;
    cuts.push(...run.box);
  }
  cuts.push(0,0,0,0);
}
const cutBounds=new Float32Array(cuts);

// The colour attribute carries the half-width, reflectance and wear.
// Blue's integer part selects a repair, its fraction controls cracking.
// Keep this on the actual road surface so repairs also follow steep grades.
export function sealCourse(key,width,a,b,[,grey,wear]){
  let repair=0;
  for(const run of runs[key]??[]){
    if(a<run.end+.16&&b>run.start-.16){repair=run.first+1;break;}
  }
  // An unmarked road has no joint between separately laid lanes.
  const split=key==='D'||key==='T'||key==='W'||key==='M'||key==='L';
  // A negative reflectance marks ŽC 2151, which traffic keeps worn to four
  // wheel tracks in snow, on from Sopot.
  return [split?width:-width,key==='W'?-grey:grey,repair+wear];
}

// Preserve the material identity used for the sun, headlamps, snow, wet
// reflections and wheel contact. The untagged branch keeps its map code.
function localFinish(mat,name,coord,body,uniforms={},header=''){
  const previous=mat.onBeforeCompile,key=mat.customProgramCacheKey();
  mat.customProgramCacheKey=()=>key+'-jug-'+name;
  mat.onBeforeCompile=function(shader,renderer){
    Object.assign(shader.uniforms,uniforms);
    shader.fragmentShader=header+shader.fragmentShader
      .replace('#include <map_fragment>',`
        #if defined(TOWN_GROUND) && defined(USE_COLOR)
        vec2 ribbon=${coord}-vec2(${sealOrigin}.,0.);
        if(abs(ribbon.x)<12.){
          ${body}
        }else
        #endif
        {
          #include <map_fragment>`)
      .replace('#include <color_fragment>','#include <color_fragment>\n }');
    previous.call(this,shader,renderer);
  };
}

const asphalt=`
  float halfRoad=abs(vColor.r),split=step(0.,vColor.r);
  float ageing=fract(vColor.b);
  float grey=abs(vColor.g);
  jugTraffic=vec3(ribbon,step(vColor.g,0.));
  vec2 p=ribbon,ground=townPos.xz;
  float roadEdge=halfRoad-abs(p.x);
  // Longitudinal polishing, rough aggregate and clouding have independent
  // orientations. Keep the stone in world space even at a tight mitre.
  // Sample between the two deep cracks in Asphalt 02. Mirroring this
  // interval retains the small stones without a diagonal fault every 5 m.
  vec2 aggregate=ground*.235;
  aggregate.x=.174+abs(fract(aggregate.x*1.35)-.5)*.732;
  float grit=texture2D(map,aggregate).g;
  float chip=texture2D(seal,mat2(.4,.26,-.26,.4)*ground).g;
  float stain=texture2D(winterMap,ground*.0041).r-.5;
  float drift=texture2D(winterMap,ground*.0011).r-.5;
  float scuff=texture2D(winterMap,p*vec2(.056,.0023)).r-.5;
  float grain=clamp(grit-.107,-.067,.24);
  float sand=chip-.225;
  float fine=fwidth(p.x)+.002;
  float span=fwidth(p.y)+.003;
  float wear=max(.06,ageing+.2*drift);
  float aged=smoothstep(.04,.52,wear);
  float d=abs(p.x+.16*drift+.04*stain);
  float lane=mix(0.,halfRoad*.52,split);
  float path=abs(abs(d-lane)-.73);
  float polished=1.-smoothstep(.06,.53,path);
  float streak=texture2D(winterMap,p*vec2(.011,.00041)).r-.5;
  float course=1.+.09*drift+.049*stain+.135*streak+.065*scuff;
  course-=polished*(.175+.105*streak+.045*scuff)*mix(.63,1.,split);
  course-=split*(.052+.075*drift)*smoothstep(-.012,.012,p.x);
  course+=.27*clamp(roadEdge,-.45,0.);
  vec3 tone=mix(vec3(.927,.987,1.065),vec3(.98,1.,1.015),aged);
  tone=mix(tone,vec3(.984,1.,.964),1.-split);
  vec3 stone=grey*tone*course;
  stone+=vec3(.87,.87,.8)*(grain*(.42+.69*aged+.42*(1.-split))+sand*(.17+.08*aged));
  stone=max(stone,vec3(.036));

  // Tar poured into the construction joint wanders either side of the
  // painted line. Branches form where old courses start to separate.
  float shake=texture2D(winterMap,p*vec2(.009,.051)).r-.5;
  float tug=.17*stain+.05*scuff+.032*shake;
  float seam=p.x+.066+tug*(.44+ageing);
  float sealed=split*jugLine(seam,.013+.012*ageing,fine);
  float twin=jugLine(seam+.17*drift-.24*stain+.087,.02,fine);
  sealed=max(sealed,split*twin*smoothstep(.49,.91,wear+.27*stain));
  float branch=jugLine(p.x-.134-.28*drift+.085*scuff+.04*shake,.018,fine);
  sealed=max(sealed,split*branch*smoothstep(.63,.91,ageing+stain));
  float joint=1.-smoothstep(.01,.19,abs(seam));
  stone*=1.-.17*joint*split*aged;
  // Frost and trenching open short cross fractures and partial wheel
  // path splits. Evaluate their coverage in pixels to avoid distant moiré.
  float block=floor(p.y*.138);
  vec3 dice=fract(vec3(block,block+halfRoad,block*2.7)*vec3(.1031,.11369,.13787));
  dice+=dot(dice,dice.yzx+19.19);
  dice=fract((dice.xxy+dice.yzz)*dice.zyx);
  float crosscut=p.y-(block+.21+.58*dice.y)/.138+.21*p.x*(dice.z-.5)+tug;
  float across=jugLine(crosscut,.01+.012*ageing,span);
  across=max(across,.8*jugLine(crosscut+.38*stain+.14*drift,.013,span));
  across*=smoothstep(.1,.4,dice.x+ageing-.64)*smoothstep(-.22,.39,stain+ageing-.36)*aged;
  float splitAt=seam+sign(dice.z-.5)*(.5+1.6*dice.y)+.27*stain+.08*drift;
  float along=jugLine(splitAt,.007+.015*ageing,fine);
  along*=smoothstep(.19,.42,ageing+stain-.34)*(1.-smoothstep(2.2,3.58,abs(crosscut)));
  sealed=max(sealed,max(across,along));
  stone*=1.-sealed*(.43+.4*aged);
  // Isolated fills near the wheel paths of older local lanes. The
  // choice varies with the surroundings, even on equal-width tracks.
  float spot=length(vec2((p.x-sign(dice.z-.5)*(.57+.6*dice.y))*1.28,crosscut))+.1*stain+.047*shake;
  float fillSpot=1.-smoothstep(.19,.245+span,spot);
  stone*=1.-.33*fillSpot*(1.-split)*step(.39,ageing)*smoothstep(.89,.97,dice.x+.19*drift);

  // The cut edges feather into the old aggregate. A smooth central fill
  // darkens the interior, leaving a narrow irregular rim of bitumen.
  int first=int(vColor.b)-1;
  if(first>=0){
    for(int i=0;i<4;i++){
      vec4 box=jugCuts[first+i];
      if(box.z==0.)break;
      vec2 extent=abs(box.zw),delta=abs(p-box.xy);
      vec2 outside=delta-extent;
      float lip=box.w<0.?(length(delta/extent)-1.)*min(extent.x,extent.y)+.12*scuff:
        max(outside.x,outside.y);
      lip+=.044*shake+.13*grain+.042*stain;
      float blur=.008+.48*(outside.x>outside.y?fine:span);
      float relaid=1.-smoothstep(-blur,blur,lip);
      vec3 fill=grey*vec3(.599,.628,.67)*(.98+.23*stain)+.41*grain+.19*sand;
      if(box.z<0.){
        float spall=smoothstep(.19,.34,stain+.42*scuff-.52*shake+1.6*grain);
        fill=mix(fill,stone*1.17,spall);
        fill*=1.-.48*jugLine(outside.x+.19+stain*.14+tug,.012,fine);
      }
      stone=mix(stone,max(fill,vec3(.027)),relaid);
      stone*=1.-.36*jugLine(lip,.016,blur*2.)*smoothstep(-.27,.28,shake+stain);
    }
  }

  float crumble=roadEdge+.09*shake+.12*grain+.086*stain;
  float lip=(1.-smoothstep(.03,.16,crumble))*smoothstep(-.09,-.015,roadEdge);
  float dust=1.-smoothstep(.025,.43,abs(roadEdge)+.19*stain+.25*shake);
  stone+=vec3(.047,.036,.014)*dust;
  stone*=1.-.38*lip;
  diffuseColor.rgb*=stone;
`;

const gravel=`
  vec2 ground=townPos.xz;
  float wide=texture2D(winterMap,ground*.0022).r-.5;
  float tufts=texture2D(winterMap,ground*.022).r-.5;
  float grit=texture2D(winterMap,ground*.092).r-.5;
  float gravel=texture2D(map,ground*.453).g;
  float chip=texture2D(jugStone,vec2(.17+abs(fract(ground.x*.18)-.5)*.72,ground.y*.132)).g;
  vec3 grass=texture2D(jugGrass,ground*.303).rgb;
  grass*=vec3(.49,1.03,.46)*(.1+7.4*dot(grass,vec3(.3,.6,.1)));
  float lane=step(.1,vColor.r);
  float wheel=abs(abs(ribbon.x+.23*wide+.053*tufts)-.76);
  float track=1.-smoothstep(.055,.48,wheel);
  float edge=mix(ribbon.x,1.-(vColor.r-abs(ribbon.x))*2.2,lane);
  float mantle=edge+wide*1.16+tufts*.66+grit*.56+.48*(chip-.11);
  float grow=smoothstep(vColor.g-.21,vColor.g+.17,mantle);
  // A low grassy crown between two irregular beaten paths, with loose
  // limestone chips concentrated outside the compacted dusty ruts.
  float crown=.37-abs(ribbon.x+.16*wide)+.37*tufts+.4*grit+.29*wide;
  grow=max(grow,lane*smoothstep(-.06,.105,crown));
  vec3 bed=mix(vec3(.222,.198,.155),vec3(.325,.28,.198),lane);
  bed*=1.+.42*wide+.29*tufts+.18*grit;
  bed+=vec3(.95,.89,.76)*(.71*(gravel-.43)+1.4*clamp(chip-.11,-.09,.29));
  bed=mix(max(vec3(.033),bed),vec3(.322,.27,.198)*(1.+.25*wide+.34*grit),.54*track*lane);
  vec3 soil=vec3(.091,.077,.042)*(1.+.61*tufts+.52*grit);
  bed=mix(bed,soil,.66*smoothstep(.02,.84,mantle+.35-vColor.g));
  diffuseColor.rgb*=mix(bed,grass*(.91+.48*wide+.38*tufts+.46*grit),grow);
`;

const paint=`
  float scatter=texture2D(winterMap,townPos.xz*.137).r;
  float thin=texture2D(winterMap,townPos.xz*.0103).r;
  float chip=texture2D(winterMap,townPos.xz*.057).r;
  float rim=smoothstep(.68,1.,abs(ribbon.x));
  float flake=smoothstep(.63,.82,.42*scatter+.38*chip+.2*thin+rim*.147);
  diffuseColor.rgb*=mix(vColor.rgb*vec3(1.,1.015,1.06)*(.91+.21*scatter),vec3(.16,.16,.155),flake);
`;

export function finishJugRoads(m){
  localFinish(m.asphalt,'seal','vMapUv*5.3',asphalt,{jugCuts:{value:cutBounds}},`
    #define JUG_TRACKS
    vec3 jugTraffic=vec3(0.);
    uniform vec4 jugCuts[${cuts.length/4}];
    float jugLine(float x,float radius,float pixel){
      return clamp((radius-abs(x))/pixel+.5,0.,1.)*min(1.,2.*radius/pixel);
    }
  `);
  localFinish(m['asphalt gravel'],'grit','vMapUv/.32',gravel,
    {jugStone:{value:m.asphalt.map},jugGrass:{value:m.grass.map}},'uniform sampler2D jugStone,jugGrass;\n');
  localFinish(m.marking,'paint','paneUv',paint);
}
