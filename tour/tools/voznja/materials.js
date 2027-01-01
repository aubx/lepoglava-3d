import * as T from 'three';
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js';
import {paintSurface, surface, looseGravel} from './mesh.js';
import {randomSequence, site} from './site.js';
import {turfScan} from './land-cover.js';
import {finishJugRoads} from './jug-seal.js';

export const resource = file => new URL(__DRIVE_RESOURCES__[file],import.meta.url).href;

// Keep phone decodes bounded, but refill each slot independently. Preserve
// the catalogue order even if the last car arrives before the first one.
export async function loadAssets(files,limit,load){
  const values=[];
  let next=0;
  async function slot(){
    while(next<files.length){
      const index=next++;
      try{values[index]=await load(files[index]);}
      catch(error){next=files.length;throw error;}
    }
  }
  await Promise.all(Array.from({length:Math.min(limit,files.length)},slot));
  return values;
}

// The leaf atlas reads four source images during construction. Other
// finishes only need a texture object until the town is ready to draw.
// Clones of a texture share its Source, including the image filled in later.
export function loadSurfaceMaps(compact,leafSources) {
  const loader=new T.ImageLoader();
  const maps={},remaining=[];
  const files=Object.keys(__DRIVE_RESOURCES__).filter(file=>
    (['woodland.webp','radica2-north.webp','kolarija-poster.webp'].includes(file)||/\.(jpg|png)$/.test(file))&&!file.endsWith('_mobile.jpg'));
  for(const file of files){
    const name=file.split('.')[0];
    const texture=maps[name]=new T.Texture();
    if(!file.includes('_nor_gl'))texture.colorSpace=T.SRGBColorSpace;
    if(file.endsWith('.jpg'))texture.wrapS=texture.wrapT=T.RepeatWrapping;
    if(file==='radica2-north.webp')texture.flipY=false;
    if(!leafSources.includes(name))remaining.push(file);
  }
  async function load(file){
    const mobile=file.replace(/\.jpg$/,'_mobile.jpg');
    const asset=compact&&Object.hasOwn(__DRIVE_RESOURCES__,mobile)?mobile:file;
    const texture=maps[file.split('.')[0]];
    texture.image=await loader.loadAsync(resource(asset));
    texture.needsUpdate=true;
  }
  const leaves=Promise.all(leafSources.map(name=>load(name+'.png'))).then(()=>maps);
  const loadRest=()=>loadAssets(remaining,compact?4:remaining.length,load);
  return {maps,leaves,loadRest};
}

export function makeSurfaces(renderer,maps,compact) {
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  for(const texture of Object.values(maps))texture.anisotropy=maxAniso;
  maps['radica2-north'].anisotropy=Math.min(4,maxAniso);
  function material(id, scale, normal, options, cast=true) {
    const color=maps[id+'_diff'];
    color.repeat.setScalar(1/scale);
    if (!normal) return surface(color,options,cast);
    const relief=maps[id+'_nor_gl'];
    relief.repeat.copy(color.repeat);
    return surface(color,{normalMap:relief,normalScale:new T.Vector2(normal,normal),...options},cast);
  }
  const m={
    solid:surface(null),
    trim:surface(null,{roughness:.7,metalness:.09}),
    glass:surface(null,{roughness:.18,metalness:.26,envMapIntensity:1.84}),
    paint:surface(null,{roughness:.37,metalness:.23}),
    grass:material('grass_ground',3.3,.52,{roughness:1},false),
    asphalt:material('asphalt_02',5.3,.31,{roughness:.84},false),
    pavers:material('concrete_pavement',4.4,.48,{roughness:.91},false),
    stones:material('cobblestone_square',2.45,0,{roughness:.96},false),
    plaster:material('white_plaster_02',3.7,0,{roughness:.86}),
    tiles:material('clay_roof_tiles_02',3.1,.74,{roughness:.92}),
    bark:material('bark_brown_02',1.8,0,{roughness:.97}),
    marking:surface(null,{roughness:.83,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2},false),
    wood:surface(null,{roughness:.68}),
    water:surface(null,{metalness:.18,roughness:.11,transparent:true,opacity:.75,envMapIntensity:1.7},false),
    glow:surface(null,{emissive:0xffe6bf,emissiveIntensity:.62},false)
  };
  // Paint draws over the road but leaves its depth available to tyre marks
  // and contact shadows, even where an authored stripe sits above them.
  m.roadPaintOverlay=m.marking.clone();
  m.roadPaintOverlay.depthWrite=false;
  m.roadPaintOverlay.userData.order=1;
  m.kolarijaPoster=surface(maps['kolarija-poster'],{roughness:.8},false);
  m.grass.customProgramCacheKey=()=>'turf';
  m.grass.onBeforeCompile=turfScan;
  // The roadside hay shares the grass scan and the terrain's seasonal
  // lighting. Combine three different scales so the patch boundaries
  // disappear among fine clippings in low views across the fields.
  const meadow=m['grass meadow']=m.grass.clone();
  meadow.normalScale.setScalar(.71);
  meadow.customProgramCacheKey=()=>'hay';
  meadow.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      vec2 p=vMapUv;
      vec3 tuft=texture2D(map,p).rgb;
      vec3 hay=texture2D(map,mat2(.31,-.23,.23,.31)*p+.23).rgb;
      vec3 tips=texture2D(map,mat2(1.71,2.23,-2.23,1.71)*p+.1).rgb;
      vec3 turf=.42*tuft+.18*hay+.40*tips;
      float sun=smoothstep(.068,.189,dot(turf,vec3(.29,.57,.14)));
      float cut=smoothstep(.64,1.18,diffuseColor.r/diffuseColor.g);
      // The dry cuttings lie in streaks, with individual green tufts
      // surviving by the back edge of the walk.
      float stubble=cut*smoothstep(.037,.129,hay.r-.58*tips.g);
      diffuseColor.rgb*=mix(vec3(1.),vec3(1.13,.92,1.36),stubble);
      diffuseColor.rgb*=turf*mix(vec3(.33,.38,.36),vec3(1.32,1.49,1.06),sun);
    `);
  };
  // The north and south street builders run in distinct batches. Both
  // need the same aggregate and mesh from the first courtyard onwards.
  const gravel=paintSurface(256,256,ctx=>{
    const random=randomSequence(2907);
    ctx.fillStyle='#ada798';ctx.fillRect(0,0,256,256);
    for(let i=0;i<20000;i++){
      ctx.fillStyle='hsl(43 15% '+(43+random()*49)+'%)';
      ctx.fillRect(random()*256,random()*256,1+random()*3,1+random()*3);
    }
  });
  gravel.wrapS=gravel.wrapT=T.RepeatWrapping;
  gravel.repeat.setScalar(.32);
  m['asphalt gravel']=looseGravel(gravel,{roughness:.99});
  // The garden wire is much finer than the orange construction net.
  m.wire=surface(paintSurface(384,192,ctx=>{
    ctx.strokeStyle='#ffffff';
    ctx.lineWidth=1.35;
    for(let i=-192;i<576;i+=16){
      ctx.moveTo(i,0);ctx.lineTo(i+192,192);
      ctx.moveTo(i,0);ctx.lineTo(i-192,192);
    }
    ctx.stroke();
  }),{alphaTest:.28},false);
  m.solid.userData.compact=compact;
  // A sunlit wall that casts from its own face shades itself in fine level
  // rows, one per texel of the shadow map (Centar3-side 004 and 005). Walls
  // close around a house, so the far side alone gives the same shadow.
  m.plaster.shadowSide=T.BackSide;
  // The scanned plaster already includes dark stains. Keep the fine grain
  // but bring the larger patches closer to the average under the street dirt.
  m.plaster.customProgramCacheKey=()=>'town-plaster';
  m.plaster.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      diffuseColor.rgb*=mix(vec3(.271,.247,.197),texture2D(map,vMapUv).rgb,.54);
    `);
  };
  // Plain clay tiles hang in staggered courses. Each course shades the top
  // of the one below and every tile has fired and weathered to its own tone.
  // The scanned clay keeps its colour and grain beneath that pattern.
  // A dull vertex tint marks an old roof: single tiles have gone brown, grey
  // and black with lichen (Centar 041, Trg 001 and 004).
  m.tiles.normalScale.setScalar(.4);
  m.tiles.customProgramCacheKey=()=>'tiles';
  m.tiles.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      vec3 clay=texture2D(map,vMapUv).rgb;
      clay=mix(vec3(dot(clay,vec3(.34,.38,.28))),clay,.56);
      vec2 lay=vMapUv*3.1;
      float course=lay.y/.31,row=floor(course),up=course-row;
      float column=lay.x/.19+.5*mod(row,2.),across=fract(column);
      float fired=fract(sin(dot(vec2(floor(column),row),vec2(127.1,311.7)))*43758.5453);
      vec2 grain=fwidth(vec2(course,column));
      float seen=1.-smoothstep(.28,.85,max(grain.x,grain.y));
      float side=min(across,1.-across);
      float lap=.58*smoothstep(.8,.92,up)+.26*(1.-smoothstep(.02,.07,side))*(.4+.6*(1.-up))
        +.34*(1.-smoothstep(.0,.2,side))*(1.-smoothstep(.0,.24,up))-.14*(1.-smoothstep(.0,.1,up));
      float tone=mix(.93,(.83+.3*fired-.3*step(.93,fired))*(1.-lap)*1.16,seen);
      float dull=smoothstep(.42,.7,vColor.g/max(vColor.r,.01))*(1.-smoothstep(.7,.84,dot(vColor.rgb,vec3(.3,.5,.2))));
      vec3 baked=clay*tone*vColor.rgb;
      float crust=mix(.5,smoothstep(.2,.8,fract(fired*7.3)),seen),shadeOf=mix(.95,.5+1.1*fract(fired*23.7),seen);
      vec3 worn=dot(baked,vec3(.3,.5,.2))*mix(vec3(1.62,1.18,.86),vec3(1.24,1.2,1.02),crust)*shadeOf*1.2;
      diffuseColor.rgb*=mix(baked,worn,.85*dull)/max(vColor.rgb,.01);
    `);
  };
  m.carriageway=m.asphalt.clone();
  for(const key of ['asphalt','carriageway']){
    const main=key==='carriageway';
    const mat=m[key];
    mat.customProgramCacheKey=()=>key;
    mat.onBeforeCompile=shader=>{
      shader.uniforms.seal={value:maps.asphalt_04_diff};
      shader.fragmentShader=`uniform sampler2D seal;
        // Smooth noise between -.5 and .5 that dies away below two pixels.
        float speck(vec2 p){
          vec2 i=floor(p),f=p-i,w=fwidth(p);
          f=f*f*(3.-2.*f);
          vec4 h=fract(sin(mod(i.x+vec4(0.,1.,0.,1.),977.)*12.9898+mod(i.y+vec4(0.,0.,1.,1.),991.)*78.233)*43758.5453);
          return (mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y)-.5)*(1.-smoothstep(.45,1.4,max(w.x,w.y)));
        }
`+shader.fragmentShader
        .replace('#include <map_fragment>',`
          vec2 pos=vMapUv*5.3;
          // The Sopot roads carry whole repeats as well: along the road on the
          // carriageway, eastward on aprons and repairs (sopot-road-seal.js).
          // The count tells an even seal, a fatigued one, an oily climb and
          // coarse chippings.
          float western=${main?'floor(max(0.,pos.y)/5300.)':'step(2600.,pos.x)'};
          ${main?'pos.y':'pos.x'}-=5300.*western;
          ${main?`
          // An offset of 32 m across the lane selects the course of DC206 past
          // Kostel, and of 64 m the single lane of K-9 (kostel-road-surface.js).
          float rural=step(16.,pos.x),lone=step(48.,pos.x);
          pos.x-=32.*(rural+lone);
          `:''}
          // Štruka and its side roads carry an offset of 400 whole repeats, or
          // of 1500 along the gaps in their kerbs (struka-street.js).
          float zone=step(pos.y,-1500.),gap=step(pos.y,-5000.);
          pos.y+=2120.*zone+5830.*gap;
          vec2 small=vMapUv+vec2(.016*sin(pos.y*.64)+.052*sin(pos.y*.095),.28);
          vec4 aggregate=texture2D(map,small);
          // A dark tint marks a new course, which has not cracked yet
          // (Dobrava 067 and 078 to 082).
          float fresh=0.;
          #ifdef USE_COLOR
          fresh=1.-smoothstep(.64,.8,vColor.g);
          aggregate.rgb=max(aggregate.rgb,fresh*vec3(.078,.079,.076));
          #endif
          vec4 smoothPatch=texture2D(seal,vec2(.68,.75)*vMapUv+.19*aggregate.xy);
          float blendMask=sin(pos.y*.217+.51*pos.x)+cos(pos.x*.81-.135*pos.y)+.41*sin(pos.y*.61);
          float crack=mix(.22,.72,smoothstep(-.4,1.8,blendMask));
          vec3 binder=mix(smoothPatch.rgb*vec3(.39,.406,.433),aggregate.rgb,crack);
          binder*=.97+.16*sin(.145*pos.x-.33*pos.y)*cos(pos.y*.068);
          // Utility trenches are reinstated in rectangles that have bleached
          // almost to the tone around them. Their cut edges wander and only
          // show in places. About one plot of the surface in eight has one.
          vec2 plot=(pos+vec2(4.1,0.))/vec2(8.3,19.),lot=floor(plot);
          vec4 dice=fract(sin(vec4(dot(lot,vec2(127.1,311.7)),dot(lot,vec2(269.5,183.3)),
            dot(lot,vec2(419.2,371.9)),dot(lot,vec2(71.7,113.5))))*43758.5453);
          vec2 reach=(abs(fract(plot)-.28-.44*dice.xy)-.05-.19*dice.zw)*vec2(8.3,19.);
          float trench=max(reach.x,reach.y)+.09*aggregate.x+.03*sin(pos.y*2.3+pos.x*3.1),soft=min(.15,length(fwidth(pos)))+.03;
          float laidHere=step(dice.x+dice.w,.5),relaid=(1.-smoothstep(-soft,soft,trench))*laidHere;
          binder=mix(binder,(binder*.62+smoothPatch.rgb*.15)*(.84+.24*dice.y),relaid);
          binder*=1.-.3*laidHere*smoothstep(-.3,.7,sin(pos.y*.9+pos.x*1.7+dice.z*6.))*(1.-smoothstep(.0,.02+soft,abs(trench)))/(1.+soft*9.);
          // Frost opens ragged cracks across the lane every few metres. Most
          // stop short of the far edge (Goricka 006, Kolarija 006).
          float slot=floor(pos.y/7.3),chance=fract(sin(slot*127.1+floor(pos.x/9.)*311.7)*43758.5453);
          float rift=pos.y-7.3*(slot+.32+.36*chance)-.22*sin(pos.x*1.3+chance*40.)-.07*sin(pos.x*5.7+chance*90.)-.16*(aggregate.x-.5);
          float fine=fwidth(rift)+.0005;
          float open=clamp((.009-abs(rift))/fine+.5,0.,1.)*min(1.,.018/fine);
          open*=step(.45,chance)*smoothstep(-.35,.3,sin(pos.x*.8+chance*60.)+.7*chance);
          binder*=1.-.5*open*(1.-fresh);
          // The surface dressing towards Sopot is close and even, and a shade
          // warmer than the town's. Tone comes with the vertices, one stretch
          // at a time. Grain fades out at the distance where it would shimmer.
          if(western>.5){
            // Both scans are cracked, and their cracks would repeat across every
            // lane. The chippings are computed, and each size of grain fades
            // before it can shimmer.
            vec2 bed=vec2(pos.x+7.*western,pos.y);
            float fineGrain=speck(bed*31.)*.36+speck(bed.yx*vec2(11.3,12.7))*.15;
            float chip=speck(bed*67.)*.5+speck(bed*4.3+3.)*.08;
            float cloud=speck(bed*vec2(.9,.47))+.7*speck(bed*vec2(.37,.16)+9.);
            // Speckle and slow changes of tone measured in the street views.
            float plain=${main?'step(western,1.5)+step(2.5,western)*step(western,3.5)':'.5'};
            vec3 dressed=vec3(.1084,.1062,.1018)*(1.+(.6+.4*plain)*(fineGrain+chip)+(.06+.05*plain)*cloud);
            ${main?`
            // Traffic draws long faint streaks. The wheels leave the binder a
            // little darker, and grit bleaches the last hand's width.
            float streak=speck(vec2(bed.x*4.1,bed.y*.083))+.6*speck(vec2(bed.x*9.7,bed.y*.21));
            float beside=abs(pos.x)+.05*sin(pos.y*.31)+.03*sin(pos.y*.83),path=abs(abs(beside-1.62)-.7);
            float coarse=step(3.5,western),oily=step(2.5,western)*(1.-coarse),tired=step(1.5,western)*step(western,2.5);
            // Open grey chippings in black binder round the hairpin.
            float stone=speck(bed*23.);
            dressed*=1.+coarse*(.85*stone+.5*chip);
            // How dark the wheel paths are, and exactly where they run, changes slowly.
            float shift=.12*sin(pos.y*.047)+.07*sin(pos.y*.113+2.),rut=path-shift;
            float polish=(.06+.05*sin(pos.y*.031+1.3*sign(pos.x)))*(1.-coarse)+.04*oily;
            dressed*=1.+(.08+.04*plain)*streak-polish*exp(-rut*rut*9.);
            dressed*=1.-.3*oily*exp(-pow((beside-1.5)/.52,2.))*(1.+1.2*streak);
            dressed*=mix(vec3(1.),vec3(1.14,1.12,1.06),smoothstep(2.32,2.72,beside+.35*cloud+.08*sin(pos.y*1.9)));
            float laneSeam=fwidth(pos.x)+.002;
            dressed*=1.-.2*clamp((.008-abs(pos.x-.11-.02*sin(pos.y*.9)))/laneSeam+.5,0.,1.)*min(1.,.016/laneSeam)*smoothstep(.1,.6,sin(pos.y*.083));
            // The old seal below the hairpin has crazed in the wheel paths.
            dressed=mix(dressed,mix(dressed,aggregate.rgb*1.02,.62)*(1.-.12*exp(-path*path*5.)),tired);
            dressed*=1.-.42*tired*open;
            `:''}
            binder=dressed;
            roadRelief=${main?'.03+.37*tired':'.05'};
          }
          // A warm tint marks loose stone and earth, which has no cracks.
          #ifdef USE_COLOR
          float loose=smoothstep(1.21,1.27,vColor.r/max(vColor.b,.01));
          if(loose>0.){
            vec3 stones=max(texture2D(map,mat2(.62,.31,-.31,.62)*vMapUv).rgb,vec3(.064,.062,.057));
            binder=mix(binder,stones*(.58+3.1*dot(stones,vec3(.33))),loose);
          }
          #endif
          // Summer sun has bleached the bitumen to a warm light grey
          // (Trg 001 and 025, Centar2 033). The footways are browner.
          vec3 bleached=${main?'vec3(1.92,2.01,1.88)':'vec3(1.88,1.94,1.76)'};
          ${main?`
          // A negative longitudinal UV marks the finer seal on the newer
          // industrial roads. Its repairs are placed from the survey.
          if(pos.y<0.){
            // The scan has cracks that the new seal has not (Struka5 011, 025).
            vec3 chips=max(texture2D(map,mat2(1.98,.83,-.83,1.98)*vMapUv).rgb,zone*vec3(.078,.083,.074));
            float grain=dot(smoothPatch.rgb,vec3(.31,.56,.13));
            float dust=smoothstep(2.36,3.03,abs(pos.x)+.13*blendMask+grain*.18);
            // Pale sand lies in the last hand's width before the kerb.
            float sand=(zone-gap)*smoothstep(2.67,2.98,abs(pos.x)+.075*blendMask+.5*(grain-.3));
            vec3 fresh=vec3(.035+grain*.192)*vec3(1.035,1.018,1.04)+chips*.217;
            binder=mix(fresh,binder,.045)+vec3(.027,.023,.014)*dust+vec3(.092,.082,.061)*sand;
            binder*=1.-.21*(1.-zone)*smoothstep(2.93,3.,abs(pos.x));
            bleached=vec3(1.48,1.56,1.59);
          }
          if(western<.5){
          float lane=abs(pos.x)+.083*sin(pos.y*.11);
          float wear=abs(abs(lane-1.752)-.745);
          binder*=1.-.137*exp(-wear*wear*4.44);
          // Dust and grit settle along the kerb, outside the wheels.
          binder*=mix(vec3(1.),vec3(1.15,1.12,1.03),smoothstep(2.3,3.,lane+.05*blendMask)*step(0.,pos.y));
          binder*=mix(1.,.8,smoothstep(3.21,3.8,abs(pos.x)));
          // Each lane was laid as its own mat. The joint between them opens
          // in places and the two sides age to slightly different greys.
          float laid=sin(floor(pos.y/47.)*5.3);
          binder*=1.+.045*laid*smoothstep(-.03,.03,pos.x);
          float centre=fwidth(pos.x)+.002;
          binder*=1.-.42*clamp((.012-abs(pos.x-.03*sin(pos.y*.9)))/centre+.5,0.,1.)*min(1.,.024/centre)
            *smoothstep(-.5,.1,sin(pos.y*.071)+.5*sin(pos.y*.23))*(1.-zone)*(1.-fresh);
          }
          // Even, fine asphalt, a little polished under the wheels. The cracks
          // and repairs of this road are laid out from the survey instead.
          if(rural>.5){
            // The floor closes the cracks of the scan. A fine second reading of
            // the seal gives single stones close to the car, and its mipmaps
            // fade them into the plain tone further away.
            vec3 chips=max(texture2D(map,mat2(2.31,.97,-.97,2.31)*vMapUv).rgb,vec3(.112,.11,.105));
            float speck=clamp((dot(texture2D(seal,mat2(5.13,2.27,-2.27,5.13)*vMapUv).rgb,vec3(.31,.56,.13))-.235)*2.3,-.5,.5);
            float grain=dot(texture2D(seal,mat2(1.62,-.71,.71,1.62)*vMapUv).rgb,vec3(.31,.56,.13));
            float cloud=dot(texture2D(seal,vec2(.043,.021)*vMapUv.yx).rgb,vec3(.31,.56,.13));
            float track=lone>.5?abs(abs(pos.x)-.78):abs(abs(abs(pos.x)-1.5)-.72);
            float edge=(lone>.5?2.08:3.14)-abs(pos.x);
            vec3 even=(vec3(.062+.13*grain)+chips*.31)*(1.+.85*speck);
            even*=1.+.55*(cloud-.3)+.02*sin(pos.y*.19+pos.x*.4)+.015*sin(pos.y*.73);
            even*=1.-.065*exp(-track*track*9.);
            even=mix(even,even*vec3(1.17,1.13,1.02),1.-smoothstep(.1,.42,edge+.12*blendMask*.3));
            #ifdef USE_COLOR
            even=mix(even,chips*(1.+.9*speck)*vec3(1.7,1.72,1.78),smoothstep(1.2,1.25,vColor.r/max(vColor.b,.01)));
            #endif
            binder=even;
            bleached=vec3(1.62,1.65,1.6);
          }
          // Snow is worn off in the two tracks of a single lane.
          pos.x=mix(pos.x,sign(pos.x)*min(abs(pos.x)+.227,1.752),lone);
          `:`
          // The narrow asphalt walks in the industrial zone are finer
          // and sandier. Their UV origin is west of the terrain bounds.
          if(pos.x< -3000.){
            vec3 grit=texture2D(map,mat2(.79,2.1,-2.1,.79)*vMapUv).rgb;
            float grey=dot(smoothPatch.rgb,vec3(.31,.56,.13));
            binder=.09*binder+.14*grit+vec3(.041+.22*grey)*vec3(1.095,1.022,.95);
            bleached=vec3(1.48,1.56,1.59);
          }
          `}
          diffuseColor.rgb*=binder*bleached;
        `)
        // The relief of the cracked scan would show through the close seal.
        .replace('#include <normalmap_pars_fragment>',`#include <normalmap_pars_fragment>
          float roadRelief=1.;
          #define normalScale (normalScale*roadRelief)
        `);
    };
  }
  // Dappled stains on the sand-coloured square pavers and hairline grout.
  const rand=randomSequence(26234);
  const tileMap=paintSurface(1024,1024,(ctx,w,h)=>{
    ctx.fillStyle='#6d655b';
    ctx.fillRect(0,0,w,h);
    for(let i=0;i<16;i++)for(let j=0;j<8;j++){
      // Each slab weathers to its own shade and the sand joints stay dark.
      const left = (i%2)*64+j*128, c=203+Math.round(rand()*31),warm=Math.round(rand()*9);
      ctx.fillStyle='rgb('+c+','+(c-3-warm*.4)+','+(c-11-warm)+')';
      ctx.fillRect(left+1.4,i*64+1.4,125.4,61.4);
      if(left>900) ctx.fillRect(-62.6,i*64+1.4,125.4,61.4);
    }
    const grid=ctx.getImageData(0,0,ctx.canvas.width,ctx.canvas.height);
    for(let j=0;j<grid.data.length;j+=4){
      const offset=rand()*24-12+(rand()<.006?-67:0);
      for(let k=0;k<3;k++)grid.data[j+k]+=offset;
    }
    ctx.putImageData(grid,0,0);
  },compact?.5:1);
  tileMap.wrapS=tileMap.wrapT=T.RepeatWrapping;
  tileMap.repeat.setScalar(1/1.845);
  tileMap.anisotropy=maxAniso;
  m.square=surface(tileMap,{roughness:.86},false);
  // The plaza itself is laid in pale concrete slabs, in courses that curve
  // around the church like the dark sett bands (owner's square photographs).
  // The brick map above remains for the museum footway cloned from this
  // finish and for the shop footways well away from the square.
  const speck=randomSequence(4107);
  const grain=paintSurface(256,256,(ctx,w,h)=>{
    const pixels=ctx.createImageData(ctx.canvas.width,ctx.canvas.height);
    for(let j=0;j<pixels.data.length;j+=4){
      const tone=224+speck()*22-11+(speck()<.008?-52:0);
      pixels.data[j]=pixels.data[j+1]=pixels.data[j+2]=tone;
      pixels.data[j+3]=255;
    }
    ctx.putImageData(pixels,0,0);
  });
  grain.wrapS=grain.wrapT=T.RepeatWrapping;
  grain.anisotropy=maxAniso;
  const [churchX,churchZ]=site(524,322);
  m.square.customProgramCacheKey=()=>'plaza-slabs';
  m.square.onBeforeCompile=shader=>{
    shader.uniforms.slabGrain={value:grain};
    shader.fragmentShader='uniform sampler2D slabGrain;\n'+shader.fragmentShader.replace('#include <map_fragment>',`{
      vec2 slabAt=vMapUv*1.845-vec2(${churchX},${churchZ});
      float slabRadius=max(length(slabAt),.01);
      vec2 outward=slabAt/slabRadius,slabDx=dFdx(slabAt),slabDy=dFdy(slabAt);
      // Size of this fragment across and along the courses, in metres.
      float acrossSpan=abs(dot(slabDx,outward))+abs(dot(slabDy,outward))+.0002;
      float alongSpan=abs(slabDx.x*outward.y-slabDx.y*outward.x)+abs(slabDy.x*outward.y-slabDy.y*outward.x)+.0002;
      float course=slabRadius/.4,courseRow=floor(course),courseUp=course-courseRow;
      // Each 40 cm course closes on whole metres of one 60 cm and one 40 cm slab.
      float modules=max(3.,floor(6.2832*(courseRow+.5)*.4+.5));
      float lead=fract(sin(courseRow*91.7)*43758.5453);
      float station=(atan(slabAt.y,slabAt.x)/6.2832+.5+lead)*modules;
      float unit=mod(floor(station),modules),within=fract(station);
      float order=fract(sin(dot(vec2(unit,courseRow),vec2(127.1,311.7)))*43758.5453);
      float split=order<.5?.6:.4,second=step(split,within);
      float slabLength=mix(split,1.-split,second),slabStart=split*second;
      float fired=fract(sin(dot(vec2(unit+.37*second,courseRow),vec2(269.5,183.3)))*43758.5453);
      float metre=6.2832*slabRadius/modules;
      float headGap=min(within-slabStart,slabStart+slabLength-within)*metre;
      float bedGap=min(courseUp,1.-courseUp)*.4;
      // Box-filter the 1 cm joints so they thin out evenly with distance.
      float joint=max(min(clamp((.005-bedGap)/acrossSpan+.5,0.,1.),.01/acrossSpan),
        min(clamp((.005-headGap)/alongSpan+.5,0.,1.),.01/alongSpan));
      float seen=1.-smoothstep(.16,.55,max(acrossSpan,alongSpan));
      vec3 slab=texture2D(slabGrain,vMapUv*.97).rgb*vec3(.932,.935,.89);
      slab*=mix(1.,.93+.12*fired,seen)*mix(vec3(1.),vec3(1.012,1.,.972),seen*step(.72,fired));
      // Before the museum the slabs lie square to its door, 60 cm each way, with
      // every second row pink on the approach (Centar 008).
      vec2 doorAt=slabAt-vec2(${-22.6875-churchX},${36.275-churchZ});
      const vec2 aside=vec2(.1936,-.9811),ahead=vec2(.9811,.1936);
      vec2 court=vec2(dot(doorAt,aside)+1.35,dot(doorAt,ahead));
      if(court.x>-11.4&&court.x<5.4&&court.y>0.&&court.y<21.){
        vec2 cell=court/.6,edge=.6*(.5-abs(fract(cell)-.5));
        vec2 span=vec2(abs(dot(slabDx,aside))+abs(dot(slabDy,aside)),abs(dot(slabDx,ahead))+abs(dot(slabDy,ahead)))+.0002;
        vec2 seam=min(clamp((.005-edge)/span+.5,0.,1.),.01/span);
        joint=max(seam.x,seam.y);
        cell=floor(cell);
        float kiln=fract(sin(dot(cell,vec2(269.5,183.3)))*43758.5453);
        float pink=mix(.5,mod(cell.y,2.),1.-smoothstep(.25,.9,span.y))*step(0.,court.x);
        slab=texture2D(slabGrain,vMapUv*.97).rgb*mix(vec3(.94,.905,.83),vec3(.9,.795,.695),pink)*mix(1.,.92+.13*kiln,seen);
      }
      diffuseColor.rgb*=slabRadius<200.?slab*(1.-.6*joint):texture2D(map,vMapUv).rgb;
    }`);
  };
  const ao=paintSurface(128,128,(ctx,w,h)=>{
    const g=ctx.createRadialGradient(64,64,0,64,64,63.8);
    for(const [t,a] of [[0,1],[.27,.85],[.50,.5],[.78,.14],[1,0]])g.addColorStop(t,'rgba(17,19,21,'+a+')');
    ctx.fillStyle=g;
    ctx.fillRect(0,0,w,h);
  });
  // Flat decals have no back faces to sort, so one pass draws the same
  // picture without the second draw and program lookup per tile.
  m.shade=new T.MeshBasicMaterial({map:ao,transparent:true,opacity:.61,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  Object.assign(m.shade.userData,{cast:false,receive:false,order:1});
  // Read by the weathering pass. Hidden from loops over the finishes.
  Object.defineProperty(m,'compact',{value:compact});
  finishJugRoads(m);
  return {m,maps};
}

export async function loadSky() {
  const sky=await new HDRLoader().loadAsync(resource('sky_mobile.hdr'));
  sky.mapping=T.EquirectangularReflectionMapping;
  return sky;
}
