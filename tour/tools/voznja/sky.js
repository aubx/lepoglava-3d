import * as T from 'three';
import {randomSequence} from './site.js';

// A wrapping, band-limited noise field used by the cloud layer, thin water
// film and patchy snow cover. Shared across the entire town.
export function weatherNoise(){
  const rand=randomSequence(62953),size=256;
  const bytes=new Uint8Array(size*size);
  for(let i=0;i<bytes.length;i++)bytes[i]=Math.round(255*rand());
  const map=new T.DataTexture(bytes,size,size,T.RedFormat);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.generateMipmaps=true;
  map.magFilter=T.LinearFilter;
  map.minFilter=T.LinearMipmapLinearFilter;
  map.needsUpdate=true;
  return map;
}

export function buildSky(scene,texture,noise){
  const u={dome:{value:texture},pattern:{value:noise},ray:{value:new T.Vector3()},
    veil:{value:new T.Vector4()},horizon:{value:new T.Color()},wind:{value:new T.Vector2()}};
  const sky=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms:u,depthTest:true,depthWrite:false,
    vertexShader:`
      varying vec3 direction;
      void main(){
        vec3 dir=vec3(position.xy/vec2(projectionMatrix[0][0],projectionMatrix[1][1]),-1.);
        direction=dir*mat3(viewMatrix);
        gl_Position=vec4(position.xy,1.,1.);
      }
    `,
    fragmentShader:`
      varying vec3 direction;
      uniform sampler2D dome;
      uniform sampler2D pattern;
      uniform vec3 ray;
      uniform vec4 veil;
      uniform vec3 horizon;
      uniform vec2 wind;
      float detail(vec2 uv) { return texture2D(pattern,uv).r; }
      // Smooth value noise from the same texels. One fetch per octave.
      float billow(vec2 p){
        vec2 f=fract(p);
        return texture2D(pattern,(floor(p)+f*f*(3.-2.*f)+.5)*.00390625).r;
      }
      // Rotate alternating octaves to break up the square noise lattice.
      // Only the three broadest scales cast shade through a cloud.
      const mat2 turn=mat2(.8,.6,-.6,.8);
      float heap(vec2 p){
        return .5*billow(p)+.24*billow(turn*p*2.32+vec2(7.3,2.9))
          +.14*billow(p*5.16+vec2(1.7,9.2));
      }
      void main(){
        vec3 d=normalize(direction);
        float cloud=veil.x;
        float fog=veil.y;
        float day=veil.z;
        float night=veil.w;
        float h=clamp(d.y,0.,1.);
        vec2 st=vec2(atan(d.z,d.x)*.15915494+.4255,asin(clamp(d.y,-1.,1.))*.31830988+.5);
        float toward=clamp(dot(d,ray),0.,1.);
        float low=1.-smoothstep(.0,.54,abs(ray.y));
        vec2 uv=d.xz/(.174+h)*.0196+wind;
        float f=0.;
        vec3 base=vec3(0.);
        // Both cloud weights are zero below the start of the cloud layer.
        if(cloud>.115){
          base=texture2D(dome,fract(st)).rgb;
          f=.52*detail(uv)+.26*detail(uv*2.99)+.144*detail(uv*8.6)+.076*detail(uv*23.1);
        }
        // The HDR captures broken cloud. Only reveal it when the forecast
        // actually calls for cloud, leaving a blue Rayleigh gradient below.
        float layer=smoothstep(.115,.68,cloud);
        float clearDay=(1.-layer)*smoothstep(.08,.58,ray.y)*(1.-fog);
        float air=exp(-h*4.35);
        vec3 blue=mix(vec3(.036,.202,.723),vec3(.66,1.23,2.38),air);
        // The summer views stay blue almost down to the hills, with
        // a paler sky towards the sun. Keep the low-sun and HDR gradients.
        vec3 deep=mix(vec3(.086,.139,.399),vec3(.192,.614,2.12),air);
        blue=mix(blue,deep+vec3(.059,.088,.15)*toward*toward,clearDay);
        blue+=vec3(.36,.44,.47)*pow(toward,9.);
        float coverage=smoothstep(.74-.37*cloud,.91-.33*cloud,f);
        vec3 clear=mix(blue,min(base*1.91,vec3(3.25)),layer*(.29+.71*coverage));
        // A shallower projection lets cumulus keep some height as they
        // recede. Fine wisps soften their edges and fade into distant air.
        float fair=smoothstep(.0,.075,cloud)*(1.-smoothstep(.30,.62,cloud));
        if(fair>0.&&d.y>.025){
          vec2 q=d.xz*(2./(h+.23))+vec2(7.,3.)+wind*430.;
          float mass=heap(q);
          float fringe=.08*billow(turn*q*14.1)+.04*billow(q*38.1);
          float field=mass+fringe;
          float edge=.655-.15*smoothstep(.06,.34,cloud);
          float body=smoothstep(edge+.01,edge+.13,field);
          if(body>0.){
            // A second sample towards the light picks out sunlit tops.
            // Use the same fringe for highlights and the silhouette.
            vec2 lit=ray.xz*.125-d.xz*.17;
            float rim=mass-heap(q+lit);
            float depth=smoothstep(edge+.02,edge+.16,field);
            float bright=clamp(.25+5.2*rim+3.*fringe-.23*depth,.0,1.);
            vec3 heapColour=mix(vec3(.30,.39,.57),vec3(2.73,2.67,2.51),bright*bright);
            heapColour=mix(heapColour,vec3(3.1,2.5,1.9),.35*low*bright);
            clear=mix(clear,heapColour,body*fair*smoothstep(.025,.19,h));
          }
        }
        vec3 grey=mix(vec3(.36,.44,.55),vec3(1.48,1.60,1.73),smoothstep(.1,.94,f));
        float density=smoothstep(.42,1.,cloud*(.84+.54*f));
        vec3 daytime=mix(clear,grey,density);
        float amber=pow(toward,4.)*low*(1.-density*.73);
        daytime=mix(daytime,vec3(2.35,.86,.205),.88*amber);
        daytime+=vec3(1.6,1.3,1.)*pow(toward,64.)*(1.-density);
        daytime+=vec3(8.,6.5,4.35)*smoothstep(.99991,.999986,toward)*(1.-density);
        vec3 twilight=mix(vec3(.006,.011,.036),vec3(.086,.119,.204),1.-sqrt(h));
        if(night>0.&&cloud<1.){
          float star=smoothstep(.988,1.,texture2D(pattern,floor(st*vec2(1840.,920.))/256.).r);
          vec2 p=fract(st*vec2(1840.,920.))-.5;
          twilight+=vec3(.55,.63,.79)*star*exp(-dot(p,p)*60.)*night*h*(1.-cloud);
        }
        vec3 color=mix(twilight,daytime,day*(1.-.33*low));
        // Summer haze is brightest just above the skyline. The far ridges,
        // which fade to the fog colour, then stand darker against the sky.
        vec3 glare=horizon*(1.+day*(1.-.6*cloud)*(1.-fog)*vec3(.78,.62,.44)*smoothstep(-.012,.05,d.y));
        float mist=1.-smoothstep(-.027,.118+.43*fog,d.y);
        color=mix(color,glare,.96*mix(mist,mist*mist,clearDay));
        color=mix(color,glare,day*(1.-fog)*.5*(1.-clearDay)*(1.-smoothstep(.02,.42,d.y)));
        color=mix(color,horizon,fog*.42);
        // Two blue ranges beyond the modelled hills, as on the skyline of
        // the vineyard views. They exist only in clear air.
        float clearAir=(1.-smoothstep(.12,.45,cloud))*(1.-smoothstep(0.,.2,fog));
        if(clearAir>0.&&d.y<.07){
          vec2 around=normalize(d.xz+vec2(.00001));
          float rise=d.y/length(d.xz+vec2(.00001));
          float far=.008+.026*billow(around*2.7+vec2(11.3,4.1))+.010*billow(around*8.3+vec2(2.2,8.6));
          float near=.001+.021*billow(around*4.3+vec2(5.4,1.7))+.008*billow(around*12.1+vec2(9.1,3.3));
          float foot=smoothstep(-.016,-.003,rise);
          color=mix(color,horizon*vec3(.70,.80,.98),.62*clearAir*foot*(1.-smoothstep(far-.0012,far+.0012,rise)));
          color=mix(color,horizon*vec3(.52,.66,.80),.66*clearAir*foot*(1.-smoothstep(near-.0012,near+.0012,rise)));
        }
        gl_FragColor=vec4(color,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  }));
  // The sky writes far-plane color only after opaque geometry has filled
  // the depth buffer. Transparent water, glass and the horizon blend over it.
  sky.renderOrder=100;
  sky.frustumCulled=false;
  sky.name='Nebo nad Pregradom';
  scene.add(sky);
  let speed=0,x=0,z=0;
  return {
    set(w){
      const s=w.solar;
      u.ray.value.set(s.x,s.y,s.z);
      u.veil.value.set(w.cloud,w.haze,s.day,s.night);
      u.horizon.value.copy(scene.fog.color).multiplyScalar(1.43);
      speed=.000019+w.wind*.0000043;
      x=Math.sin(w.windAngle);z=-Math.cos(w.windAngle);
    },
    advance(dt){
      u.wind.value.x+=dt*speed*x;
      u.wind.value.y+=dt*speed*z;
    }
  };
}

// Particles live on a world-aligned torus around the observer. Turning the
// camera reveals snow already falling beside the car, with normal depth tests
// against the bodywork, roofs and trees. Rain uses thin slanted segments.
export function precipitation(scene,compact){
  const rand=randomSequence(36728);
  const viewport=new T.Vector4();
  const u={clock:{value:0},gust:{value:new T.Vector2()},day:{value:1},pixels:{value:600}};
  const make=snow=>{
    const cap=(snow?9800:7400)*(compact?.45:1);
    const stride=snow?1:2;
    const pos=[],size=[];
    for(let i=0;i<cap;i++){
      const radius=rand(),x=rand()-.5,y=rand()-.5,z=rand()-.5;
      for(let j=0;j<stride;j++){
        pos.push(x,y,z);
        size.push(radius,j);
      }
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geo.setAttribute('flake',new T.Float32BufferAttribute(size,2));
    const mat=new T.ShaderMaterial({
      defines:snow?{SNOW:1}:{},uniforms:u,transparent:true,depthWrite:false,
      // Blend colour only, so falling drops leave the stored road film intact.
      blending:T.CustomBlending,blendSrc:T.SrcAlphaFactor,blendDst:T.OneMinusSrcAlphaFactor,
      blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor,
      vertexShader:`
        attribute vec2 flake;
        uniform float clock,day,pixels;
        uniform vec2 gust;
        varying float opacity;
        void main(){
          float t=clock;
          float seed=flake.x;
          vec3 shift=vec3(gust.x,0.,gust.y);
          #ifdef SNOW
            shift=shift*.71+vec3(.51*sin(seed*119.+t),-1.08-seed*1.34,.32*cos(seed*207.-t));
          #else
            shift=shift*.69+vec3(.0,-8.7-seed*3.47,0.);
          #endif
          vec3 area=vec3(29.,16.,29.);
          vec3 travel=vec3(gust.x,shift.y,gust.y)*t;
          #ifdef SNOW
            travel.xz+=shift.xz;
          #endif
          vec3 delta=mod(area*position+travel-cameraPosition+area*.5,area)-area*.5;
          float d=length(delta);
          // Both ends of a rain segment use the same delta. Neither a flake
          // nor a segment with zero opacity needs to reach the rasterizer.
          if(d<=1.2||d>=14.4){
            gl_Position=vec4(0.,0.,2.,1.);
            gl_PointSize=1.;
            opacity=0.;
            return;
          }
          vec3 p=cameraPosition+delta+shift*flake.y*.024;
          opacity=smoothstep(1.2,2.38,d)*(1.-smoothstep(8.2,14.4,d))*(.36+.64*seed);
          gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
          #ifdef SNOW
            gl_PointSize=clamp((.010+.019*seed)*pixels*projectionMatrix[1][1]/max(.5,gl_Position.w),1.1,14.);
          #endif
        }
      `,
      fragmentShader:`
        varying float opacity;
        uniform float day;
        void main(){
          #ifdef SNOW
            float alpha=opacity*(1.-smoothstep(.19,.51,length(gl_PointCoord-.5)))*.94;
            vec3 c=vec3(.78,.89,1.)*(.44+day*.98);
          #else
            float alpha=opacity*.46;
            vec3 c=vec3(.58,.68,.83)*(.22+day*.79);
          #endif
          gl_FragColor=vec4(c,alpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `
    });
    const object=snow?new T.Points(geo,mat):new T.LineSegments(geo,mat);
    object.name=snow?'Pahulje':'Kiša';
    object.frustumCulled=false;
    object.renderOrder=12;
    object.visible=false;
    // A view cropped to part of the frame keeps the flakes the same size.
    object.onBeforeRender=drawn=>{u.pixels.value=drawn.getCurrentViewport(viewport).w;};
    scene.add(object);
    return value=>{
      object.visible=value>.002;
      geo.setDrawRange(0,Math.floor(value*cap)*stride);
    };
  };
  const flakes=make(true),rain=make(false);
  return {
    set(w){
      const wind=Math.min(8.2,w.wind/5.4);
      u.gust.value.set(-Math.sin(w.windAngle)*wind,Math.cos(w.windAngle)*wind);
      u.day.value=w.solar.day;
      flakes(w.snow);rain(w.rain);
    },
    update(t){u.clock.value=t;}
  };
}
