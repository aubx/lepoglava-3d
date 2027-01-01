import * as T from 'three';
import {signSpans} from './bendable-signs.js';
import {roadRange,roofKind} from './mesh.js';

const sq = n => n*n;
const gap = (n,low,high) => Math.max(0,low-n,n-high);

// Keep the large faces of roofs, facades and retaining walls visible all
// the way to the skyline. Tiny fittings produce shimmering subpixel triangles
// from the next street. Order static triangles once and vary only drawRange.
// No per-frame vertex copies, changes to collision geometry or shader branches.
function levels(mesh) {
  const geo=mesh.geometry;
  if(geo.groups.length||geo.drawRange.count!==Infinity||mesh.material.transparent||
     geo.attributes.position.isInterleavedBufferAttribute)return null;
  const p=geo.attributes.position.array;
  // Sent to the graphics card already, and left in the order it has.
  if(!p||geo.index&&!geo.index.array)return null;
  const n=geo.index?.count??geo.attributes.position.count;
  if(n<330||n%3!==0||geo.attributes.position.itemSize!==3)return null;
  const src=geo.index?.array;
  const tier=new Uint8Array(n/3),counts=[0,0,0,0];
  const s=mesh.matrixWorld.elements;
  const scale=s[0]**2+s[1]**2+s[2]**2;
  // A bendable sign keeps every face for as far as its batch is drawn. The
  // fittings that share the batch thin out like any others.
  const spans=signSpans(mesh);
  const whole=spans.length?new Uint8Array(geo.attributes.position.count):null;
  for(const {first,end} of spans)whole.fill(1,first,end);
  for(let i=0;i<n;i+=3){
    const a=src?src[i]*3:i*3,b=src?src[i+1]*3:a+3,c=src?src[i+2]*3:a+6;
    const x=p[b]-p[a],y=p[b+1]-p[a+1],z=p[b+2]-p[a+2];
    const u=p[c]-p[a],v=p[c+1]-p[a+1],w=p[c+2]-p[a+2];
    const area2=(sq(y*w-z*v)+sq(z*u-x*w)+sq(x*v-y*u))*scale*scale;
    const k=whole?.[a/3]||area2>.045?0:area2>.0013?1:area2>.000021?2:3;
    tier[i/3]=k;
    counts[k]+=3;
  }
  if(counts[0]>.92*n)return null;
  for(let i=1;i<4;i++)counts[i]+=counts[i-1];
  const at=[0,counts[0],counts[1],counts[2]];
  const sorted=geo.attributes.position.count>65535?new Uint32Array(n):new Uint16Array(n);
  for(let i=0;i<n;i+=3){
    const k=tier[i/3],j=at[k];
    sorted[j]=src?src[i]:i;
    sorted[j+1]=src?src[i+1]:i+1;
    sorted[j+2]=src?src[i+2]:i+2;
    at[k]+=3;
  }
  geo.setIndex(new T.BufferAttribute(sorted,1));
  return counts;
}

// A phone hands a finished part of the town to the graphics card before the
// rest is built. Its triangles are put in order while they are still here,
// and townDetail() takes the counts from this list.
const ordered=new WeakMap();
const keptWhole=mesh=>{
  const type=mesh.name.split(' ')[0];
  return type==='woods'||type==='leaves'||!!roadRange(mesh.name)||mesh.name.startsWith('Štruka grasses ');
};
export function orderAhead(mesh){
  if(ordered.has(mesh))return;
  mesh.updateWorldMatrix(true,false);
  ordered.set(mesh,keptWhole(mesh)||mesh.name==='terrainGrid'||mesh.userData.landform||mesh.isInstancedMesh||
    mesh.material.isShaderMaterial||Array.isArray(mesh.material)?null:levels(mesh));
}

// Batches are wide and low, and the sphere around one reaches far above the
// roofs and below the ground. Cull what stays put by its box in the scene as
// well. Saplings, cloth and struck signs keep only their enlarged spheres.
function cullBox(mesh,box) {
  if(Object.hasOwn(mesh,'intersectsFrustum')||mesh.userData.keepArrays||mesh.userData.moves||signSpans(mesh).length)return;
  for(const attribute of Object.values(mesh.geometry.attributes))
    if(attribute.usage!==T.StaticDrawUsage||attribute.version)return;
  if(!mesh.geometry.boundingSphere)mesh.geometry.computeBoundingSphere();
  const sphere=mesh.geometry.boundingSphere.clone().applyMatrix4(mesh.matrixWorld);
  const parts=mesh.userData.parts;
  mesh.intersectsFrustum=frustum=>frustum.intersectsSphere(sphere)&&frustum.intersectsBox(box)&&
    (!parts||parts.some(part=>frustum.intersectsBox(part)));
}

export function townDetail(scene,compact,streaming=false) {
  const objects=[],use=new Map(),enrolled=new WeakSet();
  const turf=scene.getObjectByName('Travnjak')?.children??[];
  const counted=m=>{if(m.isMesh&&!enrolled.has(m))use.set(m.geometry,(use.get(m.geometry)||0)+1);};
  const steps=[45**2,92**2,182**2],adaptiveSteps=steps.slice(),buildingRange=620;
  scene.updateMatrixWorld(true);
  scene.traverse(counted);
  function enrol(mesh){
    if(!mesh.isMesh||enrolled.has(mesh))return;
    enrolled.add(mesh);
    // The terrain and the river's banks are the landform itself.
    if(!mesh.visible||mesh.name==='terrainGrid'||mesh.userData.landform||
      mesh.material.isShaderMaterial||Array.isArray(mesh.material))return;
    if(mesh.isInstancedMesh){
      // Only fixed groups opt in. A long view up Štruka can otherwise
      // submit every branch and memorial in the town centre. The shared
      // geometry's own bounds describe just one instance at the origin.
      const far=mesh.userData.detailDistance;
      if(!far)return;
      if(!mesh.boundingBox)mesh.computeBoundingBox();
      const {min,max}=mesh.boundingBox.clone().applyMatrix4(mesh.matrixWorld);
      objects.push({mesh,parts:[{min,max,far}],steps});
      return;
    }
    const g=mesh.geometry;
    if(!g.boundingBox)g.computeBoundingBox();
    const box=g.boundingBox.clone().applyMatrix4(mesh.matrixWorld);
    if(box.isEmpty())return;
    cullBox(mesh,box);
    const type=mesh.name.split(' ')[0];
    const woods=type==='woods',leaves=type==='leaves';
    const road=roadRange(mesh.name);
    // Walls and roof coverings batch separately. A shallow roof can be
    // less than a metre tall even on a three-storey building. Keep it
    // with tall walls through the flyover and the handoff to the driver.
    const roof=roofKind.test(mesh.name)||mesh.name.startsWith('ridge clay ')||type==='campusBrown';
    const sedge=mesh.name.startsWith('Štruka grasses ');
    const keep=woods||road||leaves||sedge;
    const sizes=keep||use.get(g)>1?null:ordered.has(mesh)?ordered.get(mesh):levels(mesh);
    // Carry only major roofs, wall faces and tall tree crowns beyond the
    // old block cutoff. Small fixtures and garden plants stay street-scale.
    const range=tall=>{
      // Gutters, sills and railings on a hillside can span ten vertical metres
      // in one batch. Keep their street-scale range even on a steep block.
      if(compact&&type==='trim'&&tall>=4.2)return 250;
      const skyline=sizes&&sizes[0]&&tall>(compact?7:5);
      // On a steep ridge a short row of trunks can span ten vertical metres.
      // Keep those trunks within the range of their own crowns instead of
      // treating them as buildings on the skyline.
      if(leaves||type==='bark'&&tall>=10)return tall>8?(compact?550:586):520;
      if(road)return road;
      return sedge?92:woods?1600:
        roof||tall>=10?buildingRange:tall<1.8?114:tall<4.2?180:skyline?(compact?390:426):355;
    };
    // A long low strip, like the water of the river, can name its own limit.
    const reach=({min,max})=>mesh.userData.detailFar??range(max.y-min.y);
    // A mesh may name the scaled distances at which its three finer size
    // classes drop out, where the street defaults would thin it too early.
    const own=mesh.userData.detailRanges;
    if(mesh.userData.woodTiles){
      // Each half still has its own distance and fog cutoff. The frustum
      // test selects the corresponding index range for each camera.
      for(const tile of mesh.userData.woodTiles)objects.push({mesh:tile,parts:[{min:tile.min,max:tile.max,far:reach(tile)}]});
      return;
    }
    const parts=(mesh.userData.parts??[box]).map(part=>({min:part.min,max:part.max,far:reach(part)}));
    objects.push({mesh,parts,sizes,steps:own?own.map(sq):roof?steps:adaptiveSteps});
  }
  scene.traverse(enrol);
  let prevX=Infinity,prevY=Infinity,prevZ=Infinity,previousZoom=0,previousFog=0;
  let fineScale=1;
  const detail=camera=>{
    const {x,z}=camera.position;
    const zoom=Math.max(.94,Math.min(1.63,camera.projectionMatrix.elements[5]*.569));
    const fog=scene.fog.density;
    if(sq(x-prevX)+sq(camera.position.y-prevY)+sq(z-prevZ)<3&&Math.abs(zoom-previousZoom)<.03&&fog===previousFog)return;
    prevX=x;prevY=camera.position.y;prevZ=z;previousZoom=zoom;previousFog=fog;
    const distanceScale=1/(zoom*(compact?1:1.55));
    // The wider portrait lens would otherwise drop the houses above
    // Gupčeva mid-turn. Keep their full reach, but thin small triangles
    // at the usual projected distance and still respect fog.
    const flight=camera.userData?.flyover;
    const buildingScale=Math.min(flight?.89:1,distanceScale);
    const threshold=1.94/fog;
    // At street scale individual 1 cm blades project to a fraction of a
    // pixel beyond the next block. The underlying lawn stays visible.
    const grassRange=(compact?47:72)*zoom*fineScale;
    for(const patch of turf)patch.visible=patch.boundingBox.distanceToPoint(camera.position)<grassRange;
    for(const {mesh,parts,sizes,steps} of objects){
      // A phone can schedule the next row while these distances are in
      // hand. Keep just one number on each batch or half of a wood.
      const predict=streaming&&(!mesh.geometry||mesh.geometry.userData.batch);
      let nearest=Infinity,drawGap=Infinity;
      for(const {min,max,far} of parts){
        const r2=sq(gap(x,min.x,max.x))+sq(gap(z,min.z,max.z));
        const scale=far===buildingRange?buildingScale:distanceScale;
        if(predict){
          const limit=Math.min(threshold,far/scale);
          let left=Math.sqrt(r2)-limit;
          // Prioritize rows in the flight direction without changing which
          // rows are visible or retaining anything past the 160 m cutoff.
          if(flight&&left>0&&left<145){
            const ahead=sq(gap(x+flight.x,min.x,max.x))+sq(gap(z+flight.z,min.z,max.z));
            left=Math.min(left,Math.sqrt(ahead)-limit);
          }
          drawGap=Math.min(drawGap,left);
        }
        if(r2<nearest&&r2*scale*scale<far*far)nearest=r2;
      }
      if(predict)mesh.drawGap=drawGap;
      // From above, even a building directly below is distant. Drop tiny
      // fittings before spending that budget on the skyline.
      const height=flight&&sizes?Math.max(0,camera.position.y-parts[0].max.y):0;
      const d2=(nearest+height*height)*distanceScale*distanceScale;
      const count=sizes?sizes[d2<steps[0]?3:d2<steps[1]?2:d2<steps[2]?1:0]:Infinity;
      mesh.visible=count>0&&nearest<threshold*threshold;
      if(sizes)mesh.geometry.drawRange.count=count;
    }
  };
  detail.setScale=scale=>{
    if(scale===fineScale)return;
    // Change the shared thresholds in place. Roads and signs stay whole,
    // roofs and custom tiers keep their distances, and streaming is untouched.
    fineScale=scale;
    for(let i=0;i<steps.length;i++)adaptiveSteps[i]=steps[i]*scale*scale;
    prevX=Infinity;
  };
  // Weather grows the bare winter crowns and hangs the decorations after the
  // town is built. Enrol them before their arrays are released, or every
  // twig in view is drawn at any distance.
  detail.add=root=>{
    if(!root)return;
    root.updateMatrixWorld(true);
    root.traverse(counted);
    root.traverse(enrol);
    prevX=Infinity;
  };
  return detail;
}
