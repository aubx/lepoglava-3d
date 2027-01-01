import * as T from 'three';
import {axle} from './driving.js';

// The shader text of the car's shadow, for every surface that receives it.
export function carShadow(shader,compact){
  const taps=compact?4:8;
  shader.fragmentShader=`
    uniform vec3 carProjection;
    uniform vec2 carShadow;
    uniform sampler2D carMask;
  `+shader.fragmentShader.replace('#include <lights_fragment_end>',`
    #include <lights_fragment_end>
    float vehicleContact=1.;
    vec2 carDelta=townPos.xz-townCar.xy;
    if(carShadow.y>=0. && dot(carDelta,carDelta)<64.){
      float dy=townPos.y-carShadow.x;
      vec2 q=abs(vec2(dot(carDelta,vec2(-townCar.w,townCar.z)),dot(carDelta,townCar.zw)));
      vec2 tyre=(q-vec2(.58,${(axle*.5).toFixed(4)}))*vec2(7.,4.);
      vec2 body=max(vec2(0.),q-vec2(.34,1.08))*vec2(2.45,1.99);
      float contact=(1.-.73*exp(-dot(body,body)))*(1.-.9*exp(-dot(tyre,tyre)));
      vec2 uv=.5+(carDelta-(dy-.68)*carProjection.xy)*vec2(1.,-1.)*carProjection.z;
      float projected=0.;
      if(carShadow.y>.001 && max(abs(uv.x-.5),abs(uv.y-.5))<.5){
        for(int i=0;i<${taps};i++){
          float a=float(i)*2.399963;
          vec2 offset=vec2(cos(a),sin(a))*(.012+.033*float(i)/${taps}.)*carProjection.z;
          projected+=texture2D(carMask,uv+offset).r;
        }
        projected*=carShadow.y/${taps}.;
      }
      float fades=smoothstep(.59,1.44,abs(dy));
      vec3 light=1.-vec3(.739,.716,.653)*projected*(1.-fades);
      reflectedLight.directDiffuse*=light;
      reflectedLight.directSpecular*=light;
      #ifdef TOWN_ROAD_PAINT
        // The bright stripe still gets some sky light under the car.
        float skyLight=1.-.48*projected*(1.-fades);
        reflectedLight.indirectDiffuse*=skyLight;
        reflectedLight.indirectSpecular*=skyLight;
      #endif
      vehicleContact=mix(contact,1.,fades);
    }
  `).replace('#include <colorspace_fragment>',`
    gl_FragColor.rgb*=vehicleContact;
    #include <colorspace_fragment>
  `);
}

// Keep a small, independent orthographic silhouette of the moving shell.
// Sample it on the actual receiving surfaces. A separate flat shadow mesh
// disappears into kerbs, crests and steeply cambered roads.
export function vehicleShade(renderer,car,sun,compact,alternate) {
  const size=compact?192:384;
  const target=new T.WebGLRenderTarget(size,size,{format:T.RedFormat,depthBuffer:false});
  const silhouette=new T.Scene();
  const camera=new T.OrthographicCamera(-1,1,1,-1,.1,10);
  silhouette.background=new T.Color(0);
  // The projection is centred halfway up the body so the entire silhouette
  // still fits the texture at low solar elevations.
  const cast={value:new T.Vector3(0,0,1/7)};
  const state={value:new T.Vector2(0,-1)};
  const projection=new T.ShaderMaterial({
    uniforms:{carProjection:cast},
    vertexShader:`
      uniform vec3 carProjection;
      void main() {
        vec3 p=(modelMatrix*vec4(position,1.)).xyz;
        vec2 uv=p.xz-(p.y-.68)*carProjection.xy;
        gl_Position=vec4(uv*vec2(2.,-2.)*carProjection.z,0.,1.);
      }
    `,
    fragmentShader:'void main(){gl_FragColor=vec4(1.);}',
    depthWrite:false,depthTest:false,side:T.DoubleSide
  });
  // Only painted metal, windows' frames, rubber and structural pieces
  // are opaque. Sunlight can pass through all the windows.
  // A second vehicle carried under the same root casts its own outline.
  const body=new T.Group(),shell=new T.Group(),other=new T.Group();
  other.visible=false;
  body.add(shell,other);
  car.root.updateMatrixWorld(true);
  car.root.traverse(o=>{
    if(!o.isMesh||o.material.transparent||o.geometry.attributes.position.count<160)return;
    const mesh=new T.Mesh(o.geometry,projection);
    mesh.frustumCulled=false;
    mesh.applyMatrix4(o.matrixWorld);
    let owner=shell;
    for(let node=o;node;node=node.parent)if(node===alternate)owner=other;
    owner.add(mesh);
  });
  silhouette.add(body);
  function bind(shader){
    Object.assign(shader.uniforms,{
      carProjection:cast,carShadow:state,carMask:{value:target.texture}
    });
    carShadow(shader,compact);
  }
  // Start the shader of the outline, for the kind of picture it is drawn into.
  function link(){
    const original=renderer.getRenderTarget();
    renderer.setRenderTarget(target);
    renderer.compile(silhouette,camera);
    renderer.setRenderTarget(original);
  }
  let previous=null;
  function update(p,support,visible){
    // A negative intensity disables both contact and projected shade in the
    // disembodied road view. Night still receives tyre and underbody occlusion.
    state.value.set(support,visible?Math.min(1,sun.intensity*.26):-1);
    if(state.value.y<=.001)return;
    const dir=sun.position,base=sun.target.position;
    const rise=Math.max(dir.y-base.y,96);
    const rx=(dir.x-base.x)/rise,rz=(dir.z-base.z)/rise;
    const ray=cast.value;
    if(Math.abs(rx-ray.x)+Math.abs(rz-ray.y)>.002){
      ray.set(rx,rz,1/Math.max(7,3.92+1.74*Math.max(Math.abs(rx),Math.abs(rz))));
      previous=null;
    }
    if(previous!==null && Math.abs(p.yaw-previous)<.008)return;
    previous=body.rotation.y=p.yaw;
    const original=renderer.getRenderTarget();
    const update=renderer.shadowMap.needsUpdate;
    renderer.shadowMap.needsUpdate=false;
    renderer.setRenderTarget(target);
    renderer.render(silhouette,camera);
    renderer.setRenderTarget(original);
    renderer.shadowMap.needsUpdate=update;
  }
  return {bind,link,update,invalidate(){previous=null;},
    select(swapped){
      if(other.visible===swapped)return;
      other.visible=swapped;shell.visible=!swapped;
      previous=null;
    }};
}

// The finishes of the car that mirror the square, on a desktop.
export const mirrors=['paint','chrome','steel','glass','head'];

// The filter for that picture. The page has to wait for the shaders of its
// first run, so it runs once on an empty picture before the driver is busy.
export function squareFilter(renderer){
  if(!renderer.extensions.has('EXT_color_buffer_float')||renderer.getContext().isContextLost())return;
  const generator=new T.PMREMGenerator(renderer),empty=new T.WebGLCubeRenderTarget(1,{type:T.HalfFloatType});
  generator.fromCubemap(empty.texture).dispose();
  empty.dispose();
  return generator;
}

// Capture the buildings, sky and tree line at road height. Unlike the general
// sky IBL, this shows the surrounding town in the hub caps and side glass.
export function reflectSquare(renderer,scene,car,compact,generator=new T.PMREMGenerator(renderer)){
  if(compact||!renderer.extensions.has('EXT_color_buffer_float'))return ()=>{};
  let filtered;
  function capture(){
    if(renderer.getContext().isContextLost())return;
    const env=new T.WebGLCubeRenderTarget(128,{type:T.HalfFloatType});
    const camera=new T.CubeCamera(.23,740,env);
    camera.position.set(.9,1.31,13.3);
    const visible=car.root.visible;
    car.root.visible=false;
    camera.update(renderer,scene);
    car.root.visible=visible;
    filtered?.dispose();
    filtered=generator.fromCubemap(env.texture);
    generator.dispose();
    env.dispose();
    for(const name of mirrors){
      const material=car.materials[name];
      if(!material.envMap)material.envMapIntensity=name==='paint'?.223:name==='glass'?.69:.74;
      material.envMap=filtered.texture;
    }
  }
  capture();
  return capture;
}
