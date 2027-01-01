import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const clothMeshes=new WeakMap();

// u measures distance from the spar or hoist, v runs along the attached edge.
export function flagPanel(columns,rows,point,{uv=(u,v)=>[u,1-v],color=()=>[1,1,1],reverse=false}={}){
  const positions=[],tex=[],colors=[],indices=[];
  const samples=new Float32Array((columns+1)*(rows+1)*2);
  for(let row=0;row<=rows;row++){
    for(let col=0;col<=columns;col++){
      const u=col/columns,v=row/rows,k=row*(columns+1)+col;
      const p=point(u,v);
      positions.push(...p);
      tex.push(...uv(u,v));
      colors.push(...color(p));
      samples.set([u,v],k*2);
      if(col<columns&&row<rows){
        const next=k+columns+1;
        indices.push(...(reverse?[k,k+1,next,k+1,next+1,next]:[k,next,k+1,k+1,next,next+1]));
      }
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(tex,2));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);
  // A horizontal bend axis normal to the cloth's rest plane.
  const a=point(0,0),b=point(0,1),c=point(1,.5);
  const hoist=new T.Vector3(...b).sub(new T.Vector3(...a));
  const span=new T.Vector3(...c).sub(new T.Vector3(...a).lerp(new T.Vector3(...b),.5));
  const length=span.length();
  const normal=hoist.cross(span);
  normal.y=0;
  normal.normalize();
  return {geometry,samples,length,normal};
}

export function flagMesh(parent,name,material,panels,renderOrder=0){
  if(!panels.length)return;
  const geometry=mergeGeometries(panels.map(panel=>panel.geometry));
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  const position=geometry.attributes.position;
  position.setUsage(T.DynamicDrawUsage);
  geometry.attributes.normal.setUsage(T.DynamicDrawUsage);
  let offset=0,margin=0;
  for(const panel of panels){
    panel.offset=offset;
    offset+=panel.geometry.attributes.position.count;
    margin=Math.max(margin,panel.length*.60);
    panel.geometry.dispose();
    delete panel.geometry;
  }
  geometry.boundingSphere.radius+=margin;
  // Keep the entire indexed grid when town detail reduces static triangles.
  geometry.setDrawRange(0,geometry.index.count);
  const mesh=new T.Mesh(geometry,material);
  mesh.name=name;
  mesh.renderOrder=renderOrder;
  mesh.receiveShadow=true;
  // Only the rigid hardware casts shadows into the cached sunlight map.
  mesh.userData.noCollision=true;
  clothMeshes.set(mesh,{rest:position.array.slice(),panels});
  parent.add(mesh);
}

// Area-weighted vertex normals over raw arrays. This gives the same result
// as BufferGeometry.computeVertexNormals without a vector object and an
// attribute read for every corner, at a fraction of the script time.
function clothNormals(geometry){
  const index=geometry.index.array,position=geometry.attributes.position.array;
  const attribute=geometry.attributes.normal,normal=attribute.array;
  normal.fill(0);
  for(let i=0;i<index.length;i+=3){
    const a=index[i]*3,b=index[i+1]*3,c=index[i+2]*3;
    const ax=position[a],ay=position[a+1],az=position[a+2];
    const ux=position[c]-position[b],uy=position[c+1]-position[b+1],uz=position[c+2]-position[b+2];
    const vx=ax-position[b],vy=ay-position[b+1],vz=az-position[b+2];
    const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;
    normal[a]+=nx;normal[a+1]+=ny;normal[a+2]+=nz;
    normal[b]+=nx;normal[b+1]+=ny;normal[b+2]+=nz;
    normal[c]+=nx;normal[c+1]+=ny;normal[c+2]+=nz;
  }
  for(let i=0;i<normal.length;i+=3){
    const x=normal[i],y=normal[i+1],z=normal[i+2],length=Math.hypot(x,y,z)||1;
    normal[i]=x/length;normal[i+1]=y/length;normal[i+2]=z/length;
  }
  attribute.needsUpdate=true;
}

export function createFlagWind(scene){
  scene.updateMatrixWorld(true);
  const batches=[];
  const rotation=new T.Quaternion(),direction=new T.Vector3();
  scene.traverse(mesh=>{
    const cloth=clothMeshes.get(mesh);
    if(!cloth)return;
    const worldRotation=mesh.getWorldQuaternion(rotation);
    for(const panel of cloth.panels){
      direction.copy(panel.normal).applyQuaternion(worldRotation);
      panel.worldX=direction.x;
      panel.worldZ=direction.z;
      const {x,z}=mesh.localToWorld(direction.fromArray(cloth.rest,panel.offset*3));
      panel.phase=Math.sin(x*.71+z*1.17)*3.1;
    }
    const batch={mesh,...cloth,drawn:true};
    // Cloth outside the view keeps its last pose until it is drawn again.
    mesh.onBeforeRender=()=>{batch.drawn=true;};
    batches.push(batch);
  });
  let elapsed=0,clock=0,phase=0,speed=0,windX=0,windZ=0;
  return function update(w,dt){
    elapsed+=dt;
    if(elapsed<1/30)return;
    dt=elapsed;
    elapsed=0;
    clock+=dt;
    const target=Math.min(48,Math.max(0,w.wind));
    const blend=1-Math.exp(-dt*3);
    speed+=(target-speed)*blend;
    windX+=(-Math.sin(w.windAngle)-windX)*blend;
    windZ+=(Math.cos(w.windAngle)-windZ)*blend;
    const pressure=speed/(speed+13);
    const amplitude=.002+.36*pressure;
    phase+=dt*(.9+speed*.19);
    for(const batch of batches){
      const {mesh,rest,panels}=batch;
      if(!batch.drawn)continue;
      batch.drawn=false;
      let visible=true;
      for(let node=mesh;node;node=node.parent)visible&&=node.visible;
      if(!visible)continue;
      const geometry=mesh.geometry,position=geometry.attributes.position,array=position.array;
      for(const {offset,samples,length,normal,worldX,worldZ,phase:seed} of panels){
        const crosswind=windX*worldX+windZ*worldZ;
        const gust=.8+.14*Math.sin(clock*1.6+seed)+.06*Math.sin(clock*3.1-seed*.6);
        for(let i=0;i<samples.length;i+=2){
          const u=samples[i],v=samples[i+1];
          if(u===0)continue;
          const travel=phase-u*9+v*2+seed;
          const fold=Math.sin(travel)+.25*Math.sin(travel*1.77+v*4);
          const side=length*u*(amplitude*gust*fold+.24*pressure*crosswind*u);
          const lift=length*u*u*(.11*pressure+.24*amplitude*Math.sin(travel-.9));
          const j=(offset+i/2)*3;
          array[j]=rest[j]+normal.x*side;
          array[j+1]=rest[j+1]+lift;
          array[j+2]=rest[j+2]+normal.z*side;
        }
      }
      position.needsUpdate=true;
      clothNormals(geometry);
    }
  };
}
