import {beginBend,endBend,registerBend} from './bend-streams.js';
import {Matrix4,Vector3} from 'three';
import {Batch} from './mesh.js';
import {site,clamp} from './site.js';
import {treeGround} from '../src/tree-clearance.js';

// The survey estimates crown size, not actual trunk diameter. Use the same
// nominal stem proportions as the geometry, and retain stocky trees and
// established broad crowns as solid obstacles.
const stemRadius=new Map([['birch',.014],['lime',.018],['ash',.018],['plane',.026],['plum',.018],['purplePlum',.018],['spruce',.020],
  ['globeMaple',.0145],['catalpa',.01],['whiteWillow',.021],['fruit',.018],['apple',.018],['cherry',.018],
  // Shrubs give way like saplings. Their stems are no obstacle at any size.
  ...['shrub','gardenBush','hazel','privet','laurel','box','forsythia','lilac','hydrangea','rose','oleander','redShrub'].map(kind=>[kind,.008])]);
const evergreens=new Set(['spruce','blueSpruce','pine','fir','thuja','cypress','limbedCypress','juniper','laurel','box']);
// Kinds that keep their foliage when the deciduous crowns are bare.
export const evergreen=kind=>evergreens.has(kind);

export function yieldingTree([,,height,width,kind]){
  const radius=stemRadius.get(kind);
  return radius!==undefined&&height>0&&height<=6.5&&width<=5&&height*radius<=.115;
}

// Preserve the existing regional draw batches. Only ranges belonging to a
// flexible tree are registered, even if they share a mesh with static foliage.
export class SaplingBatch extends Batch {
  tree=null;

  bucket(kind,p){
    const bucket=super.bucket(kind,p);
    if(this.tree&&(kind==='leaves'||kind==='bark')){
      const start=bucket.count;
      const spans=bucket.saplings??=[];
      const last=spans.at(-1);
      if(last?.tree!==this.tree||last.end!==start){
        spans.push({tree:this.tree,first:start,end:start});
      }
      this.span=spans.at(-1);
    }
    return bucket;
  }

  face(kind,positions,color,uv,normals,colors){
    this.span=null;
    super.face(kind,positions,color,uv,normals,colors);
    if(this.span)this.span.end+=positions.length;
  }

  flush(){
    const offset=this.scene.children.length;
    const ranges=Array.from(this.buckets.values(),bucket=>bucket.saplings);
    super.flush();
    ranges.forEach((spans,i)=>{
      const mesh=this.scene.children[offset+i];
      for(const {tree,first,end} of spans??[])attachSaplingRange(tree,mesh,first,end,-.28);
    });
  }
}

export const saplingReach=8;
const expandedGeometry=new WeakSet();

export function attachSaplingRange(tree,mesh,first,end,rootOffset){
  const geo=mesh.geometry;
  if(!expandedGeometry.has(geo)){
    // Reserve room for a crown to move outside its undeformed cluster.
    if(!geo.boundingSphere)geo.computeBoundingSphere();
    geo.boundingSphere.radius+=saplingReach;
    expandedGeometry.add(geo);
  }
  // Bending rewrites these vertices, so their arrays stay in memory.
  mesh.userData.keepArrays=true;
  const part={mesh,first,end,root:tree.y+rootOffset};
  tree.ranges.push(part);
  registerBend(part);
}

export function attachSaplingInstance(tree,mesh,index,matrix){
  tree.instances.push({mesh,index,matrix});
}

function deformRange(tree,part,dx,dz,angle){
  const {mesh,root}=part;
  const {position,normal}=mesh.geometry.attributes;
  // A phone lays the batch beside others in streams they share.
  const base=mesh.geometry.userData.base??0,first=part.first+base,end=part.end+base;
  if(!part.positions)beginBend(part);
  part.positions??=position.array.slice(first*3,end*3);
  // An uploaded phone row has a spare byte after every signed XYZ.
  if(!part.normals){
    part.normals=new Float32Array((end-first)*3);
    for(let i=first,j=0;i<end;i++){
      part.normals[j++]=normal.getX(i);
      part.normals[j++]=normal.getY(i);
      part.normals[j++]=normal.getZ(i);
    }
  }
  const rest=part.positions,restNormals=part.normals;
  for(let i=0;i<rest.length;i+=3){
    const height=rest[i+1]-root;
    if(height<=0)continue;
    const at=first+i/3;
    if(!angle){
      position.setXYZ(at,rest[i],rest[i+1],rest[i+2]);
      normal.setXYZ(at,restNormals[i],restNormals[i+1],restNormals[i+2]);
      continue;
    }
    const turn=angle*(.73+.27*clamp(height/tree.height,0,1));
    const s=Math.sin(turn),c=Math.cos(turn);
    const along=(rest[i]-tree.x)*dx+(rest[i+2]-tree.z)*dz;
    const shift=along*(c-1)+height*s;
    position.setXYZ(at,rest[i]+dx*shift,root+height*c-along*s,rest[i+2]+dz*shift);
    const projection=restNormals[i]*dx+restNormals[i+2]*dz;
    const swing=projection*(c-1)+restNormals[i+1]*s;
    normal.setXYZ(at,restNormals[i]+dx*swing,restNormals[i+1]*c-projection*s,restNormals[i+2]+dz*swing);
  }
  for(const attribute of [position,normal]){
    attribute.addUpdateRange(first*attribute.itemSize,(end-first)*attribute.itemSize);
    attribute.needsUpdate=true;
  }
  if(!angle){
    endBend(part);
    delete part.positions;
    delete part.normals;
  }
}

export function createSaplings(trees){
  const entries=new Map();
  for(const [index,entry] of trees.entries()){
    if(!yieldingTree(entry))continue;
    const [x,z]=site(entry[0],entry[1]);
    entries.set(index,{x,y:treeGround(entry,x,z),z,height:entry[2],evergreen:evergreen(entry[4]),ranges:[],instances:[],age:0,bendX:0,bendZ:0});
  }
  const active=new Set(),axis=new Vector3(),pivot=new Vector3(),shift=new Vector3();
  const rotate=new Matrix4(),matrix=new Matrix4();
  let shadowAge=1;
  const hold=.28,release=2.05;
  const recovery=age=>clamp((age-hold)/release,0,1);
  const envelope=t=>(1-t)**2*Math.cos(t*4.25);

  function bend(index,dx,dz,velocity){
    const tree=entries.get(index),length=Math.hypot(dx,dz);
    if(!tree||!Number.isFinite(length)||length<1e-5||!Number.isFinite(velocity)||velocity<=0)return false;
    const amount=clamp(.97+velocity*.043,.97,1.30);
    tree.targetX=dx/length*amount;
    tree.targetZ=dz/length*amount;
    const remaining=envelope(recovery(tree.age));
    tree.bendX*=remaining;
    tree.bendZ*=remaining;
    tree.age=0;
    active.add(tree);
    return true;
  }

  function update(dt,bare){
    if(!active.size||dt<=0)return false;
    shadowAge+=dt;
    let finished=false;
    for(const tree of active){
      const previousAge=tree.age;
      tree.age+=dt;
      // Flex quickly while the bumper is in contact, then return slowly
      // with a small overshoot. Repeat contact holds the tree down.
      if(previousAge<hold){
        const blend=1-Math.exp(-Math.min(dt,hold-previousAge)*24);
        tree.bendX+=(tree.targetX-tree.bendX)*blend;
        tree.bendZ+=(tree.targetZ-tree.bendZ)*blend;
      }
      const recovering=recovery(tree.age);
      const magnitude=Math.hypot(tree.bendX,tree.bendZ);
      const angle=magnitude*envelope(recovering);
      const dx=tree.bendX/(magnitude||1),dz=tree.bendZ/(magnitude||1);
      for(const part of tree.ranges){
        if(part.mesh.parent.visible||!angle||part.positions)deformRange(tree,part,dx,dz,angle);
      }
      if(tree.instances.length&&(!bare||tree.evergreen||!angle||tree.instancedBent)){
        pivot.set(tree.x,tree.y-.16,tree.z);
        axis.set(dz,0,-dx);
        rotate.makeRotationAxis(axis,angle);
        rotate.setPosition(pivot.sub(shift.copy(pivot).applyMatrix4(rotate)));
        for(const part of tree.instances){
          part.mesh.setMatrixAt(part.index,matrix.multiplyMatrices(rotate,part.matrix));
          part.mesh.instanceMatrix.addUpdateRange(part.index*16,16);
          part.mesh.instanceMatrix.needsUpdate=true;
        }
        tree.instancedBent=Boolean(angle);
      }
      if(recovering===1){
        tree.bendX=tree.bendZ=0;
        active.delete(tree);
        finished=true;
      }
    }
    if(finished||shadowAge>=.085){
      shadowAge=0;
      return true;
    }
    return false;
  }
  return {entries,bend,update};
}
