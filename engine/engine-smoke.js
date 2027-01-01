import * as T from 'three';
import {health} from './wear.js';

const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const mix=(a,b,t)=>a+(b-a)*t;
// Light knocks leave the engine clean. Below this condition it starts to smoke.
const smokesBelow=80;
export const smokeLevel=p=>clamp(1-health(p)/smokesBelow);

// Diesel smoke from the tractor's upright exhaust: a thin haze at idle that
// turns dark and thick when the engine is put to work.
export const exhaustLevel=p=>p.vehicle!=='tractor'||health(p)<=0?0:
  clamp(.13+.62*Math.max(p.drivePower||0,p.guide?.35:0)*(1-.45*clamp((Math.abs(p.speed)-2)/5)));

// A pool of soft round puffs drawn as points in world space. The caller
// moves them and calls `upload` after a change.
export function createPuffs(scene,capacity,name){
  const positions=new Float32Array(capacity*3),sizes=new Float32Array(capacity);
  const opacity=new Float32Array(capacity),shades=new Float32Array(capacity),turns=new Float32Array(capacity);
  const geometry=new T.BufferGeometry();
  const attributes=[['position',positions,3],['puffSize',sizes,1],['puffOpacity',opacity,1],['puffShade',shades,1],['puffTurn',turns,1]]
    .map(([name,array,itemSize])=>{
      const attribute=new T.BufferAttribute(array,itemSize).setUsage(T.DynamicDrawUsage);
      geometry.setAttribute(name,attribute);
      return attribute;
    });
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,fog:true,
    uniforms:{...T.UniformsUtils.clone(T.UniformsLib.fog),halfHeight:{value:350},daylight:{value:1}},
    vertexShader:`uniform float halfHeight; attribute float puffSize; attribute float puffOpacity;
      attribute float puffShade; attribute float puffTurn;
      varying float vOpacity; varying float vShade; varying float vTurn;
      #include <fog_pars_vertex>
      void main(){ vShade=puffShade; vTurn=puffTurn;
        vec4 mvPosition=modelViewMatrix*vec4(position,1.0);
        gl_Position=projectionMatrix*mvPosition;
        float distance=-mvPosition.z;
        // Never let a puff fill the view when a camera passes through it.
        vOpacity=puffOpacity*smoothstep(.7,2.8,distance);
        gl_PointSize=clamp(puffSize*projectionMatrix[1][1]*halfHeight/max(.7,distance),1.0,360.0);
        #include <fog_vertex>
      }`,
    fragmentShader:`uniform float daylight;
      varying float vOpacity; varying float vShade; varying float vTurn;
      #include <fog_pars_fragment>
      void main(){ vec2 p=gl_PointCoord*2.0-1.0;
        float angle=atan(p.y,p.x)+vTurn;
        float edge=length(p)*(1.0+.09*sin(angle*3.0)+.06*sin(angle*5.0+vTurn*2.0));
        float body=1.0-smoothstep(.25,1.0,edge);
        float alpha=body*vOpacity;
        if(alpha<.004)discard;
        // Light from above leaves the underside of each puff a little darker.
        gl_FragColor=vec4(vec3(vShade*daylight*(.92-.2*p.y)),alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`
  });
  const mesh=new T.Points(geometry,material);
  mesh.name=name;
  mesh.frustumCulled=false;
  mesh.userData.noCollision=true;
  mesh.visible=false;
  mesh.renderOrder=8;
  const viewport=new T.Vector4();
  mesh.onBeforeRender=renderer=>{
    material.uniforms.halfHeight.value=renderer.getCurrentViewport(viewport).w*.5;
  };
  scene.add(mesh);
  return {mesh,positions,sizes,opacity,shades,turns,
    upload(){for(const attribute of attributes)attribute.needsUpdate=true;},
    set(weather){material.uniforms.daylight.value=mix(.4,1,clamp(weather.solar?.day??1));}};
}

// Smoke from the engine under the Fićo's rear lid. Thin grey wisps thicken and
// darken as the condition falls. Puffs live in world space, so they trail
// behind a moving car and rise straight up from a parked one. The same pool
// serves a narrow exhaust: `puff` scales the size and `jet` the first rise.
export function createEngineSmoke(scene,root,compact,random=Math.random,
  {vent:outlet=[0,.86,1.46],level:levelOf=smokeLevel,spread=.56,puff=1,jet=1,name='Dim motora'}={}){
  const capacity=compact?84:140;
  const pool=createPuffs(scene,capacity,name),{mesh,positions,sizes,opacity,shades,turns}=pool;
  const velocity=new Float32Array(capacity*3),strength=new Float32Array(capacity);
  const age=new Float32Array(capacity),life=new Float32Array(capacity);
  const place=new T.Vector3(...outlet),vent=new T.Vector3(),last=new T.Vector3();
  let started=false,lastTime=null,carry=0,head=0,live=0;

  function clear(){
    life.fill(0);opacity.fill(0);
    live=carry=0;started=false;mesh.visible=false;
  }
  function spawn(x,y,z,vx,vz,level,elapsed){
    const i=head,n=i*3;head=(head+1)%capacity;
    if(!life[i])live++;
    velocity[n]=vx*.5+(random()-.5)*.35;
    velocity[n+1]=(.65+random()*.4+level*.3)*jet;
    velocity[n+2]=vz*.5+(random()-.5)*.35;
    positions[n]=x;positions[n+1]=y;positions[n+2]=z;
    life[i]=1.5+random()*.7+level*.9;
    age[i]=0;
    strength[i]=mix(.24,.8,level);
    shades[i]=mix(.62,.035,level**.65)*(.85+random()*.3);
    turns[i]=random()*6.283;
    step(i,elapsed);
  }
  function step(i,dt){
    age[i]+=dt;
    const t=age[i]/life[i],n=i*3;
    if(t>=1){life[i]=opacity[i]=0;live--;return;}
    const drag=Math.exp(-1.5*dt);
    velocity[n]*=drag;velocity[n+2]*=drag;
    velocity[n+1]*=Math.exp(-.22*dt);
    for(let j=0;j<3;j++)positions[n+j]+=velocity[n+j]*dt;
    sizes[i]=(.2+1.15*Math.sqrt(t))*puff;
    opacity[i]=strength[i]*Math.min(1,t*9)*(1-t);
  }
  function update(p,time){
    if(!Number.isFinite(time))return;
    const dt=lastTime===null?0:time-lastTime;
    lastTime=time;
    if(dt<0||dt>.28)clear();
    const level=levelOf(p);
    if(!live&&!level){started=false;return;}
    root.localToWorld(vent.copy(place));
    // A restart or a new viewpoint must not draw a trail across town.
    if(started&&vent.distanceTo(last)>1.2+Math.abs(p.speed)*dt*2)clear();
    if(dt>0&&dt<=.28){
      for(let i=0;i<capacity;i++)if(life[i])step(i,dt);
      if(started&&level){
        // A moving car needs more puffs to keep its trail joined up.
        const rate=(compact?.6:1)*mix(8,27,level)*Math.min(1.5,1+Math.abs(p.speed)*.1);
        const dx=vent.x-last.x,dy=vent.y-last.y,dz=vent.z-last.z;
        const cos=Math.cos(p.yaw),sin=Math.sin(p.yaw);
        carry+=rate*dt;
        while(carry>=1){
          carry--;
          // Space the puffs along the path between two frames.
          const back=carry/(rate*dt),across=(random()-.5)*spread;
          spawn(vent.x-dx*back+cos*across,vent.y-dy*back,vent.z-dz*back-sin*across,dx/dt,dz/dt,level,back*dt);
        }
      }else carry=0;
    }
    last.copy(vent);started=true;
    mesh.visible=live>0;
    if(mesh.visible)pool.upload();
  }
  // A cold diesel coughs out a dark cloud as it catches.
  function burst(count,level=1){
    root.localToWorld(vent.copy(place));
    for(let i=0;i<count;i++)spawn(vent.x+(random()-.5)*spread,vent.y,vent.z+(random()-.5)*spread,0,0,level,i*.03);
    last.copy(vent);started=true;
    mesh.visible=true;
    pool.upload();
  }
  return {update,clear,burst,mesh,vent:place,set:pool.set};
}
