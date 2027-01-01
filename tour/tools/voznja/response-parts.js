import * as T from 'three';
import {paintSurface,surface} from './mesh.js';
import {damagedVehicleMaterial,emptyDent,recordDent} from './fleet-damage.js';

// Two alternating blue lamps and their halo, shared by the emergency vehicles.
export function createLightbar(root,{name,y,z,spread=.39,scale=1}){
  const lamps=[0,1].map(()=>surface(null,{emissive:0x1671ff,roughness:.2},false));
  const glowMap=paintSurface(64,64,ctx=>{
    const fade=ctx.createRadialGradient(32,32,0,32,32,32);
    fade.addColorStop(0,'rgba(255,255,255,0.95)');
    fade.addColorStop(.24,'rgba(255,255,255,0.72)');
    fade.addColorStop(.56,'rgba(255,255,255,0.22)');
    fade.addColorStop(1,'rgba(255,255,255,0)');
    ctx.fillStyle=fade;
    ctx.fillRect(0,0,64,64);
  });
  const glow=new T.Sprite(new T.SpriteMaterial({
    map:glowMap,color:0x236bff,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false
  }));
  glow.name=name;
  root.add(glow);
  function flash(time,steady=false,night=0) {
    const phase=time===null?-1:Math.floor(time*12)%8;
    const side=phase===0||phase===2?-1:phase===4||phase===6?1:null;
    const steadyOn=steady&&time!==null;
    lamps[0].emissiveIntensity=steadyOn?2.8:side===-1?9:0;
    lamps[1].emissiveIntensity=steadyOn?2.8:side===1?9:0;
    glow.visible=steadyOn||side!==null;
    if(glow.visible){
      glow.position.set(steadyOn?0:side*spread,y,z);
      glow.scale.set((steadyOn?1.88:1.04)*scale,.59*scale,1);
      glow.material.opacity=(.28+.47*night)*(steadyOn?.52:1);
    }
    return steadyOn?0:side;
  }
  return {lamps,flash};
}

export function vehicleDents(root,lamps,axles,size){
  // Prepare the body before attaching wheel meshes. Their coordinates are
  // local to the hubs. A collision now only changes the two dent uniforms.
  const impacts=[],uniformDents=[new T.Vector4(),new T.Vector4()];
  root.traverse(mesh=>{
    if(mesh.isMesh&&!lamps.includes(mesh.material)){
      mesh.material=damagedVehicleMaterial(mesh.material,axles,uniformDents);
    }
  });
  return (x,z,speed)=>{
    recordDent(impacts,x,z,speed,size);
    for(let i=0;i<uniformDents.length;i++)uniformDents[i].fromArray(impacts[i]??emptyDent);
  };
}
