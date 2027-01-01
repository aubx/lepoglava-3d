import * as T from 'three';
import {axle} from './suspension.js';
import {lakeLevel} from './gorica-shore.js';
import {helped} from './swimming.js';

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

// A single fixed pool of point sprites, simulated in world space so the
// particles continue ballistically after the tyre has moved or turned.
export function createTyreSpray(scene,ground,compact,random=Math.random) {
  const capacity=compact?96:160;
  const positions=new Float32Array(capacity*3), colors=new Float32Array(capacity*3);
  const sizes=new Float32Array(capacity), opacity=new Float32Array(capacity), clods=new Float32Array(capacity);
  const vx=new Float32Array(capacity),vy=new Float32Array(capacity),vz=new Float32Array(capacity);
  const age=new Float32Array(capacity),life=new Float32Array(capacity), baseOpacity=new Float32Array(capacity), snowParticle=new Uint8Array(capacity);
  const smokeParticle=new Uint8Array(capacity);
  const geometry=new T.BufferGeometry();
  for(const [name,array,itemSize] of [['position',positions,3],['color',colors,3],['particleSize',sizes,1],['particleOpacity',opacity,1],['clodSeed',clods,1]]){
    const attribute=new T.BufferAttribute(array,itemSize);
    attribute.setUsage(T.DynamicDrawUsage);
    geometry.setAttribute(name,attribute);
  }
  const material=new T.ShaderMaterial({
    transparent:true, depthWrite:false, vertexColors:true,
    uniforms:{halfHeight:{value:350}},
    vertexShader:`uniform float halfHeight; attribute float particleSize; attribute float particleOpacity;
      attribute float clodSeed; varying float vClod;
      varying vec3 vColor; varying float vOpacity;
      void main(){ vColor=color; vOpacity=particleOpacity; vClod=clodSeed;
        vec4 mv=modelViewMatrix*vec4(position,1.0);
        gl_Position=projectionMatrix*mv;
        float maxPixels=clodSeed<0.0?120.0:64.0;
        gl_PointSize=clamp(particleSize*projectionMatrix[1][1]*halfHeight/max(1.0,-mv.z),1.0,maxPixels);
      }`,
    fragmentShader:`varying float vClod; varying vec3 vColor; varying float vOpacity;
      void main(){ vec2 p=gl_PointCoord*2.0-1.0;
        float angle=atan(p.y,p.x);
        float shape=length(p)*(1.0+0.12*sin(angle*5.0));
        vec3 tint=vColor;
        if(vClod>0.0){
          // Uneven chunks with a shaded underside and a torn edge.
          shape=length(p)*(1.16+.2*sin(2.*angle+vClod)+.12*sin(5.*angle-vClod)+.09*sin(9.*angle+vClod));
          tint*=1.-.52*p.y-.23*shape+.13*sin(p.x*19.+vClod)*sin(p.y*14.);
        }
        // Water: ragged puffs of mist, and handfuls of drops drawn out by their fall.
        if(vClod<-9.){
          shape=1.;
          for(float i=0.;i<6.;i++){
            vec2 at=.8*sin(vec2(3.1,5.3)*vClod+vec2(2.4,4.1)*i);
            shape=min(shape,length((p-at)*vec2(1.7,1.))*(7.+3.5*sin(vClod+2.1*i)));
          }
        }else if(vClod<-1.5)shape=length(p)*(1.1+.13*sin(2.*angle+vClod)+.1*sin(3.*angle-2.*vClod));
        float alpha=(1.0-smoothstep(vClod<-9.?.35:vClod<0.0?.12:.55,1.0,shape))*vOpacity;
        if(alpha<0.015)discard; gl_FragColor=vec4(tint,alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh=new T.Points(geometry,material);
  mesh.name='Prskanje guma';
  mesh.frustumCulled=false;
  mesh.userData.noCollision=true;
  mesh.visible=false;
  const viewport=new T.Vector4();
  mesh.onBeforeRender=renderer=>{
    material.uniforms.halfHeight.value=renderer.getCurrentViewport(viewport).w*.5;
  };
  scene.add(mesh);
  const wheels=[{x:0,z:0,carry:0},{x:0,z:0,carry:0}];
  let previous=null,lastTime=null,head=0,depth=0,daylight=1,live=0,drops=0,soaked=0;
  const floor=new Float32Array(capacity);
  function clear(){
    life.fill(0); opacity.fill(0); previous=null;live=0;mesh.visible=false;
    for(const wheel of wheels)wheel.carry=0;
  }
  function set(weather){
    depth=clamp(weather.depth??0,0,1);
    daylight=.35+.65*clamp(weather.solar?.day??1,0,1);
  }
  function spawn(x,z,surface,dx,dz,speed,power,slip,isSnow,mudLoad){
    const i=head; head=(head+1)%capacity;
    if(!life[i])live++;
    const n=i*3, side=(random()-.5);
    smokeParticle[i]=0;
    const mist=isSnow&&random()<.58;
    const mudClod=mudLoad>0;
    clods[i]=mudClod?1+random()*6.28:0;
    const kick=mudClod?(1.5+speed*.28+power)*(.55+random()*.8):
      (isSnow?1.0:1.35)+Math.min(3,speed*.18)+power*(isSnow?1.1:1.65)+slip*.18;
    positions[n]=x+(random()-.5)*.16;
    positions[n+1]=surface+.07+random()*.08;
    positions[n+2]=z+(random()-.5)*.16;
    vx[i]=-dx*kick-dz*side*kick*.8;
    vz[i]=-dz*kick+dx*side*kick*.8;
    vy[i]=mudClod?.85+random()*(1.15+speed*.18)+power*.45:
      (isSnow?1.0:1.25)+random()*(isSnow?1.25:1.8)+power*.6;
    life[i]=(isSnow?.65:.48)+random()*(isSnow?.6:.5);
    age[i]=0; floor[i]=surface; snowParticle[i]=Number(isSnow);
    sizes[i]=mudClod?.045+random()**2*(.08+.11*mudLoad):
      isSnow?(mist?.14:.075)+random()*.09:.045+random()*.095;
    const shade=.8+random()*.35;
    colors[n]=(isSnow?.77:mudClod?.105:.22)*shade;
    colors[n+1]=(isSnow?.84:mudClod?.058:.135)*shade;
    colors[n+2]=(isSnow?.9:mudClod?.025:.075)*shade;
    opacity[i]=baseOpacity[i]=isSnow?(mist?.38:.72):mudClod?.96:.88;
  }
  function smoke(x,z,surface,dx,dz,level){
    const i=head,n=i*3;head=(head+1)%capacity;
    if(!life[i])live++;
    positions[n]=x+(random()-.5)*.24;
    positions[n+1]=surface+.16+random()*.16;
    positions[n+2]=z+(random()-.5)*.24;
    vx[i]=-dx*1.6+(random()-.5)*.6;
    vz[i]=-dz*1.6+(random()-.5)*.6;
    vy[i]=.6+random()*.5;
    life[i]=1.05+random()*.55;age[i]=0;floor[i]=surface;
    smokeParticle[i]=1;clods[i]=-1;sizes[i]=.48+random()*.26;
    colors.fill((.72+random()*.18)*daylight,n,n+3);
    baseOpacity[i]=.35+.38*Math.sqrt(level);opacity[i]=baseOpacity[i]*.42;
  }
  // Lake water, thrown up by the hull and the wheels or running off the car.
  // The finest of it hangs in the air as mist.
  function drop(x,y,z,dx,dy,dz,size,level,mist=false){
    const i=head,n=i*3;head=(head+1)%capacity;
    if(!life[i])live++;
    positions[n]=x;positions[n+1]=y;positions[n+2]=z;
    vx[i]=dx;vy[i]=dy;vz[i]=dz;
    smokeParticle[i]=0;snowParticle[i]=Number(mist);clods[i]=mist?-2-6.2*random():-10-6.2*random();
    life[i]=(mist?.5:1.1)+.4*random();age[i]=0;floor[i]=level;
    sizes[i]=size;
    const shade=(.8+.3*random())*daylight;
    colors[n]=.62*shade;colors[n+1]=.67*shade;colors[n+2]=.58*shade;
    opacity[i]=baseOpacity[i]=mist?.2:.72;
  }
  function splash(p,dt){
    // A wet car stops dripping after a while, also when it stands.
    soaked=p.afloat?1:Math.max(0,soaked-dt/15);
    const afloat=p.afloat||0,wet=afloat?0:soaked*helped(p),plunge=Math.min(5,p.splash||0);
    const paddling=afloat*(p.drivePower||0);
    const thrown=plunge*85,total=thrown+paddling*22+wet*16;
    drops=Math.min(20,drops+dt*(compact?.5:1)*total);
    const c=Math.cos(p.yaw),s=Math.sin(p.yaw),way=p.gear<0?-1:1;
    for(;drops>=1;drops--){
      const side=random()<.5?-1:1;
      // To the right of the car's middle and behind it; velocity to the right,
      // ahead and up.
      let u,v,out,ahead,up,size,height=.03,level=lakeLevel,mist=false;
      if(random()*total<thrown){
        const force=.55+.11*plunge;
        mist=random()<.3;
        u=side*(.3+.45*random());v=way*(-1.25-.3*random());
        out=side*(.5+2.5*random())*force;ahead=p.speed*(.35+.6*random());up=(1.1+2.7*random())*force;
        size=mist?.35+.4*random():.16+.24*random();
      }else if(paddling){
        u=side*(.5+.16*random());v=way*(1.05+.4*random());
        out=side*.6*random();ahead=-way*(.4+1.3*random());up=.7+1.2*random();
        size=.1+.12*random();
      }else{
        u=side*.6;v=2.7*random()-1.35;
        out=side*.1;ahead=p.speed*.7;up=0;
        size=.07+.05*random();height=.27;
      }
      const x=p.x+c*u+s*v,z=p.z-s*u+c*v;
      if(wet)level=ground(x,z).height;
      drop(x,level+height,z,c*out-s*ahead,up,-s*out-c*ahead,size,level,mist);
    }
  }
  function update(p,time,rearMud){
    if(!Number.isFinite(time))return;
    const dt=lastTime===null?0:time-lastTime;
    lastTime=time;
    if(dt<0||dt>.28){clear();}
    else if(dt>0&&live){
      for(let i=0;i<capacity;i++){
        if(!life[i])continue;
        age[i]+=dt;
        const n=i*3;
        const smoky=smokeParticle[i];
        if(smoky)sizes[i]+=dt*1.35;
        else vy[i]-=(snowParticle[i]?3.7:8.7)*dt;
        const drag=Math.exp(-(smoky?1.8:snowParticle[i]?1.3:.45)*dt);
        vx[i]*=drag; vz[i]*=drag;
        positions[n]+=vx[i]*dt; positions[n+1]+=vy[i]*dt; positions[n+2]+=vz[i]*dt;
        const remaining=1-age[i]/life[i];
        if(remaining<=0||positions[n+1]<floor[i]){life[i]=0;opacity[i]=0;live--;continue;}
        opacity[i]=baseOpacity[i]*(smoky?(.42+.58*Math.min(1,age[i]*12))*remaining:Math.min(1,remaining*3));
      }
    }
    const {x,z,yaw,speed,suspension}=p;
    // Loaded tractor lugs keep shedding soil after leaving the field.
    const mud=p.vehicle==='tractor'&&depth<=.25?rearMud:null;
    const skid=depth<=.08?(p.brakeSkid??0)*(1-clamp(((p.wet??0)-.15)/.7,0,1)):0;
    const lake=(p.afloat||p.landing)&&depth<=.2&&dt>0&&dt<=.28&&suspension;
    if(lake)splash(p,dt);else drops=0;
    const cleanRoad=p.afloat||!skid&&depth<=.25&&p.soft===0&&!mud?.[0]&&!mud?.[1];
    if(cleanRoad||!Number.isFinite(x+z+yaw+speed)||!suspension||!Number.isFinite(dt)||dt<=0||dt>.28){previous=null;}
    else {
      const limit=Math.min(8,.32+Math.max(Math.abs(speed),Math.abs(previous?.speed??speed))*(dt+.035));
      const turn=previous?Math.abs(Math.atan2(Math.sin(yaw-previous.yaw),Math.cos(yaw-previous.yaw))):0;
      const discontinuity=previous&&(previous.suspension!==suspension||Math.hypot(x-previous.x,z-previous.z)>limit||turn>Math.max(.21,dt*2.55));
      if(discontinuity)clear();
      const c=Math.cos(yaw),s=Math.sin(yaw),isSnow=depth>.25;
      for(let j=0;j<2;j++){
        const u=j? .58:-.58,v=axle/2;
        const wx=x+c*u+s*v,wz=z-s*u+c*v, wheel=wheels[j],ride=suspension[j?3:1];
        const dx=wx-wheel.x,dz=wz-wheel.z, distance=Math.hypot(dx,dz);
        const patch=ground(wx,wz);
        const grounded=ride&&Number.isFinite(ride.hub+ride.surface+patch.height)&&ride.hub-ride.surface<=.034;
        const load=patch.soft?0:(mud?.[j]??0);
        const skidHere=patch.soft?0:skid;
        if(!previous&&grounded&&skidHere){
          const direction=Math.sign(speed);
          smoke(wx,wz,patch.height,-s*direction,-c*direction,skidHere);
        }
        if(previous&&!discontinuity&&Math.abs(speed)>.16&&grounded&&(isSnow||patch.soft||load>0||skidHere)&&distance>.001){
          const wheelSpeed=Math.min(18,distance/dt);
          const power=clamp(p.drivePower??0,0,1);
          const slip=Math.min(4,Math.abs(p.lateralSpeed??0));
          // A row of lugs passes the ground roughly every 20 cm.
          const rate=skidHere?48*Math.sqrt(skidHere):load>0?wheelSpeed*load*(5+power*2):
            (isSnow?8:6)+Math.min(12,wheelSpeed*1.1)+power*24+slip*2;
          wheel.carry=Math.min(6,wheel.carry+rate*dt);
          while(wheel.carry>=1){
            wheel.carry--;
            // Distribute spray along the tyre path even on slower phones.
            const back=wheel.carry/(rate*dt);
            if(skidHere)smoke(wx-back*dx,wz-back*dz,patch.height,dx/distance,dz/distance,skidHere);
            else spawn(wx-back*dx,wz-back*dz,patch.height,dx/distance,dz/distance,wheelSpeed,power,slip,isSnow,load);
          }
        }else wheel.carry=0;
        wheel.x=wx;wheel.z=wz;
      }
      previous={x,z,yaw,speed,suspension};
    }
    mesh.visible=live>0;
    if(!mesh.visible)return;
    for(const name of ['position','color','particleSize','particleOpacity','clodSeed'])geometry.getAttribute(name).needsUpdate=true;
  }
  return {set,update,clear,mesh};

}
