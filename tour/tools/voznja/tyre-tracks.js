import * as T from 'three';
import {axle} from './suspension.js';
import {weatherNoise} from './sky.js';

const halfTrack = .58;
// Half-widths include the loose shoulder beside the contact patch.
const carWidth = .112, frontWidth = .085, rearWidth = .186;
const lugPitch = 2*Math.PI*.62/20; // IMT 539 rear radius and lugs per side
const surfaceOffset = .024;
const stationX = [-halfTrack,-halfTrack,halfTrack,halfTrack];
const stationZ = [-axle/2,axle/2,-axle/2,axle/2];
const fieldCell = .40;
const cellKey = (x,z) => x*65536+z;
const clamp = T.MathUtils.clamp;
const smooth = T.MathUtils.smoothstep;

function trackMaterial(clock, snow, depth, field, compact) {
  const material = new T.MeshStandardMaterial({
    roughness:.80, metalness:0, transparent:true, depthWrite:false,
    polygonOffset:true, polygonOffsetFactor:-1, polygonOffsetUnits:-1,
  });
  material.customProgramCacheKey = () => compact ? 'snow-tracks-mobile' : 'snow-tracks';
  material.onBeforeCompile = shader => {
    shader.uniforms.trackWeatherClock=clock;
    shader.uniforms.trackSnow=snow;
    shader.uniforms.trackDepth=depth;
    shader.uniforms.trackSnowField=field;
    shader.vertexShader=`
      attribute vec4 track;
      attribute float tread;
      varying vec4 roadTrack;
      varying float tyre;
      varying float trackRange;
      varying vec2 trackGround;
    `+shader.vertexShader
      .replace('#include <begin_vertex>',`
        #include <begin_vertex>
        roadTrack=track;
        tyre=tread;
        trackGround=position.xz;
      `)
      .replace('#include <project_vertex>',`
        #include <project_vertex>
        trackRange=length(mvPosition.xyz);
      `);
    shader.fragmentShader=`
      uniform float trackWeatherClock,trackSnow,trackDepth;
      uniform sampler2D trackSnowField;
      varying vec4 roadTrack;
      varying float tyre;
      varying float trackRange;
      varying vec2 trackGround;
    `+shader.fragmentShader
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        float age=trackWeatherClock-roadTrack.z;
        float life=1.-smoothstep(.13,1.,age);
        float distanceFade=1.-smoothstep(${compact?'54.,92.':'71.,128.'},trackRange);
        float edge=min(.13,fwidth(roadTrack.x)*.47);
        if(life*distanceFade<.008)discard;
        bool muddy=trackSnow<.008;
        float drift=0.;
        if(!muddy){
          drift=texture2D(trackSnowField,trackGround*.0048).r*.52+
          texture2D(trackSnowField,trackGround*.033).r*.36+
          texture2D(trackSnowField,trackGround*.194).r*.12;
        }
        float localCover=smoothstep(.20,.52,trackDepth*.84+drift*.52-.251);
        float along=roadTrack.y;
        float grit=fract(sin(dot(floor(vec2(along*88.,roadTrack.x*17.)),vec2(13.71,71.19)))*42731.739);
        float grainShade=.94+.055*sin(along*5.3+.36)+.047*sin(along*13.9);
        float feather=.047*sin(along*36.)+.061*sin(along*12.7)+.078*(grit-.5);
        float across=abs(roadTrack.x+.032*sin(along*5.7));
        float shoulder=smoothstep(.57,.74,across)*(1.-smoothstep(.83+feather,1.,across));
        float detail=1.-smoothstep(8.,27.,trackRange);
        vec3 packedSnow=vec3(.274,.325,.378)*grainShade;
        vec3 churned=vec3(.704,.763,.825)*(1.+.10*(grit-.5));
        float imprint=roadTrack.w;
        if(muddy&&(tyre<3.5)&&(abs(tyre)>2.5||(tyre>.5&&tyre<1.5))){
          // As the coating thins, isolated patches of tread still leave
          // dark flecks. Anchor the gaps to the print, not the camera.
          float stain=.5+.24*sin(along*37.+roadTrack.x*5.2+trackGround.x)
                         +.18*sin(along*76.-roadTrack.x*9.7+trackGround.y)+.32*(grit-.5);
          float bare=.7-imprint;
          float contact=smoothstep(bare-.12,bare+.12,stain);
          imprint=sqrt(imprint)*mix(.12,1.,contact);
        }
        if(tyre>3.5){
          float rubber=1.-smoothstep(.59+feather-edge,.91+feather+edge,across);
          diffuseColor.rgb=mix(vec3(.015,.016,.018),vec3(.039,.042,.044),grit);
          diffuseColor.a=rubber*(.66+.26*grit)*roadTrack.w*life*distanceFade;
        }else if(abs(tyre)>1.5){
          // The two rows of rear lugs are half a pitch apart. Keep their
          // inner ends pointing towards the bonnet even when reversing.
          float lateral=roadTrack.x*sign(tyre);
          float phase=(along*sign(tyre)+abs(lateral)*.158)/${lugPitch};
          float blur=min(.28,fwidth(phase)*.45);
          float bar=abs(fract(phase+.5*step(0.,lateral))-.5);
          float lug=1.-smoothstep(.085-blur,.155+blur,bar);
          float rim=1.-smoothstep(.03,.095+blur,abs(bar-.17));
          float bed=1.-smoothstep(.68+feather*.55-edge,.87+feather*.55+edge,across);
          float print=mix(.26,lug,detail);
          if(muddy){
            vec3 earth=mix(vec3(.048,.022,.009),vec3(.16,.086,.034),grit);
            diffuseColor.rgb=earth*grainShade*(1.-.55*print+.35*rim*detail);
            // On hard ground the raised bars deposit clumps, leaving
            // open asphalt between them. Soil also takes the casing.
            float base=abs(tyre)>2.5?.09:.44;
            diffuseColor.a=bed*mix(base,.99,print)+shoulder*.13;
          }else{
            diffuseColor.rgb=mix(packedSnow*1.35,churned,shoulder)*
              (1.-.59*print+.34*rim*detail);
            diffuseColor.a=trackSnow*localCover*(bed*(.54+.46*print)+shoulder*.38);
          }
          diffuseColor.a*=life*distanceFade*imprint;
        }else if(tyre>.5){
          // Three narrow steering ribs, shallower than the rear print.
          float rib=abs(abs(roadTrack.x)-.42);
          float lines=1.-detail*.85*(1.-smoothstep(.05,.14+edge,rib));
          float bed=1.-smoothstep(.58-edge,.78+edge,across);
          diffuseColor.rgb=muddy?vec3(.106,.06,.025)*grainShade:packedSnow;
          diffuseColor.a=(muddy?.4:trackSnow*localCover*.45)*lines*bed*life*distanceFade*imprint;
        }else{
          float packed=1.-smoothstep(.42+feather-edge,.76+feather+edge,across);
          // Narrow longitudinal tread ribs match the small road tyres. Soften
          // their edges at distance to keep the bands from flickering.
          float ribs=abs(sin((roadTrack.x+.023*sin(along*29.))*18.5));
          float grooves=(1.-smoothstep(.12,.45,ribs))*(1.-smoothstep(.39,.55,across))*detail;
          vec3 compressed=packedSnow*(1.+.236*(grit-.5)-.14*grooves);
          diffuseColor.rgb=mix(compressed,churned,clamp(across*.18+shoulder*.81,0.,1.));
          if(muddy){
            float tread=abs(fract(along*9.-across*.42)-.5);
            float cleat=(1.-smoothstep(.07,.17,tread))*detail;
            vec3 soil=mix(vec3(.058,.029,.012),vec3(.17,.092,.032),grit);
            diffuseColor.rgb=soil*grainShade*(1.+.42*cleat-.23*grooves);
            packed*=1.-.24*cleat;
          }
          diffuseColor.a*=(muddy?.87:trackSnow*localCover)*life*distanceFade*roadTrack.w
            *(packed*(.79+.06*grooves)+shoulder*.24);
        }
        if(diffuseColor.a<.004)discard;
      `);
  };
  return material;
}

/**
 * Add the player's four contact trails. Ground returns {height,soft}, as in
 * contact.ground. Updates run after runningGear with the game clock in seconds
 * and return the tractor's current rear mud loads for the spray pass, if active.
 */
export function createTracks(scene,ground,compact=false) {
  const capacity=compact?2900:5800;
  const interval=compact?.33:.255;
  const stride=8, quadSize=stride*4;
  const data=new Float32Array(capacity*quadSize);
  const buffer=new T.InterleavedBuffer(data,stride).setUsage(T.DynamicDrawUsage);
  const normals=new Float32Array(capacity*12);
  for(let i=1;i<normals.length;i+=3)normals[i]=1;
  const index=new Uint16Array(capacity*6);
  for(let i=0;i<capacity;i++){
    const a=4*i;
    index.set([a,a+1,a+2,a+1,a+3,a+2],i*6);
  }
  const geometry=new T.BufferGeometry();
  geometry.setIndex(new T.BufferAttribute(index,1));
  geometry.setAttribute('position',new T.InterleavedBufferAttribute(buffer,3,0));
  geometry.setAttribute('track',new T.InterleavedBufferAttribute(buffer,4,3));
  geometry.setAttribute('tread',new T.InterleavedBufferAttribute(buffer,1,7));
  geometry.setAttribute('normal',new T.BufferAttribute(normals,3));
  geometry.setDrawRange(0,0);
  const clock={value:0}, snow={value:0}, depth={value:0}, field={value:null};
  const mesh=new T.Mesh(geometry,trackMaterial(clock,snow,depth,field,compact));
  mesh.name='Tragovi guma';
  mesh.frustumCulled=false;
  mesh.receiveShadow=true;
  mesh.visible=false;
  mesh.renderOrder=1;
  mesh.userData.noCollision=true;
  scene.add(mesh);

  // The footprint index only covers stamps in the ring. It prevents the
  // second axle from painting a darker copy on top of a straight track.
  const cells=new Map();
  const segments=new Float32Array(capacity*5);
  const storedKeys=new Float64Array(capacity);
  const wheels=Array.from({length:4},(_,i)=>({
    index:i,rear:i%2===1,width:carWidth,
    anchored:false,rubber:false,x:0,z:0,carry:0,length:0,knot:null,mud:0,stamp:-1,
  }));
  const rearMud=[0,0];
  const tyreMud=[0,0,0,0];
  let tractor=false;
  let head=0, size=0, written=0, stamps=0, direction=0, rate=.0025, previous=null, frameTime=null;
  let lastStamp=-Infinity, mudPickup=.7;

  function release(wheel) {
    wheel.anchored=false;
    wheel.knot=null;
    wheel.carry=0;
    wheel.stamp=-1;
  }

  function disconnect() {
    previous=null;
    direction=0;
    for(const wheel of wheels){
      release(wheel);
      wheel.rubber=false;
    }
  }

  // Draw the last piece up to where the tyre is now, even if it did not
  // reach a full stamp.
  function finish(wheel) {
    const last=wheel.knot;
    if(last&&wheel.carry>.068){
      const dx=wheel.x-last.x,dz=wheel.z-last.z,span=Math.hypot(dx,dz);
      if(span>.05){
        const ux=dx/span,uz=dz/span;
        wheel.length+=span;
        const end=crossSection(wheel.x,wheel.z,ux,uz,wheel,last.load);
        if(end)emit(last,end,ux,uz,wheel);
      }
    }
    release(wheel);
  }

  function clear() {
    disconnect();
    cells.clear();
    head=size=0;
    lastStamp=-Infinity;
    buffer.clearUpdateRanges();
    geometry.setDrawRange(0,0);
    mesh.visible=false;
  }

  function set(w) {
    const wasSnow=snow.value>=.008;
    depth.value=clamp(w.depth??0,0,1);
    snow.value=smooth(depth.value,.23,.61);
    const fall=clamp(w.snow??0,0,1);
    const rain=clamp(w.rain??0,0,1);
    rate=.0025+.020*fall**.93+.020*rain;
    mudPickup=.7+.3*rain;
    if(wasSnow!==(snow.value>=.008)){
      clear();
      tyreMud.fill(0);
      for(const wheel of wheels)wheel.mud=0;
    }
    if(snow.value>=.008){
      field.value??=weatherNoise();
      if(size)mesh.visible=true;
    }
  }

  function covered(x,z,dx,dz,rear) {
    const ix=Math.floor(x/fieldCell), iz=Math.floor(z/fieldCell);
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
      const group=cells.get(cellKey(ix+i,iz+j));
      if(!group)continue;
      for(const slot of group){
        // A wider agricultural tyre overprints the steering ribs.
        if(rear&&Math.abs(data[slot*quadSize+7])<1.5)continue;
        const offset=slot*5;
        if(clock.value-segments[offset+4]>.52)continue;
        const ax=segments[offset], az=segments[offset+1];
        const bx=segments[offset+2]-ax, bz=segments[offset+3]-az;
        const squared=bx*bx+bz*bz;
        const direction=dx*bx+dz*bz;
        if(direction*direction<.95*squared)continue;
        const px=x-ax, pz=z-az;
        const t=(px*bx+pz*bz)/squared;
        if(t<-.13||t>1.13)continue;
        const lateral=(px*bz-pz*bx);
        if(lateral*lateral<.0026*squared)return true;
      }
    }
    return false;
  }

  function crossSection(x,z,dx,dz,wheel,load) {
    const {length,width}=wheel;
    const nx=-dz*width,nz=dx*width;
    const left=ground(x-nx,z-nz),right=ground(x+nx,z+nz);
    if(!Number.isFinite(left.height+right.height)||Math.abs(left.height-right.height)>.155)return null;
    let soft=!!left.soft;
    if(snow.value<.008&&soft!==!!right.soft){
      if(!tractor)return null;
      // A wide tyre can straddle the verge for metres on a shallow turn.
      // Follow the same contact point as the suspension while it crosses.
      soft=!!ground(x,z).soft;
    }
    return {
      x,z,nx,nz,length,load,soft,
      left:left.height+surfaceOffset,right:right.height+surfaceOffset,
    };
  }

  // A run fades in over its first stamp and out over its last. Otherwise a
  // rear tyre leaving the front tyre's line in a bend starts as a cut block.
  function emit(from,to,dx,dz,wheel) {
    if(stamp(from,to,dx,dz,wheel)){
      wheel.stamp=stamps;
      return;
    }
    const behind=stamps-wheel.stamp;
    if(wheel.stamp>=0&&behind<size){
      const slot=(head-1-behind+2*capacity)%capacity;
      for(const corner of [2,3])data[slot*quadSize+corner*stride+6]=0;
      buffer.addUpdateRange(slot*quadSize,quadSize);
      buffer.needsUpdate=true;
    }
    wheel.stamp=-1;
  }

  function stamp(from,to,dx,dz,wheel) {
    const fresh=wheel.stamp<0;
    const mx=(from.x+to.x)*.5,mz=(from.z+to.z)*.5;
    if(from.nx*to.nx+from.nz*to.nz<wheel.width**2*.42||
      Math.max(Math.abs(from.left-to.left),Math.abs(from.right-to.right))>.24)return false;
    if(wheel.rubber&&(from.soft||to.soft))return false;
    if(!tractor&&snow.value<.008&&from.soft!==to.soft)return false;
    if(Math.max(from.load,to.load)<.015)return false;
    if(covered(mx,mz,dx,dz,tractor&&wheel.rear))return false;
    // Store the profile with the quad so changing vehicles leaves old prints intact.
    // 0 road tyre, 1 steering ribs, ±2 rear rut, ±3 rear mud transfer, 4 rubber.
    const transfer=snow.value<.008&&(!from.soft||!to.soft);
    const tread=wheel.rubber?4:!tractor?0:!wheel.rear?1:(direction||1)*(transfer?3:2);
    if(size===capacity){
      const key=storedKeys[head],group=cells.get(key);
      group.delete(head);
      if(!group.size)cells.delete(key);
    }else size++;
    let at=head*quadSize;
    for(const sample of [from,to]){
      const load=fresh&&sample===from?0:sample.load;
      data[at++]=sample.x-sample.nx;
      data[at++]=sample.left;
      data[at++]=sample.z-sample.nz;
      data[at++]=-1;
      data[at++]=sample.length;
      data[at++]=clock.value;
      data[at++]=load;
      data[at++]=tread;
      data[at++]=sample.x+sample.nx;
      data[at++]=sample.right;
      data[at++]=sample.z+sample.nz;
      data[at++]=1;
      data[at++]=sample.length;
      data[at++]=clock.value;
      data[at++]=load;
      data[at++]=tread;
    }
    const offset=head*5;
    segments[offset]=from.x;
    segments[offset+1]=from.z;
    segments[offset+2]=to.x;
    segments[offset+3]=to.z;
    segments[offset+4]=lastStamp=clock.value;
    const key=cellKey(Math.floor(mx/fieldCell),Math.floor(mz/fieldCell));
    let group=cells.get(key);
    if(!group){group=new Set();cells.set(key,group);}
    group.add(head);
    storedKeys[head]=key;
    head=(head+1)%capacity;
    written++;
    stamps++;
    return true;
  }

  // A tractor still prints the coating between its lugs after the loose
  // clods stop flying. Use the same amount that colours this wheel.
  const deposit=wheel=>tractor?tyreMud[wheel.index]:wheel.mud;

  function moveWheel(wheel,x,z,ride,spin,skid) {
    if(!ride||!Number.isFinite(ride.hub+ride.surface)||ride.hub-ride.surface>.034){
      // End at the last grounded sample. No part of the strip continues
      // across the subsequent jump.
      finish(wheel);
      return;
    }
    if(skid&&ground(x,z).soft)skid=0;
    if(wheel.rubber!==Boolean(skid)){
      finish(wheel);
      wheel.rubber=Boolean(skid);
    }
    const dx=x-wheel.x,dz=z-wheel.z;
    const span=Math.hypot(dx,dz);
    const x0=wheel.x,z0=wheel.z;
    // Let a crawl add up to a measurable step.
    if(wheel.anchored&&span<.001)return;
    wheel.x=x;
    wheel.z=z;
    if(!wheel.anchored){
      wheel.anchored=true;
      return;
    }
    const ux=dx/span,uz=dz/span;
    const load=skid||clamp(.84+.16*spin+1.25*(ride.hub-(ride.body??ride.hub)),.71,1);
    if(!wheel.knot){
      wheel.knot=crossSection(x0,z0,ux,uz,wheel,load);
      if(!skid&&wheel.knot&&snow.value<.008&&!wheel.knot.soft)wheel.knot.load*=deposit(wheel);
      wheel.carry=0;
    }
    let travelled=interval-wheel.carry;
    while(travelled<=span){
      wheel.length+=interval;
      const next=crossSection(x0+ux*travelled,z0+uz*travelled,ux,uz,wheel,load);
      if(next&&snow.value<.008){
        // Pickup and cleaning depend on contact distance, not speed or frame rate.
        // Each tyre retains its load while airborne or stationary.
        const deep=tractor&&wheel.rear;
        if(next.soft)wheel.mud=Math.min(deep?1:mudPickup,wheel.mud+interval*(deep?.44:.24));
        else wheel.mud=Math.max(0,wheel.mud-interval*(deep?.048:.075));
        // Soil packed in the grooves outlasts the loose mud shed on the road.
        if(tractor){
          const i=wheel.index;
          if(next.soft)tyreMud[i]=Math.min(1,tyreMud[i]+interval*(wheel.rear?.30:.25));
          else tyreMud[i]=Math.max(0,tyreMud[i]-interval/(wheel.rear?50:35));
        }
        if(!skid&&!next.soft)next.load*=deposit(wheel);
      }
      if(wheel.knot&&next)emit(wheel.knot,next,ux,uz,wheel);
      wheel.knot=next;
      travelled+=interval;
    }
    wheel.carry=span-travelled+interval;
  }

  const carriesMud=wheel=>wheel.mud>.005;
  const needsGround=wheel=>carriesMud(wheel)||tyreMud[wheel.index]>0;

  function update(p,time) {
    if(!Number.isFinite(time))return;
    const dt=frameTime===null?0:time-frameTime;
    frameTime=time;
    clock.value+=Math.min(180,Math.max(0,dt))*rate;
    if(size&&clock.value-lastStamp>1.015)clear();
    if(tractor!==(p.vehicle==='tractor')){
      disconnect();
      tractor=p.vehicle==='tractor';
      tyreMud.fill(0);
      for(const wheel of wheels){
        wheel.mud=0;
        wheel.width=tractor?(wheel.rear?rearWidth:frontWidth):carWidth;
      }
    }
    // Nothing prints on the bed of the lake, and the water cleans the tyres.
    if(p.afloat){
      if(previous)disconnect();
      tyreMud.fill(0);
      for(const wheel of wheels)wheel.mud=0;
      return;
    }
    // Clean tyres need no terrain queries on pavement. Dirty tyres continue
    // sampling the road until their carried mud has worn away.
    const skid=snow.value<.008&&(p.brakeSlip||0)>.055
      ?p.brakeSlip*(1-.45*(p.wet||0)):0;
    if(snow.value<.008&&!skid&&!p.soft&&!wheels.some(wheel=>wheel.rubber||needsGround(wheel))){
      if(previous)disconnect();
      return;
    }
    const {x,z,yaw,speed,suspension}=p;
    if(!Number.isFinite(x+z+yaw+speed)||!suspension||dt<0){
      disconnect();
      return;
    }
    const start=head;
    written=0;
    // Standing still keeps the trail attached to the tyres. Changing
    // direction ends it where the car turned back.
    const way=Math.abs(speed)<.02?direction:Math.sign(speed);
    if(way*direction<0)wheels.forEach(finish);
    direction=way;
    if(previous){
      const heading=yaw-previous.yaw;
      const turn=Math.abs(Math.atan2(Math.sin(heading),Math.cos(heading)));
      const limit=Math.min(8,.32+Math.max(Math.abs(speed),Math.abs(previous.speed))*(dt+.035));
      if(dt>.28||previous.suspension!==suspension||
        turn>Math.max(.21,dt*2.55)||Math.hypot(x-previous.x,z-previous.z)>limit){
        disconnect();
      }
    }
    previous={x,z,yaw,speed,suspension};
    const c=Math.cos(yaw),s=Math.sin(yaw);
    const spin=Math.min(1,(p.drivePower||0)**2+.45*(p.drift||0));
    for(let i=0;i<4;i++){
      const u=stationX[i],v=stationZ[i];
      moveWheel(wheels[i],x+c*u+s*v,z-s*u+c*v,suspension[i],i%2?spin:0,skid);
    }
    if(written){
      const first=Math.min(written,capacity-start);
      buffer.addUpdateRange(start*quadSize,first*quadSize);
      if(written>first)buffer.addUpdateRange(0,(written-first)*quadSize);
      buffer.needsUpdate=true;
      geometry.setDrawRange(0,size*6);
      mesh.visible=true;
    }
    if(tractor&&(carriesMud(wheels[1])||carriesMud(wheels[3]))){
      rearMud[0]=wheels[1].mud;
      rearMud[1]=wheels[3].mud;
      return rearMud;
    }
  }

  return {set,update,clear,tyreMud};
}
