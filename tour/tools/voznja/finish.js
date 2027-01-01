import * as T from 'three';
import {FullScreenQuad} from 'three/addons/postprocessing/Pass.js';
import {lookState,mirrorStore} from './air.js';
import {wearers} from './shader-links.js';

const vertex=`
  varying vec2 uv0;
  void main(){
    gl_Position=vec4(position.xy,0.,1.);
    uv0=uv;
  }
`;
const macros=`
  varying vec2 uv0;
  uniform sampler2D depths;
  uniform vec2 pixel;
  uniform vec2 clipping;
  uniform vec2 viewScale,viewShift;
  float metres(float depth) {
    return clipping.x/(1.-depth*(1.-clipping.x/clipping.y));
  }
  float depthAt(vec2 uv) {return metres(texture2D(depths,uv).r);}
  vec3 unproject(vec2 uv, float d) {return vec3((2.*uv-1.+viewShift)*viewScale*d,-d);}
`;
const contact=macros+`
  // At silhouettes use the neighbour on the same side of the discontinuity.
  vec3 tangentAt(vec3 p, vec2 uv, vec2 offset) {
    float x=depthAt(uv+offset);
    float y=depthAt(uv-offset);
    return abs(p.z+x)<abs(p.z+y)?unproject(uv+offset,x)-p:p-unproject(uv-offset,y);
  }
  void main(){
    vec2 uv=(floor(uv0/pixel)+.5)*pixel;
    float d=depthAt(uv);
    if(d>157.){gl_FragColor=vec4(0.,d,0.,1.);return;}
    vec3 p=unproject(uv,d);
    vec3 dx=tangentAt(p,uv,vec2(pixel.x,0.));
    vec3 dy=tangentAt(p,uv,vec2(0.,pixel.y));
    vec3 n=normalize(cross(dx,dy));
    float radius=clamp(.24*d,.13,2.38);
    vec2 size=radius/(2.*d*viewScale);
    float angle=6.2831853*fract(52.982*.999*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    vec2 dir=vec2(cos(angle),sin(angle));
    mat2 spiral=mat2(-.73737,.67549,-.67549,-.73737);
    float ao=0.;
    for(int i=0;i<16;++i){
      float t=(float(i)+1.)*.0625;
      vec2 sampleUV=uv+dir*size*(.018+t*t*.982);
      float depth=depthAt(sampleUV);
      vec3 v=unproject(sampleUV,depth)-p;
      float sq=max(dot(v,v),.0000001);
      float bias=.002+.00012*d;
      float cosine=max(0.,(dot(n,v)-bias)*inversesqrt(sq)-.063);
      float fade=clamp(1.-sq/(radius*radius),0.,1.);
      ao+=cosine*fade;
      dir=spiral*dir;
    }
    ao*=.0625*(1.-smoothstep(80.,157.,d));
    gl_FragColor=vec4(ao,d,0.,1.);
  }
`;
const glare=`
  varying vec2 uv0;
  uniform sampler2D source;
  uniform vec2 texel;
  uniform float knee;
  // Dual filtering: each level halves the previous one with five taps and
  // is added back with eight, which reads as one wide, smooth lens glow.
  void main(){
    #ifdef REDUCE
      vec3 sum=texture2D(source,uv0).rgb*4.;
      sum+=texture2D(source,uv0+texel).rgb+texture2D(source,uv0-texel).rgb;
      sum+=texture2D(source,uv0+vec2(texel.x,-texel.y)).rgb+texture2D(source,uv0-vec2(texel.x,-texel.y)).rgb;
      sum*=.125;
      // One invalid texel would be carried through every level and blot
      // out a third of the frame. Leave it out of the glow.
      float most=max(max(sum.r,sum.g),sum.b),least=min(min(sum.r,sum.g),sum.b);
      if(any(isnan(sum))||!(most<60000.)||!(least>-60000.))sum=vec3(0.);
      #ifdef BRIGHT
        // Only light beyond the white of a sunlit wall spills. Weighting by
        // brightness keeps one hot texel from flickering as the car moves.
        float peak=max(max(sum.r,sum.g),sum.b);
        sum*=max(0.,peak-knee)/max(peak,.0001)/(1.+.06*peak);
      #endif
      gl_FragColor=vec4(sum,1.);
    #else
      vec3 sum=texture2D(source,uv0+vec2(2.*texel.x,0.)).rgb+texture2D(source,uv0-vec2(2.*texel.x,0.)).rgb
        +texture2D(source,uv0+vec2(0.,2.*texel.y)).rgb+texture2D(source,uv0-vec2(0.,2.*texel.y)).rgb;
      sum+=2.*(texture2D(source,uv0+texel).rgb+texture2D(source,uv0-texel).rgb
        +texture2D(source,uv0+vec2(texel.x,-texel.y)).rgb+texture2D(source,uv0-vec2(texel.x,-texel.y)).rgb);
      gl_FragColor=vec4(sum/12.,1.);
    #endif
  }
`;
const resolve=macros+`
  uniform sampler2D light;
  uniform sampler2D shade;
  uniform sampler2D glow;
  uniform sampler2D soft;
  uniform vec4 lens;
  uniform float partial;
  #ifdef MIRROR
    uniform vec3 upward;
    uniform vec3 overcast;
    vec2 screenOf(vec3 q){return .5+.5*(q.xy/(-q.z*viewScale)-viewShift);}
    // A wet carriageway mirrors whatever stands beyond it. Walk the reflected
    // ray across the screen and stop where it passes behind the depth image.
    // The road material already reflects an even sky, so return only the
    // difference: a dark wall dims the film, a tail lamp or window adds to it.
    vec3 mirrored(vec3 p,float z,float wet,float grain){
      vec3 view=normalize(p);
      float facing=max(0.,-dot(view,upward));
      vec3 ray=reflect(view,upward);
      float fresnel=.02+.98*pow(1.-facing,5.);
      float far=ray.z>.0001?min(400.,(-.3-p.z)/ray.z):400.;
      vec3 a=p+ray*(.04+.012*z),b=p+ray*far;
      vec2 from=screenOf(a),span=screenOf(b)-from;
      float nearInverse=-1./a.z,farInverse=-1./b.z;
      // Stop at the edge of the frame.
      float reach=1.;
      if(span.x>0.)reach=min(reach,(1.-from.x)/span.x);
      else if(span.x<0.)reach=min(reach,-from.x/span.x);
      if(span.y>0.)reach=min(reach,(1.-from.y)/span.y);
      else if(span.y<0.)reach=min(reach,-from.y/span.y);
      float low=0.,high=0.,found=0.,before=-a.z;
      for(int i=0;i<18;++i){
        float s=reach*(float(i)+grain)/18.;
        float depth=1./mix(nearInverse,farInverse,s);
        float scene=depthAt(from+span*s);
        if(scene<depth&&scene>before-.7-.05*depth){found=1.;high=s;break;}
        before=depth;low=s;
      }
      float weight=found;
      vec2 at=from+span*reach;
      if(found>.5){
        for(int i=0;i<4;++i){
          float mid=.5*(low+high);
          if(depthAt(from+span*mid)<1./mix(nearInverse,farInverse,mid))high=mid;else low=mid;
        }
        at=from+span*high;
      }else if(reach>.999){
        // Nothing stood in the way and the far end is still in frame.
        weight=1.;
      }
      vec2 margin=min(at,1.-at);
      weight*=smoothstep(.0,.05,margin.x)*smoothstep(.0,.04,margin.y);
      if(weight<.001)return vec3(0.);
      // Coarse aggregate under the film smears the image toward the viewer.
      vec2 smear=normalize(span+vec2(.00001))*.014*(1.-wet*wet);
      vec4 sharp=texture2D(light,at);
      vec3 seen=mix(.5*texture2D(soft,at).rgb+.25*(texture2D(soft,at+smear).rgb+texture2D(soft,at-smear).rgb),
        sharp.rgb,wet*wet);
      // Another stretch of wet road is not mirrored back onto this one.
      weight*=step(.6,sharp.a);
      return (min(seen,vec3(24.))-overcast)*fresnel*wet*weight;
    }
  #endif
  float grainAt(vec2 at){return fract(52.9829189*fract(dot(at,vec2(.06711056,.00583715))));}
  void main(){
    if(partial>.5&&texture2D(depths,uv0).r>=1.)discard;
    vec4 lit=texture2D(light,uv0);
    vec3 rgb=lit.rgb;
    float z=depthAt(uv0);
    float noise=grainAt(gl_FragCoord.xy);
    #ifdef MIRROR
      // Road surfaces store their film of water in the unused alpha byte.
      float wet=lit.a<.6?1.-2.*lit.a:0.;
      if(wet>.02&&z<150.)rgb=max(rgb*.3,rgb+mirrored(unproject(uv0,z),z,wet,noise)*(1.-smoothstep(90.,150.,z)));
    #endif
    float amount=0.,sum=.014;
    if(z<157.){
      // Bilateral upsampling keeps the towers and branches crisp against the sky.
      for(int y=-1;y<2;++y)for(int x=-1;x<2;++x){
        vec2 s=texture2D(shade,uv0+vec2(float(x),float(y))*pixel*1.73).rg;
        float ds=abs(z-s.g)/(.011+.018*z);
        float w=1./(1.+ds*ds+.27*float(x*x+y*y));
        sum+=w;
        amount+=s.r*w;
      }
    }
    float visibility=max(.29,exp2(-3.62*amount/sum));
    rgb*=mix(vec3(visibility)*vec3(.98,1.,1.07),vec3(1.),smoothstep(1.12,2.68,max(max(rgb.r,rgb.g),rgb.b)));
    // Glare from the sun, bright sky and lamps, as a lens spreads it.
    rgb+=lens.x*texture2D(glow,uv0).rgb;
    vec2 uv2=(uv0-.5);
    float edge=dot(uv2,uv2);
    rgb*=1.02-.27*edge;
    gl_FragColor=vec4(rgb,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    // Half a display step of grain breaks the bands in a smooth sky.
    gl_FragColor.rgb+=(noise-.5)*lens.y;
  }
`;

// The direct path uses the canvas's own colour and depth buffers. On a desktop
// the colour pass can also provide depth for screen-space contact shading.
export function makeFinish(renderer,compact) {
  const direct=(scene,camera)=>renderer.render(scene,camera);
  // Draw over one rectangle of the finished canvas, in its own pixels.
  const across=direct.across=(area,draw)=>{
    const ratio=renderer.getPixelRatio(),clear=renderer.autoClear;
    const {width,height}=renderer.domElement;
    const {x,y,z,w}=area.clone().divideScalar(ratio);
    renderer.setViewport(x,y,z,w);
    renderer.setScissor(x,y,z,w);
    renderer.setScissorTest(true);
    renderer.autoClear=false;
    try{draw();}
    finally{
      renderer.autoClear=clear;
      renderer.setScissorTest(false);
      renderer.setViewport(0,0,width/ratio,height/ratio);
    }
  };
  // Draw that rectangle again through a camera cropped to it. Where the
  // cropped camera sees nothing, the canvas keeps what it had.
  direct.inside=(scene,camera,whole,area)=>across(area,()=>{
    renderer.clearDepth();
    renderer.render(scene,camera);
  });
  direct.prepare=(scene,camera,models=scene)=>renderer.compileAsync(wearers([models]),camera,scene);
  const gl=renderer.getContext();
  if(compact||!renderer.extensions.has('EXT_color_buffer_float'))return direct;
  const counts=gl.getInternalformatParameter(gl.RENDERBUFFER,gl.RGBA16F,gl.SAMPLES);
  const samples=Array.from(counts??[]).filter(v=>v<=4&&v>0);
  if(!samples.length)return direct;
  const hdr=new T.WebGLRenderTarget(1,1,{
    type:T.HalfFloatType,samples:Math.max(...samples),
    depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType)
  });
  const ao=new T.WebGLRenderTarget(1,1,{
    type:T.HalfFloatType,format:T.RGFormat,depthBuffer:false,
    minFilter:T.NearestFilter,magFilter:T.NearestFilter
  });
  const uniforms={
    pixel:{value:new T.Vector2()},clipping:{value:new T.Vector2()},
    viewScale:{value:new T.Vector2()},viewShift:{value:new T.Vector2()},depths:{value:hdr.depthTexture},
    light:{value:hdr.texture},shade:{value:ao.texture},
    glow:{value:null},soft:{value:null},lens:{value:new T.Vector4(.07,1/255,0,0)},partial:{value:0},
    upward:{value:new T.Vector3()},overcast:{value:new T.Color()}
  };
  const shader=(fragmentShader,toneMapped,defines={})=>new FullScreenQuad(new T.ShaderMaterial({
    uniforms,vertexShader:vertex,fragmentShader,toneMapped,depthWrite:false,depthTest:false,defines
  }));
  const contactPass=shader(contact,false),finishPass=shader(resolve,true),mirrorPass=shader(resolve,true,{MIRROR:1});
  // A quarter-size copy of the frame feeds both the blurred reflections and
  // the glare. Four smaller levels carry the glow outward.
  const level=()=>new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false});
  const quarter=level(),levels=[level(),level(),level(),level()];
  const glareUniforms=()=>({source:{value:null},texel:{value:new T.Vector2()},knee:{value:1.25}});
  const glarePass=(defines,blending)=>{
    const material=new T.ShaderMaterial({uniforms:glareUniforms(),vertexShader:vertex,fragmentShader:glare,
      toneMapped:false,depthWrite:false,depthTest:false,defines});
    if(blending){
      material.blending=T.CustomBlending;
      material.blendSrc=material.blendDst=T.OneFactor;
      material.transparent=true;
    }
    return new FullScreenQuad(material);
  };
  const reduce=glarePass({REDUCE:1}),bright=glarePass({REDUCE:1,BRIGHT:1}),spread=glarePass({},true);
  uniforms.soft.value=quarter.texture;
  uniforms.glow.value=levels[0].texture;
  // Start the shaders of the passes, each for the kind of picture it draws.
  const link=()=>{
    if(gl.isContextLost())return;
    const camera=new T.PerspectiveCamera(),previous=renderer.getRenderTarget();
    const sheet=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(9,3))
      .setAttribute('uv',new T.Float32BufferAttribute(6,2));
    for(const [target,passes] of [[ao,[contactPass]],[quarter,[reduce,bright,spread]],[null,[finishPass,mirrorPass]]]){
      renderer.setRenderTarget(target);
      renderer.compile(new T.Group().add(...passes.map(pass=>new T.Mesh(sheet,pass.material))),camera);
    }
    renderer.setRenderTarget(previous);
  };
  function filter(pass,source,target){
    const u=pass.material.uniforms,smaller=source.width<target.width?source:target;
    u.source.value=source.texture;
    u.texel.value.set(.5/smaller.width,.5/smaller.height);
    renderer.setRenderTarget(target);
    pass.render(renderer);
  }
  const render=(scene,camera)=>compose(scene,camera,camera);
  render.link=link;
  render.across=across;
  render.inside=(scene,camera,whole,area)=>{
    hdr.viewport.copy(area);
    hdr.scissor.copy(area);
    hdr.scissorTest=true;
    uniforms.partial.value=1;
    try{compose(scene,camera,whole,area);}
    finally{
      hdr.viewport.set(0,0,hdr.width,hdr.height);
      hdr.scissor.copy(hdr.viewport);
      hdr.scissorTest=false;
      uniforms.partial.value=0;
    }
  };
  // The scene comes through `camera`. `whole` is the view of the full frame.
  function compose(scene,camera,whole,area){
    const {width:w,height:h}=renderer.domElement;
    if(hdr.width!==w||hdr.height!==h){
      hdr.setSize(w,h);
      ao.setSize(Math.ceil(w/2),Math.ceil(h/2));
      quarter.setSize(Math.ceil(w/4),Math.ceil(h/4));
      levels.forEach((target,i)=>target.setSize(Math.max(2,Math.ceil(w/(8<<i))),Math.max(2,Math.ceil(h/(8<<i)))));
      uniforms.pixel.value.set(1/w,1/h);
    }
    uniforms.clipping.value.set(camera.near,camera.far);
    // The shift is zero unless the picture runs on below the visible page.
    const lens=whole.projectionMatrix.elements;
    uniforms.viewScale.value.set(1/lens[0],1/lens[5]);
    uniforms.viewShift.value.set(lens[8],lens[9]);
    renderer.setRenderTarget(hdr);
    mirrorStore.value=1;
    try{renderer.render(scene,camera);}
    finally{mirrorStore.value=0;}
    renderer.setRenderTarget(ao);
    contactPass.render(renderer);
    filter(reduce,hdr,quarter);
    filter(bright,quarter,levels[0]);
    for(let i=1;i<levels.length;i++)filter(reduce,levels[i-1],levels[i]);
    // Add each wider level back onto the one above without clearing it.
    const clear=renderer.autoClear;
    renderer.autoClear=false;
    for(let i=levels.length-1;i>0;i--)filter(spread,levels[i],levels[i-1]);
    renderer.autoClear=clear;
    const night=lookState.night,wet=lookState.wet;
    uniforms.lens.value.x=.045+.1*night;
    renderer.setRenderTarget(null);
    let pass=finishPass;
    if(wet>.03){
      uniforms.upward.value.set(0,1,0).transformDirection(camera.matrixWorldInverse);
      if(scene.fog)uniforms.overcast.value.copy(scene.fog.color).multiplyScalar(1.15);
      pass=mirrorPass;
    }
    if(!area)pass.render(renderer);
    else{
      // The pass covers the whole frame, so only the scissor is narrowed.
      const ratio=renderer.getPixelRatio(),{x,y,z,w}=area.clone().divideScalar(ratio);
      renderer.setScissor(x,y,z,w);
      renderer.setScissorTest(true);
      renderer.autoClear=false;
      try{pass.render(renderer);}
      finally{renderer.autoClear=clear;renderer.setScissorTest(false);}
    }
  }
  // The HDR pass uses linear output. Compile against that same target so
  // the first turn doesn't have to link a second set of shader variants.
  render.prepare=(scene,camera,models=scene)=>{
    const previous=renderer.getRenderTarget();
    try{
      renderer.setRenderTarget(hdr);
      return renderer.compileAsync(wearers([models]),camera,scene);
    }finally{
      renderer.setRenderTarget(previous);
    }
  };
  render.dispose=()=>{
    hdr.dispose();
    ao.dispose();
    quarter.dispose();
    for(const target of levels)target.dispose();
    for(const pass of [contactPass,finishPass,mirrorPass,reduce,bright,spread]){
      pass.material.dispose();
      pass.dispose();
    }
  };
  return render;
}
