import * as T from 'three';
import {landmarks,weathering} from './weather-surfaces.js';
import {carShadow,mirrors} from './vehicle-light.js';
import {struck} from './damage.js';

// What else, beside its finish, decides which program draws an object.
const shape=({geometry:{attributes:a,morphAttributes:m},isInstancedMesh,instanceColor,isSkinnedMesh,isPoints})=>
  [a.normal,a.tangent,a.color?.itemSize===4,isInstancedMesh,instanceColor,isSkinnedMesh,isPoints,m.position,m.normal].map(Boolean).join();

// Making a live mesh or material a prototype slows property reads on every
// subsequent draw. Shallow copies share the original textures and attributes.
const sample=o=>Object.assign(Object.create(Object.getPrototypeOf(o)),o,{id:o.id});
const wearing=(mesh,material)=>Object.assign(sample(mesh),{material,children:[]});

// Three works out the program again for every object it prepares. Show it each
// finish once for every shape that wears it, dressed by `wear`.
function collect(known,wear){
  const probe=new T.Group();
  return [probe,o=>{
    if(!o.material||!o.geometry)return;
    const kind=shape(o);
    for(const mat of Array.isArray(o.material)?o.material:[o.material]){
      const kinds=known.get(mat)??new Set();
      if(kinds.has(kind))continue;
      known.set(mat,kinds.add(kind));
      probe.children.push(wearing(o,wear(mat,o)));
    }
  }];
}
export function wearers(roots){
  const [probe,add]=collect(new Map(),mat=>mat);
  for(const root of roots)root.traverse(add);
  return probe;
}

// Linking the town's shaders keeps the graphics driver busy for seconds, on
// threads of its own. Start each one as soon as its finish exists, and most
// are ready by the time the last street is built. A finish receives its
// weather only at the end, so until then a stand-in carries the shader it is
// expected to have. The finish itself stays as it is, and a wrong guess costs
// no more than an unused program.
// Where an object is, as a sphere on the map.
const sphere=new T.Sphere();
// While the town is being built a mesh can still grow, so its bounds are
// measured again when it is drawn.
function place(o,keep){
  const {geometry}=o,measured=geometry.boundingSphere,counted=o.boundingSphere;
  if(o.isInstancedMesh){
    if(!counted)o.computeBoundingSphere();
    sphere.copy(o.boundingSphere);
    if(!keep&&!counted)o.boundingSphere=null;
  }else{
    if(!measured)geometry.computeBoundingSphere();
    sphere.copy(geometry.boundingSphere);
  }
  if(!keep&&!measured)geometry.boundingSphere=null;
  // A mesh that has been drawn knows where it stands.
  if(!keep)o.updateWorldMatrix(true,false);
  return sphere.applyMatrix4(o.matrixWorld);
}
const away=(o,x,z)=>{
  const {center,radius}=place(o,false);
  return Math.hypot(center.x-x,center.z-z)-radius;
};
// A shader is linked before the drive when something shown within this many
// metres of the start wears it, and afterwards once the car is within the
// second distance of a place that needs it.
const linkReach=400,laterReach=900,beside=25;

// An iPhone links one program at a time, and each holds the picture back for
// a good part of a second the first time. `home` is where its drive starts.
// It links before the launch what stands near there and what the opening
// views show, and the rest of the municipality as the car comes near it.
export function shaderLinks(renderer,scene,m,compact,car,complete,home=null){
  const camera=new T.PerspectiveCamera(),seen=new WeakSet(),used=new WeakSet(),started=new Map(),standIns=[],queue=[];
  // The finishes that hold a program of their own, by the shapes wearing them.
  const linked=new Map(),frustum=new T.Frustum(),view=new T.Matrix4();
  const far=o=>home&&o.geometry&&o.material&&(!o.visible||away(o,home.x,home.z)>linkReach);
  const [real,wear]=collect(linked,mat=>mat);
  function drain(){
    queue.push(...real.children.splice(0));
  }
  // The desktop finish draws the town into its own linear buffer, and that
  // takes other programs than drawing straight onto the canvas.
  const target=compact||!renderer.extensions.has('EXT_color_buffer_float')?null:
    new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false});
  // There the car mirrors the square, once that can be photographed. Only the
  // size of its mirror counts before that.
  const mirrored=new Set(target?mirrors.map(name=>car.materials[name]):[]);
  const mirror=Object.assign(new T.CubeTexture(),{isPMREMTexture:true,
    mipmaps:[256,128,64,32,16,8].map(size=>({width:size,height:size}))});
  function link(list){
    if(!list.length)return;
    const probe=new T.Group(),previous=renderer.getRenderTarget();
    probe.children=list;
    renderer.setRenderTarget(target);
    try{renderer.compile(probe,camera,scene);}
    finally{renderer.setRenderTarget(previous);renderer.getContext().flush();}
  }
  // A uniform query for a ready program can still wait for every later
  // link on the same graphics queue. On phones, let the CPU build another
  // part of town until the whole batch can be inspected together.
  function use(){
    let waiting=0;
    const ready=[];
    for(const program of renderer.info.programs){
      if(used.has(program))continue;
      if(!program.isReady()){waiting++;continue;}
      ready.push(program);
    }
    if(compact&&waiting)return most;
    for(const program of ready){
      used.add(program);
      renderer.state.useProgram(program.program);
      // Three releases the two shader objects on first use. Do this while
      // loading, in small batches, before another street can need them.
      if(compact)program.getUniforms();
    }
    return waiting;
  }
  // The car, and what a strike makes of its paint and lenses.
  function strike(probe,add){
    car.root.traverse(add);
    const parts=[];
    car.root.traverse(o=>{if(o.userData.damageParts)parts.push(o);});
    for(const [name,create] of Object.entries(struck)){
      const mesh=parts.find(o=>o.material===car.materials[name]);
      if(!mesh)continue;
      const worn=probe.children.find(o=>o.material.id===mesh.material.id);
      if(!worn)continue;
      const material=create(worn.material,{value:null});
      standIns.push(material);
      probe.children.push(wearing(mesh,material));
    }
  }
  const lost=()=>renderer.getContext().isContextLost();
  // Painted canvases go through the same driver, and the page has to wait when
  // they queue behind too many shaders.
  const most=compact?8:12;
  function feed(){
    let waiting=use();
    while(waiting<most){
      // The rest wears finishes that will not change any more.
      if(!queue.length&&complete.length)queue.push(...wearers(complete.splice(0)).children);
      if(!queue.length)break;
      const before=renderer.info.programs.length;
      link(queue.splice(0,Math.min(4,most-waiting)));
      waiting+=renderer.info.programs.length-before;
    }
    return waiting;
  }
  return {
    // The longer build steps can refill the queue without another traversal.
    advance(){if(!lost())feed();},
    // Start the programs of what was built since the last call, and leave some
    // for the next one while the driver is busy.
    start(){
      if(lost())return;
      const town=landmarks(scene,m);
      let moving=true;
      const [probe,add]=collect(started,(mat,o)=>{
        const copy=sample(mat);
        copy._listeners=undefined;
        const look=o.isMesh&&!o.isSkinnedMesh?weathering(mat,o,moving,town):null;
        if(look){
          const original=mat.onBeforeCompile;
          copy.customProgramCacheKey=()=>look.key;
          copy.onBeforeCompile=function(shader){
            original.call(this,shader,renderer);
            look.write(shader);
            if(look.receiver)carShadow(shader,compact);
          };
        }
        if(mirrored.has(mat))copy.envMap=mirror;
        standIns.push(copy);
        return copy;
      });
      if(!started.size)strike(probe,add);
      moving=false;
      scene.traverse(o=>{if(!seen.has(o)){seen.add(o);if(!far(o))add(o);}});
      queue.push(...probe.children);
      feed();
    },
    // The town is complete: link what was not foreseen and the car's outline,
    // and resolve once the driver is done.
    async finish(outline,extra=[]){
      if(lost())return;
      outline();
      // A phone adds only what a crash brings on. Its other finishes take
      // their programs once the weather has decided which of them are shown.
      queue.push(...wearers(home?[...extra,...complete.splice(0)]:[scene,...extra,...complete.splice(0)]).children);
      // Keep the phone's limit through the last streets too. Waiting here
      // avoids both a burst of links and compiling during the first drive.
      if(!compact)link(queue.splice(0));
      while(feed()){
        await new Promise(resolve=>setTimeout(resolve,10));
        if(lost())return;
      }
      // Asking a program for its uniforms waits for all that the driver has to
      // do. Now it is idle, so the photograph of the square need not wait.
      if(!compact)for(const program of renderer.info.programs)program.getUniforms();
    },
    // Queue what this camera shows and no program has been started for.
    // Three makes the same choice of objects when it draws.
    see(eye){
      if(lost())return;
      eye.updateMatrixWorld();
      frustum.setFromProjectionMatrix(view.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse));
      (function walk(o){
        if(!o.visible)return;
        if(o.geometry&&o.material&&o.layers.test(eye.layers)&&
          (o.isSprite?frustum.intersectsSprite(o):!o.frustumCulled||frustum.intersectsObject(o)))wear(o);
        for(const child of o.children)walk(child);
      })(scene);
      drain();
    },
    // Each finish shown near the start takes the program its stand-in began,
    // and so does the car, whichever of its parts are shown.
    near(){
      if(lost())return;
      (function walk(o,shown){
        shown&&=o.visible;
        // What the car raises as it sets off is hidden until then.
        if(o.geometry&&o.material&&away(o,home.x,home.z)<=(shown?linkReach:beside))wear(o);
        for(const child of o.children)walk(child,shown);
      })(scene,true);
      car.root.traverse(wear);
      drain();
    },
    // Resolve once the driver has linked all that was queued.
    async settle(){
      while(!lost()&&feed())await new Promise(resolve=>setTimeout(resolve,10));
    },
    // After the launch, while the picture is still, link what the drive may
    // need next: whatever is shown nearest the car, one program at a time.
    // A parked car hides the wait. On the move Three links a finish when it
    // first draws it, so nothing is held back for what never comes into view.
    rest(){
      const pending=[];
      let last=0,listed=false;
      function list(){
        listed=true;
        const items=new Map();
        scene.traverse(o=>{
          if(!o.material||!o.geometry)return;
          const kind=shape(o);
          for(const mat of Array.isArray(o.material)?o.material:[o.material]){
            if(linked.get(mat)?.has(kind))continue;
            let kinds=items.get(mat);
            if(!kinds)items.set(mat,kinds=new Map());
            let item=kinds.get(kind);
            if(!item){kinds.set(kind,item={mat,kind,worn:[],at:[]});pending.push(item);}
            const {center,radius}=place(o,true);
            item.worn.push(o);
            item.at.push(center.x,center.z,radius);
          }
        });
      }
      const shown=o=>{
        for(;o;o=o.parent)if(!o.visible)return false;
        return true;
      };
      return (x,z,now)=>{
        if(now<last||lost())return;
        if(!queue.length){
          if(!listed)list();
          let next=-1,wearer=null,nearest=laterReach;
          for(let i=0;i<pending.length;i++){
            const {at,worn}=pending[i];
            for(let k=0;k<worn.length;k++){
              const d=Math.hypot(at[3*k]-x,at[3*k+1]-z)-at[3*k+2];
              if(d<nearest&&shown(worn[k])){nearest=d;next=i;wearer=worn[k];}
            }
          }
          if(next>=0){
            const [{mat,kind}]=pending.splice(next,1);
            const kinds=linked.get(mat)??new Set();
            if(!kinds.has(kind)){
              linked.set(mat,kinds.add(kind));
              queue.push(wearing(wearer,mat));
            }
          }
          // Nothing is within reach. Look again in a while.
          if(!queue.length){last=pending.length?now+500:Infinity;return;}
        }
        // The driver is still on the one before.
        if(use())return;
        last=now+150;
        link(queue.splice(0,1));
      };
    },
    // The car is complete too, with the finishes for its dents, and so is all
    // that joined the town last. Each finish holds its own program now.
    release(dents){
      if(!compact&&!lost())link(wearers([scene,car.root,dents]).children);
      for(const copy of standIns)copy.dispose();
      standIns.length=0;
      target?.dispose();
    }
  };
}
