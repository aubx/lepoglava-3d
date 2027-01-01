import * as T from 'three';
import {loadCompressedModels} from './planting.js';
import {traveller} from './street-life.js';
import {createCafeOrder,onForecourt,alongWall,pace} from './cafe-order.js';
import {elevation,smooth} from './site.js';
import {pageTop} from './page-view.js';

// She wears the cut of the folk costume as a waitress would: the white
// blouse stays, the pleated skirt and stockings turn black and the long
// apron a deep wine red. Garments are separate pieces of one mesh, so a
// piece that reaches below the knee belongs to the skirt. Under the apron
// the skirt takes its colour, or a stride would show black through it.
const local=new T.Vector3();
function dress(scene){
  scene.updateMatrixWorld(true);
  const hips=scene.getObjectByName('Hips').getWorldPosition(new T.Vector3());
  scene.traverse(mesh=>{
    if(!mesh.isSkinnedMesh||mesh.material.name!=='Pregrada')return;
    const geometry=mesh.geometry,colour=geometry.attributes.color,index=geometry.index;
    if(!colour||!index)return;
    const count=colour.count,piece=Array.from({length:count},(_,i)=>i);
    const find=i=>{
      while(piece[i]!==i)i=piece[i]=piece[piece[i]];
      return i;
    };
    for(let i=0;i<index.count;i+=3){
      const a=find(index.getX(i));
      for(const j of [1,2])piece[find(index.getX(i+j))]=a;
    }
    const low=new Map(),front=new Uint8Array(count);
    for(let i=0;i<count;i++){
      const {x,y,z}=mesh.getVertexPosition(i,local).applyMatrix4(mesh.matrixWorld);
      front[i]=Math.abs(Math.atan2(x-hips.x,z-hips.z))<1.14;
      const key=find(i);
      low.set(key,Math.min(low.get(key)??Infinity,y));
    }
    for(let i=0;i<count;i++){
      if(low.get(find(i))>hips.y-.32)continue;
      const r=colour.getX(i),g=colour.getY(i),b=colour.getZ(i);
      // Boots and the leather belt are dark already.
      if(g<.12)continue;
      const shade=g/.87;
      if(r>b*1.06||front[i])colour.setXYZ(i,.115*shade,.012*shade,.026*shade);
      else colour.setXYZ(i,.017*shade,.017*shade,.02*shade);
    }
    colour.needsUpdate=true;
  });
}

// The terrace is a deck two steps above the car park that carries no wheel,
// so the ground index leaves it out. She walks on its pavers and takes the
// steps in the gap of the hedge.
const deck=elevation(137,567)+.24+.15;
function terrace(ground){
  const spot={height:0};
  return (x,z)=>{
    const [u,w]=alongWall(x,z),below=ground(x,z).height;
    spot.height=u>-.83&&u<6.3&&w>-.4?below+(deck-below)*(1-smooth(7.4,8.08,w)):below;
    return spot;
  };
}

// Nothing is downloaded until a car pulls onto the forecourt.
export function createWaitress(renderer,scene,contact,sun){
  const group=new T.Group();
  group.name='Konobarica ALcaffea';
  group.userData.moves=true;
  group.visible=false;
  const order=createCafeOrder(contact.clear);
  const head=new T.Vector3(),centre=new T.Vector3();
  const frustum=new T.Frustum(),matrix=new T.Matrix4(),sphere=new T.Sphere();
  let actor=null,loading=null,retry=0,pose=null,skull=null;
  function load(time){
    retry=time+20;
    loading=loadCompressedModels(renderer,['folklor-5']).then(([asset])=>{
      loading=null;
      if(!asset)return;
      dress(asset.scene);
      actor=traveller(asset,3,{seed:.4,model:5,speed:pace,pair:0,angle:0},group,terrace(contact.ground),sun);
      skull=actor.root.getObjectByName('Head');
      scene.add(group);
    }).catch(()=>{loading=null;});
  }
  // `free` is false while a route drives, a viewpoint is shown or help is on
  // its way: she goes back in.
  function update(p,time,dt,free){
    if(!actor&&!loading&&time>=retry&&free&&onForecourt(p.x,p.z)&&Math.abs(p.speed||0)<7)load(time);
    pose=order.update(p,dt,free,!!actor);
    if(!pose){
      group.visible=false;
      return;
    }
    actor.pose(pose,time,pose.look);
    skull.getWorldPosition(head);
    centre.set(pose.x,head.y-.8,pose.z);
    group.visible=true;
  }
  function prepare(camera){
    if(!pose)return;
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    sphere.center.copy(centre);
    sphere.radius=1.75;
    group.visible=frustum.intersectsSphere(sphere);
    if(group.visible)actor.lod(camera.position.distanceToSquared(centre)<38*38);
  }
  return {update,prepare,head,
    // Walking needs every frame. Standing, she only breathes.
    get walking(){return !!pose&&pose.speed>0;},
    get present(){return !!pose;},
    get line(){return pose?.line||0;},
    get state(){return order.state;}};
}

// What she says hangs over her head, and stays at the edge of the screen
// when she stands outside the view.
const lines=['Kaj buš pil?','Či ne buš pil, neš tuj parkiral!'];
export function orderBubble(bubble,camera,waitress){
  const point=new T.Vector3(),text=bubble.querySelector('b');
  let lastX,lastY,said=0,half=96;
  return (width,height)=>{
    const line=waitress.line;
    if(!line){
      if(!bubble.hidden)bubble.hidden=true;
      said=0;
      return;
    }
    if(line!==said){
      said=line;
      text.textContent=lines[line-1];
      bubble.hidden=false;
      half=Math.min(width/2,text.parentElement.offsetWidth/2+10);
    }
    point.copy(waitress.head);
    point.y+=.3;
    point.project(camera);
    const behind=point.z>1||point.z<-1;
    let left=(1+point.x)*width/2,top=pageTop(camera,point.y,height);
    if(behind){left=point.x>0?0:width;top=height*.4;}
    const x=Math.round(Math.min(width-half,Math.max(half,left)));
    const y=Math.round(Math.min(height-150,Math.max(118,top)));
    bubble.classList.toggle('aside',behind||Math.abs(x-left)>40||Math.abs(y-top)>40);
    if(x!==lastX||y!==lastY){
      bubble.style.transform=`translate3d(${x}px,${y}px,0)`;
      lastX=x;lastY=y;
    }
  };
}
