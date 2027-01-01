import * as T from 'three';
import {terrainBlocks} from './terrain-grid.js';
import {regional} from './areas.js';
import {signSpans} from './bendable-signs.js';
import {roadRange,roofKind} from './mesh.js';

const sq = n => n*n;
const tileSide=72;
const gap = (n,low,high) => Math.max(0,low-n,n-high);

// The dense grid is regular. Write it straight into the tile as it comes
// near instead of rebuilding a temporary array for each block on the move.
function fill(blocks,target,length){
  let at=0;
  for(const {options,tier,x,z,end,bottom} of blocks){
    const indices=options[tier];
    if(indices){
      target?.set(indices,at);
      at+=indices.length;
      continue;
    }
    if(!target){at+=(end-x)*(bottom-z)*6;continue;}
    for(let j=z;j<bottom;j++)for(let i=x;i<end;i++){
      const a=j*length+i,b=a+length;
      target[at++]=a;target[at++]=b;target[at++]=a+1;
      target[at++]=a+1;target[at++]=b;target[at++]=b+1;
    }
  }
  return at;
}

// A tile's index changes with distance. Three reads it synchronously on
// upload, including a partial upload, and otherwise only needs its count.
// On a phone the tiles borrow one staging array. A hidden tile can change
// tiers any number of times before the next draw asks for its triangles.
function tileIndices(IndexArray,length){
  const scratch=new IndexArray(tileSide*tileSide*6);
  let current,version;
  return ({capacity,blocks})=>{
    const view=scratch.subarray(0,capacity);
    const buffer=new T.BufferAttribute(view,1);
    Object.defineProperty(buffer,'array',{get(){
      // A departing page may already have detached this shared buffer.
      if(view.byteLength&&(current!==buffer||version!==buffer.version)){
        fill(blocks,view,length);
        current=buffer;
        version=buffer.version;
      }
      return view;
    }});
    return buffer;
  };
}

const tileTest=(sphere,bounds)=>frustum=>frustum.intersectsSphere(sphere)&&frustum.intersectsBox(bounds);

// Wheel contact and terrain normals use the original dense grid. After collision
// indexing, select lighter triangulations in independently culled tiles. Keep
// every vertex at a block boundary so differing resolutions share the same seam.
// Lighter cells bridge the dips in a grade. Where one would show grass through
// a road, given as [x,z,height] samples, that cell keeps the original grid.
export function terrainDetail(mesh,xs,zs,compact,keepDetail=[],roads=[],prepared){
  const tiles=new Map(),length=xs.length;
  const {attributes,index}=mesh.geometry;
  const IndexArray=index?.array.constructor??(attributes.position.count>65535?Uint32Array:Uint16Array);
  const blocks=prepared??terrainBlocks(attributes.position.array,xs,zs,keepDetail,
    Array.isArray(roads)?roads.flat():roads,IndexArray);
  for(const block of blocks){
    const {x,z,end,bottom}=block;
    const column=Math.floor(x/tileSide),row=Math.floor(z/tileSide),key=column+','+row;
    if(!tiles.has(key))tiles.set(key,{column,row,blocks:[],capacity:0,bounds:new T.Box3()});
    const tile=tiles.get(key);
    tile.blocks.push(block);
    tile.capacity+=(end-x)*(bottom-z)*6;
    const point=new T.Vector3();
    for(let j=z;j<=bottom;j++)for(let i=x;i<=end;i++){
      point.fromBufferAttribute(attributes.position,j*length+i);
      tile.bounds.expandByPoint(point);
    }
  }
  // Group adjacent blocks to limit draw calls. Each tile shares the original
  // vertex buffers and has its own bounds for the main camera and the mirrors.
  const parent=mesh.parent;
  parent.remove(mesh);
  function place(index,bounds){
    const geometry=new T.BufferGeometry();
    for(const [name,attribute] of Object.entries(attributes))geometry.setAttribute(name,attribute);
    geometry.setIndex(index);
    geometry.boundingBox=bounds;
    const sphere=geometry.boundingSphere=bounds.getBoundingSphere(new T.Sphere());
    const land=new T.Mesh(geometry,mesh.material);
    land.name=mesh.name;
    land.receiveShadow=mesh.receiveShadow;
    land.renderOrder=mesh.renderOrder;
    land.intersectsFrustum=tileTest(sphere,bounds);
    parent.add(land);
    return land;
  }
  const districts=new Map(),borrow=regional()?tileIndices(IndexArray,length):null;
  for(const tile of tiles.values()){
    tile.buffer=borrow?borrow(tile):new T.BufferAttribute(new IndexArray(tile.capacity),1);
    tile.buffer.setUsage(T.DynamicDrawUsage);
    // The square's environment reflection renders before the first LOD update.
    const at=borrow?tile.capacity:fill(tile.blocks,tile.buffer.array,length);
    tile.land=place(tile.buffer,tile.bounds);
    tile.geometry=tile.land.geometry;
    tile.geometry.setDrawRange(0,at);
    const key=(tile.column>>1)+','+(tile.row>>1);
    if(!districts.has(key))districts.set(key,[]);
    districts.get(key).push(tile);
  }
  // Most of the land in view is far away and drawn at the coarsest step. A
  // district of four tiles that far is one draw of the same triangles.
  const far=[...districts.values()].filter(members=>members.length>1).map(members=>{
    const parts=members.flatMap(tile=>tile.blocks.map(({options})=>options[2]));
    const index=new IndexArray(parts.reduce((sum,part)=>sum+part.length,0));
    let at=0;
    for(const part of parts){
      index.set(part,at);
      at+=part.length;
    }
    const land=place(new T.BufferAttribute(index,1),members.reduce((box,tile)=>box.union(tile.bounds),new T.Box3()));
    land.visible=false;
    return {land,members};
  });
  // The districts have copied their coarse indices. A permanently dense
  // block now draws the same regular grid as a near block in all tiers.
  if(borrow)for(const {blocks} of tiles.values())for(const {options} of blocks){
    if(options[0])options.fill(null);
  }
  return updateTiles(tiles,far,length,compact,!!borrow);
}

// Leave the road samples and original vertex attributes with the builder.
function updateTiles(tiles,far,length,compact,borrow){
  const near=sq(compact?85:121),middle=sq(compact?207:295);
  let prevX=Infinity,prevZ=Infinity;
  return (x,z)=>{
    if(sq(x-prevX)+sq(z-prevZ)<144)return;
    prevX=x;prevZ=z;
    for(const {blocks,buffer,geometry} of tiles.values()){
      let changed=false;
      for(const block of blocks){
        const d=sq(gap(x,block.west,block.east))+sq(gap(z,block.north,block.south));
        const tier=d<near?0:d<middle?1:2;
        if(block.options[tier]!==block.options[block.tier])changed=true;
        block.tier=tier;
      }
      if(!changed)continue;
      const at=fill(blocks,borrow?null:buffer.array,length);
      geometry.setDrawRange(0,at);
      buffer.clearUpdateRanges();
      buffer.addUpdateRange(0,at);
      buffer.needsUpdate=true;
    }
    for(const {land,members} of far){
      land.visible=members.every(({blocks})=>blocks.every(({tier})=>tier===2));
      for(const tile of members)tile.land.visible=!land.visible;
    }
  };
}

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
  ordered.set(mesh,keptWhole(mesh)||mesh.name==='Kunagora'||mesh.userData.landform||mesh.isInstancedMesh||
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
    if(!mesh.visible||mesh.name==='Kunagora'||mesh.userData.landform||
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
