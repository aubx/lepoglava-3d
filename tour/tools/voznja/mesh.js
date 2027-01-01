import {gravelEdges} from './gravel-edges.js';
import {packVertices} from './packing.js';
import * as T from 'three';
import {TAU} from './site.js';
import {attachSignSpans,recordSignSpan,signSpans} from './bendable-signs.js';
import {textureScale} from './lean.js';
import {built,everywhere,fine,isTown,outline,regional} from './areas.js';

const colorCache = new Map();
const temp = new T.Color();
export function rgb(c) {
  if (Array.isArray(c)) return c;
  if (!colorCache.has(c)) colorCache.set(c,temp.set(c).toArray());
  return colorCache.get(c);
}
export function tint(color,amount) {return rgb(color).map(v=>v*amount);}
export const add = (a,b) => [a[0]+b[0],a[1]+b[1],a[2]+b[2]];
const minus = (a,b) => [a[0]-b[0],a[1]-b[1],a[2]-b[2]];
export const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
// Math.hypot(x,y,z) in the steps Chrome takes, scaled by the largest number and
// summed with a correction, without the call and its list of arguments.
function span(x,y,z) {
  x=Math.abs(x);y=Math.abs(y);z=Math.abs(z);
  const most=Math.max(x,y,z);
  if(!(most>0&&most<Infinity))return Math.hypot(x,y,z);
  const a=x/most,b=y/most,c=z/most,first=a*a,second=b*b,sum=first+second;
  return Math.sqrt(sum+(c*c-((sum-first)-second)))*most;
}
export const unit = a => { const length=span(a[0],a[1],a[2])||1;return [a[0]/length,a[1]/length,a[2]/length]; };
export function frame(x,y,z,yaw=0) {
  const c=Math.cos(yaw), s=Math.sin(yaw);
  const at=(u,v,w)=>[x+c*u+s*w,y+v,z-s*u+c*w];
  at.yaw=yaw;
  return at;
}

// Keep the room choice constant across an opening's triangles and across reloads.
export function roomSeed(x,y,z) {
  let n=Math.imul(Math.round(x*37),1597334677)^Math.imul(Math.round(y*37),3812015801)^
    Math.imul(Math.round(z*37),95868979);
  n=Math.imul(n^(n>>>16),73244475);
  return 1+((n^(n>>>16))>>>0)/4294967296;
}

// Some faces use their town position as the coordinate, hundreds of metres
// either way. The shift has to stay far beyond any of them, or the weather
// shader folds one end of an ordinary wall to the middle of the town.
export const bladeShift=-10000;

// Batch names start with the finish. Weathering and distance culling
// recognise roof coverings here, excluding the tiled fountain basins.
export const roofKind=/^(?!basin)[^ ]*(?:roof|tile|slate|clay)/i;

// The corners of a batch while it grows, in pieces of 512. The numbers go
// straight into arrays of the type that is uploaded, flush() copies them once
// to their full length, and the pieces then serve the next batch.
const pieceRoom=512,spare=[];
// Most batches of a street have a few faces of each finish in each
// neighbourhood. Their first piece is a small one.
const firstRoom=64,small=[];
let building=true;
class Piece {
  constructor(room) {
    this.room=room;
    // All five streams have the same lifetime. A single scratch buffer
    // can be detached as soon as the last index has been copied.
    const stride=room*Float32Array.BYTES_PER_ELEMENT;
    const buffer=new ArrayBuffer(stride*14);
    this.pos=new Float32Array(buffer,0,room*3);
    this.normal=new Float32Array(buffer,3*stride,room*3);
    this.uv=new Float32Array(buffer,6*stride,room*2);
    this.color=new Float32Array(buffer,8*stride,room*3);
    this.index=new Uint32Array(buffer,11*stride,room*3);
  }
}
class Bucket {
  count=0;   // corners
  indices=0;
  highest=0;
  pieces=[];
  piece=null;
  constructor(kind,x,z) {this.kind=kind;this.x=x;this.z=z;}
  // The piece that holds the next corners of one face.
  open(count) {
    let piece=this.piece;
    if(!piece||piece.count+count>piece.room){
      const first=!this.pieces.length&&count<=firstRoom;
      piece=this.piece=count>pieceRoom?new Piece(count):first?small.pop()??new Piece(firstRoom):spare.pop()??new Piece(pieceRoom);
      piece.count=piece.indices=0;
      this.pieces.push(piece);
    }
    return piece;
  }
  // The worker has no more faces to add here. Send a single, exactly
  // sized piece instead of retaining the unused tail of each neighbourhood.
  pack(){
    const packed=new Piece(this.count);
    packed.count=this.count;
    packed.indices=this.indices;
    let at=0,corner=0;
    for(const p of this.pieces){
      for(const name of ['pos','normal','uv','color']){
        const size=name==='uv'?2:3;
        packed[name].set(p[name].subarray(0,p.count*size),at*size);
      }
      packed.index.set(p.index.subarray(0,p.indices),corner);
      // The worker stays alive for later jobs. Drop this completed piece
      // now, while the page is still allocating the rest of the town.
      p.pos.buffer.transfer?.(0);
      at+=p.count;
      corner+=p.indices;
    }
    this.pieces=[this.piece=packed];
    return packed.pos.buffer;
  }
  // Join plain tile batches before the final copy. The pieces already
  // contain complete faces, so only the second tile's indices need a shift.
  append(other) {
    for(const piece of other.pieces){
      for(let i=0;i<piece.indices;i++)piece.index[i]+=this.count;
      this.pieces.push(piece);
    }
    this.highest=this.count+other.highest;
    this.count+=other.count;
    this.indices+=other.indices;
  }
  join(name,size) {
    const array=new Float32Array(this.count*size);
    let at=0;
    for(const piece of this.pieces){
      array.set(piece[name].subarray(0,piece.count*size),at);
      at+=piece.count*size;
    }
    return new T.BufferAttribute(array,size);
  }
  // A phone's static batch never holds its normals and colours as floats at
  // full length. These are the whole numbers lean.js would upload, so the
  // town takes 26 bytes a corner while it is built instead of 44. A finish
  // that leaves the range keeps floats: a brightened colour at half width
  // where the browser has them, a normal as it was.
  joinPacked(name,size,Type,scale,low) {
    const array=new Type(this.count*size);
    let at=0;
    for(const piece of this.pieces){
      const source=piece[name],end=piece.count*size;
      for(let i=0;i<end;i++){
        const value=source[i];
        if(value<low||value>1)return name==='color'?this.joinHalf(name):this.join(name,size);
        array[at++]=Math.floor(value*scale+.5);
      }
    }
    return new T.BufferAttribute(array,size,true);
  }
  joinHalf(name) {
    if(typeof Float16Array==='undefined')return this.join(name,3);
    const array=new Float16Array(this.count*3);
    let at=0;
    for(const piece of this.pieces){
      array.set(piece[name].subarray(0,piece.count*3),at);
      at+=piece.count*3;
    }
    return new T.BufferAttribute(array,3);
  }
  joinIndex() {
    const array=new (this.highest>=65535?Uint32Array:Uint16Array)(this.indices);
    let at=0;
    for(const piece of this.pieces){
      array.set(piece.index.subarray(0,piece.indices),at);
      at+=piece.indices;
    }
    return new T.BufferAttribute(array,1);
  }
  close(compact) {
    // One 512-vertex piece occupies 28 KiB. Retaining the entire largest
    // batch through the tree build duplicates hundreds of MB on phones.
    for(const piece of this.pieces){
      if(building&&piece.room===pieceRoom&&(!compact||spare.length<(regional()?128:512)))spare.push(piece);
      else if(building&&piece.room===firstRoom&&small.length<(regional()?512:2048))small.push(piece);
      else if(compact)piece.pos.buffer.transfer?.(0);
    }
    this.pieces.length=0;
    this.piece=null;
  }
}
const wholeSheet=[0,0,1,0,1,1,0,1];
// Whether a finish is built in every area, by name.
const shared=new Map();
// Finishes laid in strips and patches, and trunks.
const welded=/^(?:pavers|grass|carriageway|asphalt|roadPaint|cultivation|bark)(?: |$)/;

// Bounds of a plain position array, in the arithmetic of computeBoundingBox()
// and computeBoundingSphere() without their calls for every corner.
function bound(geometry) {
  const p=geometry.attributes.position.array,box=new T.Box3(),sphere=new T.Sphere();
  let west=Infinity,low=Infinity,north=Infinity,east=-Infinity,high=-Infinity,south=-Infinity;
  for(let i=0;i<p.length;i+=3){
    const x=p[i],y=p[i+1],z=p[i+2];
    west=Math.min(west,x);low=Math.min(low,y);north=Math.min(north,z);
    east=Math.max(east,x);high=Math.max(high,y);south=Math.max(south,z);
  }
  box.min.set(west,low,north);box.max.set(east,high,south);
  box.getCenter(sphere.center);
  const {x,y,z}=sphere.center;
  let square=0;
  for(let i=0;i<p.length;i+=3){
    const dx=x-p[i],dy=y-p[i+1],dz=z-p[i+2];
    square=Math.max(square,dx*dx+dy*dy+dz*dz);
  }
  sphere.radius=Math.sqrt(square);
  if(Number.isNaN(sphere.radius))geometry.computeBoundingSphere(); // reports the bad mesh
  geometry.boundingSphere=sphere;
  return box;
}

// A batch gives every face corners of its own. Along a road, a verge or a
// trunk the next face repeats two of them exactly: the same place, normal,
// coordinate and colour. A phone keeps one of each and lets the triangles
// share it, which draws the same picture from fewer corners. Only a batch
// that nothing finds again by corner number is welded: the surfaces under
// the wheels and the trunks as soon as they are made, so that the town is
// smaller while it is built, and the rest when batches are joined.
let table=new Int32Array(0),renumber=new Uint32Array(0);
const whole=array=>array.BYTES_PER_ELEMENT===4?new Uint32Array(array.buffer,array.byteOffset,array.length):
  array.BYTES_PER_ELEMENT===2?new Uint16Array(array.buffer,array.byteOffset,array.length):
  new Uint8Array(array.buffer,array.byteOffset,array.length);
function weld(geometry,fresh=true){
  const names=Object.keys(geometry.attributes),index=geometry.index;
  const count=geometry.attributes.position.count;
  if(!index||count<4)return;
  let room=64;
  while(room<count*2)room*=2;
  const order=index.array;
  const kept=packVertices(geometry.attributes,names,order,count,room)??weldJS(geometry,names,order,count,room);
  if(kept===count)return;
  if(kept<=65535&&order instanceof Uint32Array)geometry.setIndex(new T.BufferAttribute(new Uint16Array(order),1));
  for(const name of names){
    const {array,itemSize,normalized}=geometry.attributes[name],length=kept*itemSize;
    // Arrays that a builder may still hold are copied instead of cut short.
    const short=fresh&&array.byteOffset===0&&array.buffer.transfer?
      new array.constructor(array.buffer.transfer(length*array.BYTES_PER_ELEMENT)):array.slice(0,length);
    geometry.setAttribute(name,new T.BufferAttribute(short,itemSize,normalized));
  }
}

function weldJS(geometry,names,order,count,room){
  if(table.length<room)table=new Int32Array(room);
  if(renumber.length<count)renumber=new Uint32Array(Math.max(count,65536));
  table.fill(-1,0,room);
  const streams=names.map(name=>whole(geometry.attributes[name].array)),steps=names.map(name=>geometry.attributes[name].itemSize);
  const mask=room-1,most=streams.length,pos=whole(geometry.attributes.position.array);
  let kept=0;
  for(let i=0;i<count;i++){
    // Position alone separates almost all corners. UVs, normal and colour
    // are still compared bit for bit before two vertices can share a slot.
    const j=i*3;
    let hash=Math.imul(pos[j],0x9e3779b1)^Math.imul(pos[j+1],0x85ebca6b)^Math.imul(pos[j+2],0xc2b2ae35);
    // Round numbers differ only in their high bits. Fold those down.
    hash=Math.imul(hash^hash>>>16,0x85ebca6b);
    let at=(hash^hash>>>13)&mask;
    for(;;){
      const other=table[at];
      if(other<0){
        if(kept!==i)for(let s=0;s<most;s++){
          const words=streams[s],step=steps[s];
          for(let k=0;k<step;k++)words[kept*step+k]=words[i*step+k];
        }
        table[at]=kept;
        renumber[i]=kept++;
        break;
      }
      let same=true;
      for(let s=0;s<most&&same;s++){
        const words=streams[s],step=steps[s];
        for(let k=0;k<step;k++)if(words[other*step+k]!==words[i*step+k]){same=false;break;}
      }
      if(same){renumber[i]=other;break;}
      at=at+1&mask;
    }
  }
  if(kept===count)return kept;
  for(let i=0;i<order.length;i++)order[i]=renumber[order[i]];
  return kept;
}

const ground=new Map();

// Geometry made by flush() belongs to its one mesh. Once joined into a wider
// batch its arrays can be returned at once instead of waiting to be collected.
const flushed=new WeakSet();

// Combine static shapes by material and neighbourhood. A wall with many
// window frames and sills costs one draw per finish, not one draw per part.
export class Batch {
  constructor(scene, materials, region=80) {
    this.scene=scene;
    this.materials=materials;
    this.buckets=new Map();
    this.recent=new Map();
    this.region=region;
  }
  // The worker wrote the same pieces into its own neighbourhood buckets.
  // Resume a shared bucket at the end of the incoming stream, never in the
  // unused tail of the piece that preceded it.
  include(buckets){
    for(const [name,incoming] of buckets){
      const current=this.buckets.get(name);
      if(!current)this.buckets.set(name,Object.assign(new Bucket(),incoming));
      else{
        current.append(incoming);
        current.piece=incoming.piece;
      }
    }
    buckets.clear();
  }
  // The corners that wait for the next flush.
  get waiting() {
    let corners=0;
    for(const bucket of this.buckets.values())corners+=bucket.count;
    return corners;
  }
  streetLight([x,y,z],options={}) {
    (this.scene.userData.streetLights??=[]).push({type:'led',x,y,z,...options});
  }
  bucket(kind,p) {
    // The next face of a finish is mostly in the same neighbourhood.
    const x=Math.round(p[0]/this.region),z=Math.round(p[2]/this.region),recent=this.recent.get(kind);
    if(recent&&recent.x===x&&recent.z===z)return recent;
    const id=kind+' '+x+' '+z;
    let b=this.buckets.get(id);
    if (!b) {
      b=new Bucket(kind,x,z);
      this.buckets.set(id,b);
    }
    this.recent.set(kind,b);
    return b;
  }
  // Keep the parts of a small structure together in a phone outline. Share
  // the existing material buckets without changing how the next model is culled.
  wholeModel() {
    if(!regional()||this.placed===false)return this;
    const model=Object.create(this);
    model.placed=false;
    return model;
  }
  // Where a phone builds one area in full, a batch laid out in the town's
  // own coordinates keeps the other areas in outline: their small faces are
  // dropped as they arrive. The surfaces under the wheels and every sign
  // stay whole. A batch drawn for the whole horizon sets `everywhere`. One
  // in a group that is placed, or outside the town's scene, is a model in
  // its own coordinates.
  absent(kind,positions) {
    const p=positions[0];
    if(this.placed===undefined){
      let node=this.scene;
      while(node?.isObject3D&&!isTown(node)&&
        node.position.lengthSq()===0&&node.quaternion.w===1&&node.scale.x===1&&node.scale.y===1&&node.scale.z===1)node=node.parent;
      this.placed=!this.everywhere&&isTown(node);
    }
    if(!this.placed||this.sign||built(p[0],p[2]))return false;
    let kept=shared.get(kind);
    if(kept===undefined)shared.set(kind,kept=everywhere.test(kind)?1:fine.test(kind)?-1:0);
    if(kept)return kept<0;
    // Twice the area of the fan, until it is large enough.
    let twice=0;
    for(let i=2;i<positions.length;i++){
      const d=positions[i-1],e=positions[i];
      const ux=d[0]-p[0],uy=d[1]-p[1],uz=d[2]-p[2],vx=e[0]-p[0],vy=e[1]-p[1],vz=e[2]-p[2];
      twice+=span(uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx);
      if(twice>=2*outline)return false;
    }
    return true;
  }
  beginSign(sign) {this.sign=sign;}
  endSign() {this.sign=null;}
  face(kind, positions, color, uv, normals, colors) {
    if(this.absent(kind,positions))return;
    const b=this.bucket(kind,positions[0]), start=b.count, count=positions.length;
    // Both triangles of a pad quad share its first vertex. Keep them in
    // the existing marking batch with the kerbs until contact is indexed.
    if(this.cushion)(b.cushions??=new Map()).set(start,this.cushion);
    if(this.softVegetation){
      // A run of adjoining hedge faces shares a range in the static batch.
      const spans=b.softVegetation??=[],last=spans.at(-1);
      if(last?.[1]===start)last[1]+=positions.length;
      else spans.push([start,start+positions.length]);
    }
    if(this.sign)recordSignSpan(b.signs??=[],this.sign,start,start+positions.length);
    const c=rgb(color);
    // Loose grass blades and hedge cores share the untextured finishes. A
    // shifted coordinate lets the weather shader dry them in winter without a
    // batch of their own. Blooms are shifted twice and fold away.
    const shift=this.softVegetation&&(kind==='trim'||kind==='solid')?this.softVegetation==='bloom'?2*bladeShift:bladeShift:0;
    let nx=0,ny=0,nz=0;
    if(!normals){
      // Take the first triangle of the fan that has any area. A fan closing
      // to a point, like the foot of a shrub, starts on a doubled vertex,
      // and a zero normal lights as an invalid colour, not as black.
      const a=positions[0];
      for(let i=2;i<positions.length;i++){
        const d=positions[i-1],e=positions[i];
        const ux=d[0]-a[0],uy=d[1]-a[1],uz=d[2]-a[2];
        const vx=e[0]-a[0],vy=e[1]-a[1],vz=e[2]-a[2];
        nx=uy*vz-uz*vy;ny=uz*vx-ux*vz;nz=ux*vy-uy*vx;
        const length=span(nx,ny,nz);
        if(length>1e-12){nx/=length;ny/=length;nz/=length;break;}
        nx=0;ny=1;nz=0;
      }
    }
    const piece=b.open(count),{pos,normal,uv:sheet,color:paint,index}=piece;
    let corner=piece.indices;
    for (let i=0,k=piece.count*3,at=piece.count*2;i<count;i++,k+=3,at+=2) {
      const point=positions[i],ink=colors?colors[i]:c;
      pos[k]=point[0];pos[k+1]=point[1];pos[k+2]=point[2];
      if(normals){
        const n=normals[i];
        normal[k]=n[0];normal[k+1]=n[1];normal[k+2]=n[2];
      }else{
        normal[k]=nx;normal[k+1]=ny;normal[k+2]=nz;
      }
      sheet[at]=uv[i*2]+shift;sheet[at+1]=uv[i*2+1];
      paint[k]=ink[0];paint[k+1]=ink[1];paint[k+2]=ink[2];
      if (i>=2) {
        index[corner++]=start;index[corner++]=start+i-1;index[corner++]=start+i;
      }
    }
    if(count>2)b.highest=start+count-1;
    b.count+=count;
    b.indices+=corner-piece.indices;
    piece.count+=count;
    piece.indices=corner;
  }
  quad(kind,a,b,c,d,color,uv=wholeSheet,normals,colors) {
    this.face(kind,[a,b,c,d],color,uv,normals,colors);
  }
  // The other side of a thin sheet in its own colour. Finishes draw both
  // sides, so two sheets in one plane would flicker.
  lining(kind,[a,b,c,d],color,uv) {
    const [x,y,z]=unit(cross(minus(b,a),minus(d,a))).map(n=>n*.009);
    const [e,f,g,h]=[d,c,b,a].map(p=>[p[0]-x,p[1]-y,p[2]-z]);
    this.quad(kind,e,f,g,h,color,uv);
  }
  box(pos,sz,color,yaw=0,kind='solid',omitBase=false) {
    const [x,y,z]=sz.map(v=>v/2), f=frame(...pos,yaw);
    const a=f(-x,-y,z), b=f(x,-y,z), c=f(x,y,z), d=f(-x,y,z);
    const e=f(-x,-y,-z), g=f(x,-y,-z), h=f(x,y,-z), i=f(-x,y,-z);
    // Untextured glazing uses the same unit reveal coordinates as panel().
    const pane=kind==='glass'&&!this.materials.glass?.map;
    const u=pane?undefined:[0,0,2*x,0,2*x,2*y,0,2*y],v=pane?undefined:[0,0,2*z,0,2*z,2*y,0,2*y];
    this.quad(kind,a,b,c,d,color,u);
    this.quad(kind,g,e,i,h,color,u);
    this.quad(kind,b,g,h,c,color,v);
    this.quad(kind,e,a,d,i,color,v);
    this.quad(kind,d,c,h,i,color,[0,0,2*x,0,2*x,2*z,0,2*z]);
    if(!omitBase) this.quad(kind,e,g,b,a,color);
  }
  tube(a,b,r0,r1,color,sides=8,kind='solid',cap=true) {
    const d=minus(b,a), n=unit(d), len=span(d[0],d[1],d[2]);
    const u=unit(cross(Math.abs(n[1])>.85?[0,0,1]:[0,1,0],n)),v=cross(n,u);
    const top=[],normals=[],bottom=[];
    for (let i=0;i<sides;i++) {
      const θ=TAU*i/sides,c=Math.cos(θ),s=Math.sin(θ);
      const x=c*u[0]+s*v[0],y=c*u[1]+s*v[1],z=c*u[2]+s*v[2];
      normals.push([x,y,z]);
      bottom.push([a[0]+x*r0,a[1]+y*r0,a[2]+z*r0]);
      top.push([b[0]+x*r1,b[1]+y*r1,b[2]+z*r1]);
    }
    const ulen=Math.PI*(r0+r1);
    for(let i=0;i<sides;i++) {
      const j=(i+1)%sides,t0=ulen*i/sides,t1=ulen*(i+1)/sides;
      this.quad(kind,bottom[i],bottom[j],top[j],top[i],color,[t0,0,t1,0,t1,len,t0,len],
        [normals[i],normals[j],normals[j],normals[i]]);
      if(cap) this.face(kind,[b,top[i],top[j]],color,[0,0,1,0,1,1]);
    }
  }
  panel(kind,at,x,y,z,w,h,color=0xffffff,uv=[0,0,1,0,1,1,0,1]) {
    const l=x-w/2,r=x+w/2,t=y+h/2,b=y-h/2;
    this.quad(kind,at(l,b,z),at(r,b,z),at(r,t,z),at(l,t,z),color,uv);
  }
  // The pane may run on behind its frame. Its picture keeps its size.
  roomPanel(kind,at,x,y,z,w,h,color,behind=0) {
    const e=behind/w,f=behind/h;
    w+=2*behind;h+=2*behind;
    if(this.materials[kind].userData.roomGlazing&&(w*h>=outline||!this.absent(kind,[at(x-w/2,y-h/2,z)]))) {
      const b=this.bucket(kind,at(x-w/2,y-h/2,z));
      (b.rooms??=[]).push([b.count,roomSeed(...at(x,y,z))]);
    }
    this.panel(kind,at,x,y,z,w,h,color,[-e,-f,1+e,-f,1+e,1+f,-e,1+f]);
  }
  // A flush in the middle of a builder's work passes "early". A finish that
  // a later builder registers then waits in its bucket for the next flush,
  // and a builder that reads the waiting buckets is told first through
  // "leaving".
  flush(early=false) {
    if(early)this.leaving?.();
    gravelEdges(this.buckets,this.materials,this.ground);
    const compact=this.materials.solid?.userData?.compact;
    for(const [name,b] of this.buckets){
      if(early&&!this.materials[b.kind])continue;
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',b.join('pos',3));
      // A bending sign rewrites its normals as floats.
      geo.setAttribute('normal',compact&&!b.signs?b.joinPacked('normal',3,Int8Array,127,-1):b.join('normal',3));
      geo.setAttribute('uv',b.join('uv',2));
      geo.setAttribute('color',compact?b.joinPacked('color',3,Uint8Array,255,0):b.join('color',3));
      geo.setIndex(b.joinIndex());
      flushed.add(geo);
      // lean.js hands these arrays back as soon as the graphics card has them.
      geo.userData.batch=true;
      b.close(compact);
      geo.boundingBox=bound(geo);
      const {marking,roadPaintOverlay}=this.materials;
      const finish=this.materials[b.kind];
      const material=roadPaintOverlay&&finish===marking&&
        (b.kind==='roadPaint'||b.kind.startsWith('roadPaint '))?roadPaintOverlay:finish;
      if(!material) throw Error('Unknown surface '+b.kind);
      if(material.userData.roomGlazing) {
        const rooms=new Float32Array(b.count);
        for(const [start,seed] of b.rooms??[])rooms.fill(seed,start,start+4);
        geo.setAttribute('roomSeed',new T.BufferAttribute(rooms,1));
      }
      if(regional()&&this.constructor===Batch&&!b.signs&&!b.softVegetation&&!b.cushions){
        let plain=ground.get(b.kind);
        if(plain===undefined)ground.set(b.kind,plain=welded.test(b.kind));
        if(plain)weld(geo);
        if(!building){table=new Int32Array(0);renumber=new Uint32Array(0);}
      }
      const object=new T.Mesh(geo,material);
      object.name=name;
      object.castShadow=material.userData.cast!==false;
      object.receiveShadow=material.userData.receive!==false;
      // Compact mode draws the land late to avoid shading covered grass.
      object.renderOrder=material.defines?.TOWN_GRAVEL?(compact?90.5:.5):material.userData.order||0;
      if(b.signs)attachSignSpans(object,b.signs);
      if(b.kind==='clipped hedge'||b.kind==='orchard')object.userData.noCollision=true;
      if(b.softVegetation)object.userData.softVegetation=b.softVegetation;
      if(b.cushions)object.userData.cushions=b.cushions;
      this.scene.add(object);
      this.buckets.delete(name);
    }
    this.recent.clear();
  }
}

// Collision indexing has read these by the time batches are joined.
const indexedOnly=new Set(['noCollision','softVegetation','cushions']);
// Names that only told wheel contact how to treat a shared finish.
const sameFinish={roadPaint:'marking',steps:'solid','roadPaint worn':'marking','roadPaint courts':'marking',
  'grass works':'pavers works','asphalt verge':'grass verge',
  'roadPaint Dobrava sod':'grass','roadPaint Dobrava gravel':'asphalt','roadPaint turf':'grass','roadPaint grit':'asphalt',
  'pavers trail':'grass','roadPaint boards':'pavers'};
const identity=new T.Matrix4(),turned=new T.Matrix3();

// Bending signs and saplings, cloth and anything else that a module rewrites
// or finds again carries user data, a draw range or a dynamic buffer.
function joinable(mesh){
  if(!mesh.name||!mesh.visible||mesh.isInstancedMesh||mesh.isSkinnedMesh||Array.isArray(mesh.material)||
    mesh.children.length||signSpans(mesh).length||
    mesh.onBeforeRender!==T.Object3D.prototype.onBeforeRender||mesh.customDepthMaterial||
    Object.hasOwn(mesh,'intersectsFrustum'))return false;
  for(const key in mesh.userData)if(!indexedOnly.has(key))return false;
  const geometry=mesh.geometry;
  if(!geometry.attributes.position||geometry.userData.sharing||geometry.groups.length||geometry.drawRange.start||
    geometry.drawRange.count!==Infinity||Object.keys(geometry.morphAttributes).length)return false;
  for(const attribute of Object.values(geometry.attributes)){
    if(!(attribute.array instanceof Float32Array||attribute.normalized&&attribute.itemSize===3&&
      (attribute.array instanceof Int8Array||attribute.array instanceof Uint8Array)||
      typeof Float16Array!=='undefined'&&attribute.array instanceof Float16Array)||attribute.isInterleavedBufferAttribute||
      attribute.usage!==T.StaticDrawUsage||attribute.version)return false;
  }
  mesh.updateWorldMatrix(true,false);
  // A finish that draws a pattern in the model's own coordinates stays there.
  return mesh.matrixWorld.equals(identity)||mesh.matrixWorld.determinant()>0&&
    mesh.material.onBeforeCompile===T.Material.prototype.onBeforeCompile;
}

// Vector3's applyMatrix4() and applyNormalMatrix() over a run of numbers.
function place(array,from,to,e){
  for(let i=from;i<to;i+=3){
    const x=array[i],y=array[i+1],z=array[i+2],w=1/(e[3]*x+e[7]*y+e[11]*z+e[15]);
    array[i]=(e[0]*x+e[4]*y+e[8]*z+e[12])*w;
    array[i+1]=(e[1]*x+e[5]*y+e[9]*z+e[13])*w;
    array[i+2]=(e[2]*x+e[6]*y+e[10]*z+e[14])*w;
  }
}
function turn(array,from,to,e){
  for(let i=from;i<to;i+=3){
    const x=array[i],y=array[i+1],z=array[i+2];
    const u=e[0]*x+e[3]*y+e[6]*z,v=e[1]*x+e[4]*y+e[7]*z,w=e[2]*x+e[5]*y+e[8]*z;
    const scale=1/(Math.sqrt(u*u+v*v+w*w)||1);
    array[i]=u*scale;array[i+1]=v*scale;array[i+2]=w*scale;
  }
}

// The same turn for normals already packed into signed bytes.
function turnPacked(array,from,to,e){
  for(let i=from;i<to;i+=3){
    const x=array[i],y=array[i+1],z=array[i+2];
    const u=e[0]*x+e[3]*y+e[6]*z,v=e[1]*x+e[4]*y+e[7]*z,w=e[2]*x+e[5]*y+e[8]*z;
    const scale=127/(Math.sqrt(u*u+v*v+w*w)||1);
    array[i]=Math.floor(u*scale+.5);array[i+1]=Math.floor(v*scale+.5);array[i+2]=Math.floor(w*scale+.5);
  }
}

function joined(meshes){
  const geometry=new T.BufferGeometry();
  let vertices=0,indices=0;
  for(const {geometry:g} of meshes){
    vertices+=g.attributes.position.count;
    indices+=(g.index??g.attributes.position).count;
  }
  for(const [name,{itemSize,normalized,array:{constructor}}] of Object.entries(meshes[0].geometry.attributes)){
    // Batches of one finish join as they always have, whatever a phone packed
    // each into. Where they differ the joined stream holds floats again.
    const mixed=meshes.some(({geometry:g})=>g.attributes[name].array.constructor!==constructor);
    const Type=!mixed?constructor:name==='color'&&typeof Float16Array!=='undefined'?Float16Array:Float32Array;
    const array=new Type(vertices*itemSize);
    let at=0;
    for(const {geometry:g,matrixWorld} of meshes){
      const source=g.attributes[name].array;
      if(!mixed||!g.attributes[name].normalized)array.set(source,at);
      else if(source instanceof Int8Array)for(let i=0;i<source.length;i++)array[at+i]=Math.max(source[i]/127,-1);
      else for(let i=0;i<source.length;i++)array[at+i]=source[i]/255;
      // Two houses may share a geometry, so place the copy.
      if((name==='position'||name==='normal')&&!matrixWorld.equals(identity)){
        if(name==='position')place(array,at,at+source.length,matrixWorld.elements);
        else (array instanceof Int8Array?turnPacked:turn)(array,at,at+source.length,turned.getNormalMatrix(matrixWorld).elements);
      }
      at+=source.length;
    }
    geometry.setAttribute(name,new T.BufferAttribute(array,itemSize,normalized&&!mixed));
  }
  const index=new (vertices>65535?Uint32Array:Uint16Array)(indices);
  let at=0,first=0;
  for(const {geometry:g} of meshes){
    const source=g.index?.array,count=(g.index??g.attributes.position).count;
    if(!source)for(let i=0;i<count;i++)index[at+i]=first+i;
    else if(first)for(let i=0;i<count;i++)index[at+i]=first+source[i];
    else index.set(source,at);
    at+=count;
    first+=g.attributes.position.count;
  }
  geometry.setIndex(new T.BufferAttribute(index,1));
  if(regional()){
    weld(geometry);
    // Nothing else has seen these arrays. Once they are on the graphics card
    // lean.js hands them back at once instead of leaving them to be collected.
    geometry.index.sole=true;
    for(const attribute of Object.values(geometry.attributes))attribute.sole=true;
  }
  geometry.boundingBox=bound(geometry);
  geometry.userData.batch=true;
  return geometry;
}

// The worker receives only immutable attribute streams and transforms.
// The join and weld use the same arithmetic on either side of the boundary.
function meshStreams({geometry,matrixWorld}){
  const attributes={};
  for(const [name,{array,itemSize,normalized,count}] of Object.entries(geometry.attributes)){
    attributes[name]={array,itemSize,normalized,count};
  }
  const index=geometry.index&&{array:geometry.index.array,count:geometry.index.count,itemSize:1};
  return {geometry:{attributes,index},matrix:matrixWorld.elements};
}

export function mergeGeometry(groups,buffers){
  return groups.map(group=>{
    const mesh=joined(group.map(({geometry,matrix})=>({geometry,matrixWorld:new T.Matrix4().fromArray(matrix)})));
    const copy=meshStreams({geometry:mesh,matrixWorld:identity}).geometry;
    for(const a of Object.values(copy.attributes))buffers.push(a.array.buffer);
    buffers.push(copy.index.array.buffer);
    return {...copy,box:mesh.boundingBox,sphere:mesh.boundingSphere};
  });
}

function unpackGeometry({attributes,index,box,sphere}){
  const geometry=new T.BufferGeometry();
  function attribute({array,itemSize,normalized}){
    const stream=new T.BufferAttribute(array,itemSize,normalized);
    if(regional())stream.sole=true;
    return stream;
  }
  for(const [name,a] of Object.entries(attributes))geometry.setAttribute(name,attribute(a));
  geometry.setIndex(attribute(index));
  geometry.boundingBox=new T.Box3().copy(box);
  geometry.boundingSphere=new T.Sphere().copy(sphere);
  geometry.userData.batch=true;
  return geometry;
}

// A builder's group names and places its part of the town. Its batches can
// leave it unless the group moves or is switched as a whole.
function fixedGroup(group,root){
  for(let node=group;node!==root;node=node.parent){
    if(!node?.isGroup||!node.visible||node.userData.switched||node.userData.moves)return false;
  }
  return true;
}

// Hiding a group no longer hides batches that were joined out of it. Report
// the missing mark instead of leaving half a building on screen.
function guardVisibility(group){
  if(group.userData.joined)return;
  group.userData.joined=true;
  let shown=true;
  Object.defineProperty(group,'visible',{configurable:true,enumerable:true,get:()=>shown,set(value){
    if(!value&&shown)console.error('Set userData.switched on "'+group.name+'" before the town is joined');
    shown=value;
  }});
}

// What a batch costs over the whole town. A draw takes about as long as six
// thousand triangles, and a wider batch is in range and in view more often.
// The road, its gravel and its grass are seen together across a longer
// stretch than most scenery. Use their actual range when weighing a join.
// Iron covers and repairs disappear much closer to the camera.
const roadSurface=/^(?:carriageway|asphalt|pavers|square|stones|grass|marking|roadPaint)(?: |$)/;
export function roadRange(name){
  if(!roadSurface.test(name))return 0;
  return /^roadPaint (?:struka iron|repairs) /.test(name)?96:345;
}
const drawCost=6000,cell=112,widest=300;
const expense=(triangles,width,depth,reach)=>(drawCost+triangles)*(width+reach)*(depth+reach);
function saving(a,b,reach){
  if(a.vertices+b.vertices>65535)return 0;
  const width=(a.east>b.east?a.east:b.east)-(a.west<b.west?a.west:b.west);
  const depth=(a.south>b.south?a.south:b.south)-(a.north<b.north?a.north:b.north);
  if(width>widest||depth>widest)return 0;
  return a.cost+b.cost-expense(a.triangles+b.triangles,width,depth,reach);
}

// Start from the batches of one builder in one neighbourhood, whose place and
// height decide how far away they are drawn.
// Join the pair that saves the most until no pair saves anything. Each set
// keeps its best partner, and only those a join affects look again. The
// result stays within sixteen-bit indices.
function neighbourhoods(meshes){
  const reach=roadRange(meshes[0].name)||200;
  const cells=new Map();
  for(const mesh of meshes){
    const geometry=mesh.geometry;
    if(!geometry.boundingBox)geometry.computeBoundingBox();
    const part=geometry.boundingBox.clone().applyMatrix4(mesh.matrixWorld),{min,max}=part;
    const vertices=geometry.attributes.position.count,triangles=(geometry.index?.count??vertices)/3;
    // A strip already longer than a neighbourhood and a placed house start alone.
    const alone=Math.max(max.x-min.x,max.z-min.z)>cell*1.5||!mesh.matrixWorld.equals(identity);
    const key=alone?mesh.id:[mesh.parent.id,Math.round((min.x+max.x)/2/cell),Math.round((min.z+max.z)/2/cell)].join('|');
    const set=cells.get(key);
    if(set){
      set.meshes.push(mesh);set.parts[0].union(part);
      set.vertices+=vertices;set.triangles+=triangles;
    }else cells.set(key,{meshes:[mesh],parts:[part],vertices,triangles,best:null,gain:0});
  }
  const sets=[...cells.values()];
  for(const set of sets){
    const {min,max}=set.parts[0];
    set.west=min.x;set.north=min.z;set.east=max.x;set.south=max.z;
    set.cost=expense(set.triangles,max.x-min.x,max.z-min.z,reach);
  }
  // Each pair is kept once, by the earlier of the two.
  function partner(i){
    const set=sets[i];
    set.best=null;set.gain=0;
    for(let j=i+1;j<sets.length;j++){
      const gain=saving(set,sets[j],reach);
      if(gain>set.gain){set.gain=gain;set.best=sets[j];}
    }
  }
  for(let i=0;i<sets.length;i++)partner(i);
  for(;;){
    let a=null;
    for(const set of sets)if(set.best&&(!a||set.gain>a.gain))a=set;
    if(!a)return sets;
    const b=a.best;
    sets.splice(sets.indexOf(b),1);
    a.meshes.push(...b.meshes);a.parts.push(...b.parts);
    a.west=Math.min(a.west,b.west);a.north=Math.min(a.north,b.north);
    a.east=Math.max(a.east,b.east);a.south=Math.max(a.south,b.south);
    a.vertices+=b.vertices;a.triangles+=b.triangles;
    a.cost=expense(a.triangles,a.east-a.west,a.south-a.north,reach);
    const at=sets.indexOf(a);
    for(let i=0;i<sets.length;i++){
      const set=sets[i];
      if(set===a||set.best===a||set.best===b)partner(i);
      else if(i<at){
        const gain=saving(set,a,reach);
        if(gain>set.gain){set.gain=gain;set.best=a;}
      }
    }
  }
}

// Every street builder makes its own batches. Where streets meet, one finish
// then exists as a mesh per builder and each costs a draw. Once collision is
// indexed, join those of the same kind and material that lie close enough.
// The first mesh of a set carries the rest.
// A phone joins each part of the town as it is finished and hands it to the
// graphics card. What is already there has no arrays and is left as it is.
// Batches named in "held" are read again before the next part is done. A
// set of fewer corners than "few" joins it: such a set is cheap to keep and
// is the one most likely to find a neighbour in what is built next. It is
// joined as it is once one of its batches has waited "patience" times.
const waited=new WeakMap();
export function joinBatches(root,last=true,held,few=0,patience=Infinity,run){
  if(last){
    // The town is built. Later batches are few and small.
    building=false;
    spare.length=small.length=0;
    colorCache.clear();
  }
  const alike=new Map(),fixed=new Map([[root,true]]);
  root.traverse(mesh=>{
    if(!mesh.isMesh||held?.has(mesh)||!joinable(mesh))return;
    if(!fixed.has(mesh.parent))fixed.set(mesh.parent,fixedGroup(mesh.parent,root));
    if(!fixed.get(mesh.parent)&&!mesh.matrixWorld.equals(identity))return;
    const own=mesh.name.replace(/ -?\d+ -?\d+$/,''),kind=sameFinish[own]??own;
    // A wood is seen across the valley, where a wider batch would draw the
    // crowns on the next hill too soon.
    if(kind==='woods')return;
    const layout=Object.entries(mesh.geometry.attributes)
      .map(([name,a])=>name+a.itemSize).sort().join();
    const key=[fixed.get(mesh.parent)?root.id:mesh.parent.id,mesh.material.id,kind,mesh.renderOrder,
      mesh.castShadow,mesh.receiveShadow,mesh.frustumCulled,mesh.layers.mask,layout].join('|');
    const set=alike.get(key);
    if(set)set.push(mesh);
    else alike.set(key,[mesh]);
  });
  // How many meshes draw from each array, joinable or not.
  const users=new Map();
  const streams=geometry=>geometry.index?[...Object.values(geometry.attributes),geometry.index]:Object.values(geometry.attributes);
  root.traverse(mesh=>{
    if(mesh.geometry?.isBufferGeometry)for(const stream of streams(mesh.geometry))users.set(stream,(users.get(stream)??0)+1);
  });
  const gone=new Map();
  let removed=0;
  // A batch that stays alone is welded where it is, when its arrays are its own.
  const alone=mesh=>{
    const geometry=mesh.geometry;
    if(regional()&&flushed.has(geometry)&&streams(geometry).every(stream=>users.get(stream)===1))weld(geometry,false);
  };
  const corners=meshes=>meshes.reduce((sum,{geometry})=>sum+geometry.attributes.position.count,0);
  const wait=meshes=>{
    if(!few||corners(meshes)>=few||meshes.some(mesh=>waited.get(mesh)>=patience))return false;
    for(const mesh of meshes){
      held.add(mesh);
      waited.set(mesh,(waited.get(mesh)??0)+1);
    }
    return true;
  };
  const plan=[];
  for(const candidates of alike.values()){
    const groups=candidates.length<2?[{meshes:candidates}]:neighbourhoods(candidates);
    for(const group of groups)if(!wait(group.meshes))plan.push(group);
  }

  // Send a bounded subset from the tail. Earlier groups run here in
  // parallel and every host is installed in its original drawing order.
  const groups=[];
  let bytes=0,split=plan.length;
  if(run)for(let i=plan.length-1;i>=plan.length/3&&groups.length<32;i--){
    const group=plan[i],meshes=group.meshes;
    if(meshes.length<2||meshes.length>48||group.vertices<4096)continue;
    let size=0;
    for(const mesh of meshes)for(const {array} of streams(mesh.geometry))size+=array.buffer.byteLength;
    if(bytes+size>4e6)continue;
    group.job=groups.length;
    groups.push(meshes.map(meshStreams));
    split=i;
    bytes+=size;
  }
  function apply(from,to,prepared){
    for(let i=from;i<to;i++){
      const {meshes,parts,job}=plan[i];
      if(meshes.length<2){alone(meshes[0]);continue;}
      const [host,...rest]=meshes;
      const geometry=prepared?.[job]?unpackGeometry(prepared[job]):joined(meshes);
      // The joined copy doubles every stream until its sources are collected,
      // which a phone may not do before it runs out of memory. Hand back at
      // once the arrays that nothing else draws from.
      gone.clear();
      for(const mesh of meshes){
        mesh.geometry.dispose();
        if(flushed.has(mesh.geometry))for(const stream of streams(mesh.geometry))gone.set(stream,(gone.get(stream)??0)+1);
      }
      for(const [stream,count] of gone){
        if(users.get(stream)!==count||!stream.array.buffer.transfer)continue;
        stream.array.buffer.transfer(0);
        stream.array=new stream.array.constructor(0);
      }
      host.geometry=geometry;
      // The place and height of each part still decide how far away it is
      // drawn. The batch is drawn when any of its parts would have been.
      host.userData.parts=parts;
      if(fixed.get(host.parent)){
        for(const {parent} of meshes)if(parent!==root)guardVisibility(parent);
        root.add(host);
        host.position.set(0,0,0);host.quaternion.identity();host.scale.set(1,1,1);
        host.updateMatrixWorld(true);
      }
      for(const mesh of rest)mesh.removeFromParent();
      removed+=rest.length;
    }
  }
  const finish=prepared=>{
    apply(split,plan.length,prepared);
    table=new Int32Array(0);renumber=new Uint32Array(0);
    return removed;
  };
  const pending=groups.length&&run('merge',{groups});
  apply(0,split);
  return pending?pending.then(finish):finish();
}

// The town paints several hundred sheets before the first frame sends them to
// the graphics card. Chromium keeps a 2D canvas on the card unless asked not
// to, and empties the oldest ones once their total passes its budget: the leaf
// atlas and the gravel came out blank. Painted sheets therefore stay in memory.
// Allocate at the upload size even when an atlas is filled one tile at a
// time. Its artwork and UV coordinates still use the original dimensions.
export function paintAtlas(width,height,fallback,pixelScale=1,contextOptions={willReadFrequently:true}) {
  pixelScale=textureScale(width,height,pixelScale);
  const w=Math.max(1,Math.round(width*pixelScale)),h=Math.max(1,Math.round(height*pixelScale));
  const canvas=typeof document!=='undefined'?document.createElement('canvas'):
    typeof OffscreenCanvas!=='undefined'?new OffscreenCanvas(w,h):null;
  if(canvas){canvas.width=w;canvas.height=h;}
  const ctx=canvas?.getContext('2d',contextOptions);
  let map;
  if(ctx){
    if(pixelScale!==1)ctx.scale(w/width,h/height);
    map=new T.CanvasTexture(canvas);
  }else{
    map=new T.DataTexture(new Uint8Array([...(fallback??[255,255,255]),255]),1,1);
    map.needsUpdate=true;
  }
  map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=4;
  return {ctx,map};
}

export function paintSurface(width,height,draw,pixelScale=1,contextOptions) {
  const {ctx,map}=paintAtlas(width,height,null,pixelScale,contextOptions);
  if(ctx)draw(ctx,width,height);
  return map;
}

// A painter that reads its own pixels back has to wait until the graphics card
// is done with everything it was sent before. Such painters are named here, and
// world.js runs them before it sends the first shaders.
const readers=[];
export function paintedFirst(paint) {
  let made=null;
  readers.push(()=>{made=paint();});
  return ()=>{const picture=made??paint();made=null;return picture;};
}
export function paintFirst() {
  for(const paint of readers)paint();
}

// Draw a line with its capitals centred on y, for a font of the given size.
// Safari rounds font metrics to whole pixels, so textBaseline 'middle' lifts
// the text of a sign painted in unit coordinates.
export function fillCaps(ctx,label,x,y,size,maxWidth) {
  ctx.textBaseline='alphabetic';
  ctx.fillText(label,x,y+.347*size,maxWidth);
}

export function surface(map,options={},cast=true) {
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.82,side:T.DoubleSide,map,...options});
  // Panes, screens and decals are flat sheets that leave depth alone. Draw
  // both faces together instead of three's back-then-front pair, which
  // doubles the draw and looks the program up again for each half.
  if(mat.transparent&&!mat.depthWrite&&mat.side===T.DoubleSide)mat.forceSinglePass=true;
  mat.userData.cast=cast;
  // Town finishes weather in world space. Set patina to false to keep one clean.
  mat.userData.patina=true;
  return mat;
}

// Blend loose margins over the actual terrain. As on the summit, keep
// depth writes and leave the reflection channel of the target alone.
export function looseGravel(map,options){
  const mat=surface(map,{...options,blending:T.CustomBlending,
    blendSrc:T.SrcAlphaFactor,blendDst:T.OneMinusSrcAlphaFactor,
    blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor},false);
  mat.defines.TOWN_GRAVEL=1;
  mat.userData.ground=true;
  return mat;
}

// An existing opaque glass finish can also carry interior light after dusk.
export function roomGlazing(material) {
  material.userData.roomGlazing=true;
  return material;
}
