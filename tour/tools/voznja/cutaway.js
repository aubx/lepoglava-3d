import * as T from 'three';
import {FullScreenQuad} from 'three/addons/postprocessing/Pass.js';
import {ease} from './driving.js';
import {clamp,mix,smooth} from './site.js';
import {stack} from './ferguson.js';
import {bankDistance,lakeLevel} from './gorica-shore.js';

// Houses, crowns and walls are drawn in batches shared by a whole street, so
// one of them cannot turn transparent on its own. When something stands
// between the camera and the car, draw the part of the frame around the car
// once more from just in front of the bodywork, then lay the first picture
// over it as a faint ghost. The second drawing uses the same shaders, costs
// nothing while the car is in plain sight and leaves the frame's edges alone.
// The camera's local +Z axis points back towards the eye.
const overhead=camera=>smooth(.68,.92,camera.matrixWorld.elements[9]);
// Half the length and width of either vehicle, and its height.
const shell=[.76,1.42,1.72];
const samples=[];
for(const x of [-.5,.5])for(const y of [.5,1.12])for(const z of [-1.2,0,1.2])samples.push(new T.Vector3(x,y,z));

// How strongly to fade, given the share of the car's points out of sight. A
// lamp post or a twig across one of them is no reason to open the view.
export const fade=hidden=>smooth(.084,.28,hidden);

// The cut lies across the view, just ahead of the nearest corner of the car.
export function cutDepth(camera,root,point=new T.Vector3()){
  let depth=Infinity;
  for(const x of [-shell[0],shell[0]])for(const y of [0,shell[1]])for(const z of [-shell[2],shell[2]]){
    root.localToWorld(point.set(x,y,z)).applyMatrix4(camera.matrixWorldInverse);
    depth=Math.min(depth,-point.z);
  }
  // Normally leave a margin in front of the wheels to keep the road
  // intact. Looking down, that margin can leave the underside of a roof
  // over the bonnet. Bring the cut closer, still clearing the tall stack.
  const high=overhead(camera);
  if(!high)return depth-.62;
  root.localToWorld(point.fromArray(stack)).applyMatrix4(camera.matrixWorldInverse);
  return Math.min(depth-mix(.62,.1,high),-point.z-.08);
}

// The oval around the car, in the camera's normalised coordinates. It widens
// when the camera stands inside a crown or a hedge and leaves fill the screen.
export function windowAround(camera,root,wide=0,point=new T.Vector3()){
  root.localToWorld(point.set(0,.78,0)).applyMatrix4(camera.matrixWorldInverse);
  const depth=-point.z,lens=camera.projectionMatrix.elements;
  point.applyMatrix4(camera.projectionMatrix);
  const scale=(1+.8*wide)/depth;
  return {x:point.x,y:point.y,across:3.5*scale*lens[0],up:2.75*scale*lens[5]};
}

// The plane that is cut away in front of the car: the road under its wheels, or
// the water around it when it swims. A point on it and the way up.
export function roadPlane(root,point=new T.Vector3(),up=new T.Vector3()){
  root.getWorldPosition(point);
  up.setFromMatrixColumn(root.matrixWorld,1);
  if(point.y<lakeLevel&&bankDistance(point.x,point.z)<0){point.y=lakeLevel;up.set(0,1,0);}
  return {point,up};
}

const blend=`
  varying vec2 uv0;
  uniform sampler2D before;
  uniform vec2 used;
  uniform vec4 frame,oval;
  uniform vec4 lens;
  uniform vec4 road;
  uniform vec2 cut;
  void main(){
    vec2 at=mix(frame.xy,frame.zw,uv0);
    float open=1.-smoothstep(.52,1.,length((at-oval.xy)/oval.zw));
    // The road nearer than the cut was not drawn again.
    float down=-dot(road.xyz,vec3((at+lens.zw)*lens.xy,-1.));
    if(down>0.)open*=smoothstep(cut.x+.02,cut.x+.62,road.w/down);
    gl_FragColor=vec4(texture2D(before,uv0*used).rgb,1.-open*cut.y);
  }
`;

export function createCutaway(renderer,scene,finish){
  const gl=renderer.getContext();
  const camera=new T.PerspectiveCamera(),crop=new T.Matrix4();
  const point=new T.Vector3(),up=new T.Vector3(),size=new T.Vector2(),corner=new T.Vector2();
  const sky=scene.getObjectByName('Nebo nad Pregradom');
  const uniforms={
    before:{value:null},used:{value:new T.Vector2()},frame:{value:new T.Vector4()},oval:{value:new T.Vector4()},
    lens:{value:new T.Vector4()},road:{value:new T.Vector4()},cut:{value:new T.Vector2()}
  };
  const overlay=new FullScreenQuad(new T.ShaderMaterial({
    uniforms,fragmentShader:blend,transparent:true,depthTest:false,depthWrite:false,toneMapped:false,
    vertexShader:'varying vec2 uv0;void main(){gl_Position=vec4(position.xy,0.,1.);uv0=uv;}'
  }));
  let picture=null,checked=false,broken=false;

  // The graphics chip reports whether each small patch, held at the cut,
  // passed the depth test. It sees leaves and railings as they are drawn, and
  // the answer arrives a frame or two later without stalling this one.
  const probes=new T.Group(),queries=[];
  const finishOff=new T.MeshBasicMaterial({colorWrite:false,depthWrite:false,transparent:true,fog:false,toneMapped:false});
  const patch=new T.PlaneGeometry(.05,.05);
  probes.visible=false;
  probes.userData.noCollision=true;
  probes.name='Provjera zaklonjenosti';
  for(const sample of samples){
    const mesh=new T.Mesh(patch,finishOff),query=gl.createQuery();
    mesh.frustumCulled=false;
    mesh.renderOrder=1000;
    mesh.userData.moves=true;
    mesh.userData.sample=sample;
    mesh.onBeforeRender=()=>gl.beginQuery(gl.ANY_SAMPLES_PASSED,query);
    mesh.onAfterRender=()=>gl.endQuery(gl.ANY_SAMPLES_PASSED);
    probes.add(mesh);
    queries.push(query);
  }
  scene.add(probes);
  let waiting=false,since=0,hidden=0,shown=0,wide=0;

  function collect(){
    if(!waiting||!queries.every(query=>gl.getQueryParameter(query,gl.QUERY_RESULT_AVAILABLE)))return;
    waiting=false;
    hidden=queries.filter(query=>!gl.getQueryParameter(query,gl.QUERY_RESULT)).length/queries.length;
  }
  function place(view,root,near){
    for(const mesh of probes.children){
      root.localToWorld(mesh.position.copy(mesh.userData.sample));
      const depth=-point.copy(mesh.position).applyMatrix4(view.matrixWorldInverse).z;
      mesh.position.lerpVectors(view.position,mesh.position,near/depth);
      mesh.quaternion.copy(view.quaternion);
    }
    probes.updateMatrixWorld(true);
  }

  function open(view,root,near){
    renderer.getDrawingBufferSize(size);
    const {x,y,across,up:tall}=windowAround(view,root,wide,point);
    const pixel=(n,span)=>clamp(Math.round((n+1)*span/2),0,span);
    const left=pixel(x-across,size.x),right=pixel(x+across,size.x);
    const low=pixel(y-tall,size.y),high=pixel(y+tall,size.y);
    const w=right-left,h=high-low;
    if(w<16||h<16)return;
    if(!picture||picture.image.width<w||picture.image.height<h){
      picture?.dispose();
      // The canvas has no alpha channel to copy.
      picture=new T.FramebufferTexture(Math.ceil(w/128)*128,Math.ceil(h/128)*128);
      picture.format=T.RGBFormat;
      picture.internalFormat='RGB8';
      picture.generateMipmaps=false;
      picture.minFilter=picture.magFilter=T.NearestFilter;
      checked=false;
    }
    if(!checked)while(gl.getError()!==gl.NO_ERROR&&!gl.isContextLost());
    renderer.copyFramebufferToTexture(picture,corner.set(left,low));
    if(!checked){
      checked=true;
      if(gl.getError()!==gl.NO_ERROR){broken=true;return;}
    }

    const frame=uniforms.frame.value.set(left/size.x,low/size.y,right/size.x,high/size.y).multiplyScalar(2).subScalar(1);
    camera.position.copy(view.position);
    camera.quaternion.copy(view.quaternion);
    camera.near=near;
    camera.far=Math.min(view.far,240);
    camera.projectionMatrix.copy(view.projectionMatrix);
    const lens=camera.projectionMatrix.elements;
    lens[10]=-(camera.far+near)/(camera.far-near);
    lens[14]=-2*camera.far*near/(camera.far-near);
    const sx=size.x/w,sy=size.y/h;
    camera.projectionMatrix.premultiply(crop.set(
      sx,0,0,-sx*(frame.x+frame.z)/2, 0,sy,0,-sy*(frame.y+frame.w)/2, 0,0,1,0, 0,0,0,1));
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();

    const area=new T.Vector4(left,low,w,h),moving=scene.matrixWorldAutoUpdate,sun=renderer.shadowMap.needsUpdate;
    sky.visible=false;
    scene.matrixWorldAutoUpdate=false;
    renderer.shadowMap.needsUpdate=false;
    try{
      finish.inside(scene,camera,view,area);
      const full=view.projectionMatrix.elements;
      uniforms.before.value=picture;
      uniforms.used.value.set(w/picture.image.width,h/picture.image.height);
      uniforms.oval.value.set(x,y,across,tall);
      uniforms.lens.value.set(1/full[0],1/full[5],full[8],full[9]);
      roadPlane(root,point,up);
      point.applyMatrix4(view.matrixWorldInverse);
      up.transformDirection(view.matrixWorldInverse);
      uniforms.road.value.set(up.x,up.y,up.z,-up.dot(point));
      uniforms.cut.value.set(near,shown*mix(.8,.96,overhead(view)));
      finish.across(area,()=>overlay.render(renderer));
    }finally{
      sky.visible=true;
      scene.matrixWorldAutoUpdate=moving;
      renderer.shadowMap.needsUpdate=sun;
    }
  }

  // Draw the frame. `wanted` is whether this view looks at the car from outside.
  function draw(view,root,wanted,dt){
    view.updateMatrixWorld();
    root.updateMatrixWorld();
    const near=wanted&&!broken?cutDepth(view,root,point):0;
    const usable=near>view.near+.2;
    collect();
    since+=dt;
    if(!usable)hidden=shown=wide=0;
    const ask=usable&&!waiting&&(since>=.07||!dt);
    if(ask){place(view,root,near);since=0;}
    probes.visible=ask;
    try{finish(scene,view);}
    finally{probes.visible=false;}
    if(ask)waiting=true;
    if(!usable)return;
    const target=fade(hidden);
    shown=ease(shown,target,target>shown?9:4.5,dt);
    wide=ease(wide,smooth(.7,1,hidden),4.5,dt);
    if(shown>.015)open(view,root,near);
  }
  draw.state=()=>({hidden,shown});
  return draw;
}
