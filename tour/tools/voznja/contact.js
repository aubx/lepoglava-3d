import {unzlibSync} from 'three/addons/libs/fflate.module.js';
import {through} from './far.js';
import {churchDeck} from './vinagora-church-site.js';
import {BufferGeometry,Float32BufferAttribute} from 'three';
import {bankDistance,footbridge,lakeLevel} from './gorica-shore.js';
import {withinTerrainContact} from './terrain-contact.js';
import {clamp,elevation,site} from './site.js';
import {yieldingTree} from './saplings.js';
import {signContacts,signSpans} from './bendable-signs.js';
import {utilityFlatbed} from './utility-flatbed.js';
import {parkedMini} from './parked-mini.js';
import {squareStage,stageDeck} from './square-stage.js';

// Only solid objects occupy this sparse 10 cm grid. A vehicle is a rounded
// rectangle, so the corners of a wall or a thin pole can catch its bumpers.
// A four-metre tile is allocated only where a model crosses the car's height.
const step=10, tile=40;
const tileCells=tile*tile,tileWords=Math.ceil(tileCells/32);
const halfWidth=.459,halfLength=1.406,rounding=.277;
const key=(x,z)=>x+z*16384;
const {floor,ceil,max,min,abs,sin,cos}=Math;

const widths=[1.78,1.74,1.84,1.97,utilityFlatbed.width,parkedMini.width];
const lengths=[4.57,4.07,4.51,4.95,utilityFlatbed.length,parkedMini.length];

export function contactField(parked=[],blocks){
  // A caller-supplied map retains its original byte-per-cell representation.
  const tools={};
  const field=buildContactField(parked,blocks===undefined?new Map():blocks,blocks===undefined,tools);
  field.seal=tools.seal;
  if(blocks===undefined)field.addTiles=tools.addTiles;
  return field;
}

// A tile is five by five squares of eight by eight cells, and scenery
// crosses few of them. A sealed tile names its occupied squares in one word
// and gives two words for each.
const squares=tile/8,glances=32;
function buildContactField(parked,blocks,compact,tools){
  let occupant=1; // 1 is scenery, higher values identify parked placements.
  const isPacked=cells=>compact&&cells.length===tileWords;
  // Once the town stands, seal() moves the tiles of scenery into one list
  // and leaves each tile's place in it on the map. A query looks at a sealed
  // tile through a copy in the form it had, kept for the few tiles in use.
  // A tile that is written to again goes back on the map as it was.
  let sealed=new Uint32Array(1),glanced,glance;
  function unseal(at){
    const slot=Math.imul(at,0x9e3779b1)>>>27,cells=glance[slot];
    if(glanced[slot]===at)return cells;
    glanced[slot]=at;
    cells.fill(0);
    let next=at+1;
    for(let rest=sealed[at],square=0;rest;rest>>>=1,square++){
      if(!(rest&1))continue;
      const low=sealed[next],high=sealed[next+1],first=square%squares+(square-square%squares)*8;
      next+=2;
      // A row of a square is one byte of the tile's forty-bit row.
      for(let row=0;row<8;row++){
        const byte=(row<4?low>>>row*8:high>>>row*8-32)&255,place=first+row*squares;
        if(byte)cells[place>>>2]|=byte<<(place&3)*8;
      }
    }
    return cells;
  }
  const peek=id=>{
    const cells=blocks.get(id);
    return typeof cells==='number'?unseal(cells):cells;
  };
  // The tile itself, to write to.
  const own=id=>{
    let cells=blocks.get(id);
    if(typeof cells==='number'){
      cells=unseal(cells).slice();
      blocks.set(id,cells);
    }
    return cells;
  };
  function seal(){
    if(!compact)return;
    const byte=(cells,at)=>cells[at>>>2]>>>(at&3)*8&255;
    let end=sealed.length;
    for(const cells of blocks.values()){
      if(typeof cells==='number'||!isPacked(cells))continue;
      end++;
      for(let square=0;square<squares*squares;square++){
        const first=square%squares+(square-square%squares)*8;
        for(let row=0;row<8;row++)if(byte(cells,first+row*squares)){end+=2;break;}
      }
    }
    if(end===sealed.length)return;
    const next=new Uint32Array(end);
    next.set(sealed);
    end=sealed.length;
    for(const [id,cells] of blocks){
      if(typeof cells==='number'||!isPacked(cells))continue;
      const at=end++;
      for(let square=0;square<squares*squares;square++){
        const first=square%squares+(square-square%squares)*8;
        let low=0,high=0;
        for(let row=0;row<4;row++){
          low|=byte(cells,first+row*squares)<<row*8;
          high|=byte(cells,first+(row+4)*squares)<<row*8;
        }
        if(!low&&!high)continue;
        next[at]|=1<<square;
        next[end]=low;next[end+1]=high;
        end+=2;
      }
      blocks.set(id,at);
    }
    sealed=next;
    glanced??=new Int32Array(glances);
    glance??=Array.from({length:glances},()=>new Uint32Array(tileWords));
  }
  if(tools){
    tools.seal=seal;
    tools.addTiles=tiles=>{
      for(let at=0;at<tiles.length;){
        const id=tiles[at++],cells=own(id)||newTile(id);
        for(let i=0;i<tileWords;i++)cells[i]|=tiles[at++];
      }
    };
  }
  const read=(cells,offset,packed)=>packed?(cells[offset>>>5]>>>(offset&31))&1:cells[offset];
  const write=(cells,offset,packed)=>{
    if(packed)cells[offset>>>5]|=1<<(offset&31);
    else cells[offset]=1;
  };
  // A tile that names parked cars has a byte for each cell. It has two once
  // a car past the 254th stands on it, where a caller's own map has four.
  const named=()=>occupant<256?new Uint8Array(tileCells):
    compact&&occupant<65536?new Uint16Array(tileCells):new Uint32Array(tileCells);
  function newTile(id){
    const cells=compact&&occupant===1?new Uint32Array(tileWords):compact?named():new Uint8Array(tileCells);
    blocks.set(id,cells);
    return cells;
  }
  function mark(x,z){
    const u=floor(x*step),v=floor(z*step),i=floor(u/tile),j=floor(v/tile);
    const id=key(i,j);
    let b=own(id);
    if(!b)b=newTile(id);
    const offset=u-tile*i+(v-tile*j)*tile;
    const packed=isPacked(b);
    if(occupant===1){write(b,offset,packed);return;}
    if(packed){
      const expanded=named();
      for(let k=0;k<tileCells;k++)expanded[k]=read(b,k,true);
      b=expanded;blocks.set(id,b);
    }else if(occupant>255&&b instanceof Uint8Array||occupant>65535&&b instanceof Uint16Array){
      const wider=named();
      wider.set(b);
      b=wider;blocks.set(id,b);
    }
    // Keep an ambiguous cell solid without assigning the impact to either car.
    b[offset]=b[offset] && b[offset]!==occupant ? 1 : occupant;
  }
  function line(x,z,a,b){
    const dx=a-x,dz=b-z;
    if(compact&&occupant===1&&dx===0&&dz===0){mark(x,z);return;}
    const steps=max(1,ceil(max(abs(dx),abs(dz))*step*1.41));
    if(occupant!==1){
      for(let i=0;i<=steps;i++)mark(x+dx*i/steps,z+dz*i/steps);
      return;
    }
    // Scenery fills nearly every cell. Look its tile up once per crossing.
    let last=NaN,cells,packed;
    for(let i=0;i<=steps;i++){
      const u=floor((x+dx*i/steps)*step),v=floor((z+dz*i/steps)*step),p=floor(u/tile),q=floor(v/tile),id=key(p,q);
      if(id!==last){
        cells=own(id)||newTile(id);
        packed=isPacked(cells);
        last=id;
      }
      write(cells,u-tile*p+(v-tile*q)*tile,packed);
    }
  }
  function post(x,z,r){
    for(let i=0;i<=ceil(2*r*step);i++){
      const dz=min(i/step-r,r),dx=Math.sqrt(max(0,r*r-dz*dz));
      line(x-dx,z+dz,x+dx,z+dz);
    }
    mark(x,z);
  }
  // Clear a disc, for a low deck that is driven over instead of into.
  function open(x,z,r){
    for(let v=floor((z-r)*step);v<=ceil((z+r)*step);v++)for(let u=floor((x-r)*step);u<=ceil((x+r)*step);u++){
      if(((u+.5)/step-x)**2+((v+.5)/step-z)**2>r*r)continue;
      const i=floor(u/tile),j=floor(v/tile),cells=own(key(i,j));
      if(!cells)continue;
      const offset=u-tile*i+(v-tile*j)*tile;
      if(isPacked(cells))cells[offset>>>5]&=~(1<<(offset&31));
      else cells[offset]=0;
    }
  }
  function box(x,z,w,d,yaw=0,vehicleIndex=-1){
    occupant=vehicleIndex+2;
    const c=cos(yaw),s=sin(yaw);
    for(let i=0;i<=ceil(d*step);i++){
      const v=min(i/step-d*.5,d*.5),a=x+s*v,b=z+c*v;
      const half=w*.5-max(0,abs(v)-d*.5+.27)*.62;
      line(a-half*c,b+half*s,a+half*c,b-half*s);
    }
    occupant=1;
  }
  function hit(x,z,yaw,clearance=0) {
    const s=sin(yaw),c=cos(yaw),width=halfWidth-clearance;
    const left=floor((x-1.91)*step),right=ceil((x+1.91)*step);
    const top=floor((z-1.91)*step),bottom=ceil((z+1.91)*step);
    let dist2=rounding**2,dx=0,dz=0,localX=0,localZ=0,found=false,owner=1;
    let targetLateral=0,targetLengthwise=0;
    for(let j=floor(top/tile);j<=floor(bottom/tile);j++)
    for(let i=floor(left/tile);i<=floor(right/tile);i++){
      const cells=peek(key(i,j));
      if(!cells)continue;
      const packed=isPacked(cells);
      const x0=i*tile,z0=j*tile,from=max(left,x0),to=min(right,x0+tile);
      for(let v=max(top,z0);v<min(bottom,z0+tile);v++){
        for(let u=from;u<to;u++){
          const offset=u-x0+tile*(v-z0);
          let cell=1;
          if(packed){
            // Jump to the next set bit without changing the order of contacts.
            const word=cells[offset>>>5]>>>(offset&31);
            if(!word){u+=31-(offset&31);continue;}
            u+=31-Math.clz32(word&-word);
            if(u>=to)break;
          }else cell=cells[offset];
          if(!cell)continue;
          const a=(u+.5)/step-x,b=(v+.5)/step-z;
          const lateral=a*c-b*s,lengthwise=a*s+b*c;
          const h=clamp(lateral,-width,width)-lateral;
          const k=clamp(lengthwise,-halfLength,halfLength)-lengthwise;
          const d2=h*h+k*k;
          if(d2>=dist2){
            // A flat face may touch a full row at once. Centre the target dent
            // along that row while preserving the original Fićo contact.
            if(d2===dist2 && cell>1 && cell===owner &&
              abs(lateral)+abs(lengthwise)<abs(targetLateral)+abs(targetLengthwise)){
              targetLateral=lateral;targetLengthwise=lengthwise;
            }
            continue;
          }
          targetLateral=lateral;targetLengthwise=lengthwise;
          found=true;owner=cell;dist2=d2;localX=lateral;localZ=lengthwise;
          dx=c*h+s*k;dz=c*k-s*h;
        }
      }
    }
    if(!found)return null;
    const d=Math.sqrt(dist2)||1e-8;
    const result={nx:dx/d,nz:dz/d,depth:rounding-d,localX,localZ};
    if(owner>1){
      const vehicleIndex=owner-2,car=parked[vehicleIndex];
      const a=x-car.x+c*targetLateral+s*targetLengthwise,b=z-car.z-s*targetLateral+c*targetLengthwise;
      const cs=cos(car.yaw??0),sn=sin(car.yaw??0);
      const w=widths[car.model]*.5,l=lengths[car.model]*.5;
      let targetX=clamp(a*cs-b*sn,-w,w),targetZ=clamp(a*sn+b*cs,-l,l);
      if(w-abs(targetX)<l-abs(targetZ))targetX=targetX<0?-w:w;
      else targetZ=targetZ<0?-l:l;
      Object.assign(result,{vehicleIndex,targetX,targetZ});
    }
    return result;
  }
  // Pedestrians use the same occupied cells as the car with a much smaller
  // footprint. Never step through a garden fence to let the vehicle pass.
  function clear(x,z,radius=.27) {
    const minX=floor((x-radius)*step),maxX=floor((x+radius)*step);
    const minZ=floor((z-radius)*step),maxZ=floor((z+radius)*step);
    for(let v=minZ;v<=maxZ;v++)for(let u=minX;u<=maxX;u++){
      const i=floor(u/tile),j=floor(v/tile);
      const cells=peek(key(i,j));
      if(cells&&read(cells,u-tile*i+(v-tile*j)*tile,isPacked(cells)))return false;
    }
    return true;
  }
  // Parametric distance to the first rigid cell along (dx,dz), in units
  // of forward travel down the beam. Cross empty tiles in one step and
  // walk exact cell boundaries inside occupied ones so thin posts persist.
  function rayDistance(x,z,dx,dz,limit) {
    let u=floor(x*step),v=floor(z*step),distance=0;
    const sx=dx<0?-1:1,sz=dz<0?-1:1;
    const advanceX=dx===0?Infinity:Math.abs(1/(step*dx));
    const advanceZ=dz===0?Infinity:Math.abs(1/(step*dz));
    let nextX=dx===0?Infinity:(u+(sx>0?1:0)-x*step)/(step*dx);
    let nextZ=dz===0?Infinity:(v+(sz>0?1:0)-z*step)/(step*dz);
    let oldI=NaN,oldJ=NaN,occupied,packed;
    while(distance<limit) {
      const i=floor(u/tile),j=floor(v/tile);
      if(i!==oldI||j!==oldJ){
        occupied=peek(key(i,j));
        packed=occupied&&isPacked(occupied);
        oldI=i;oldJ=j;
      }
      if(!occupied) {
        const boundaryU=(i+(sx>0?1:0))*tile,boundaryV=(j+(sz>0?1:0))*tile;
        const tileX=dx===0?Infinity:(boundaryU-x*step)/(step*dx);
        const tileZ=dz===0?Infinity:(boundaryV-z*step)/(step*dz);
        distance=Math.min(tileX,tileZ);
        if(distance>=limit)break;
        u=Math.abs(tileX-distance)<1e-10?boundaryU+(sx<0?-1:0):floor((x+dx*distance)*step);
        v=Math.abs(tileZ-distance)<1e-10?boundaryV+(sz<0?-1:0):floor((z+dz*distance)*step);
        nextX=dx===0?Infinity:(u+(sx>0?1:0)-x*step)/(step*dx);
        nextZ=dz===0?Infinity:(v+(sz>0?1:0)-z*step)/(step*dz);
        continue;
      }
      if(read(occupied,u-tile*i+(v-tile*j)*tile,packed))return distance;
      const next=Math.min(nextX,nextZ);
      if(nextX===next){u+=sx;nextX+=advanceX;}
      if(nextZ===next){v+=sz;nextZ+=advanceZ;}
      distance=next;
    }
    return limit;
  }
  // Temporary scenery occupies only a handful of tiles. Swap those tiles
  // when the display changes so cars, walkers and headlights see the same
  // obstacles, without an extra grid lookup in any of the moving queries.
  function overlay(build){
    const tiles=new Map();
    build(buildContactField([],tiles,compact));
    const saved=new Map();
    for(const [id,extra] of tiles){
      // A sealed tile is kept by its place and combined as a copy.
      const base=blocks.get(id);
      saved.set(id,base);
      if(!base)continue;
      const combined=(typeof base==='number'?unseal(base):base).slice();
      const packed=isPacked(combined),extraPacked=isPacked(extra);
      if(packed&&extraPacked){
        for(let i=0;i<tileWords;i++)combined[i]|=extra[i];
      }else{
        const count=extraPacked?tileCells:extra.length;
        for(let i=0;i<count;i++)if(read(extra,i,extraPacked))write(combined,i,packed);
      }
      tiles.set(id,combined);
    }
    let active=false;
    return enabled=>{
      if(active===enabled)return;
      active=enabled;
      for(const [id,tile] of enabled?tiles:saved){
        if(tile)blocks.set(id,tile);
        else blocks.delete(id);
      }
    };
  }
  return {hit,box,line,post,open,clear,rayDistance,overlay};
}

// Retain drivable triangles from the actual mesh for independent wheel contact
// on asphalt, paving, the grass verge and the lowered kerbs of each driveway.
// Raised kerbs and speed cushions use marking material; roadPaint is an overlay.
const layer=/^(?:Kunagora|pavers |grass |square |stones |carriageway |asphalt |marking |steps )/;
const facePageShift=12,facesPerPage=1<<facePageShift;
const softFace=1,roadFace=2,stairFace=4,climbableFace=8,pavingFace=16,heldFace=32;
// Room for the corners of one page of faces, and a table twice that to find
// a corner that the page already holds.
const pageCorners=facesPerPage*3,cornerSlots=1<<15;
export function groundIndex(scene,terrain) {
  // A batch holds its corners as single-precision numbers, and the faces of
  // a road share most of them. A page of faces keeps each of its corners
  // once, bit for bit, and a face names its three. The plane is worked out
  // again from them for each query, in the same steps and with the same
  // result as a plane in doubles. Tiny height changes can change which face
  // wins. Faces are numbered in the order they arrive.
  const corners=[],points=[],flags=[],held=new Map();
  let faceCount=0;
  // The page being filled, with room for every corner it could need. A full
  // page takes a copy of what it used.
  const room=new Float32Array(pageCorners*3),roomBits=new Int32Array(room.buffer);
  const known=new Int16Array(cornerSlots);
  let used=0;
  function nextFace(){
    const faceId=faceCount++,slot=faceId&(facesPerPage-1);
    if(slot===0){
      const page=faceId>>>facePageShift;
      if(page)points[page-1]=room.slice(0,used*3);
      used=0;
      known.fill(0);
      corners.push(new Uint16Array(pageCorners));
      points.push(room);
      flags.push(new Uint8Array(facesPerPage));
    }
    return faceId;
  }
  function corner(bits,i){
    const x=bits[i],y=bits[i+1],z=bits[i+2];
    let at=(Math.imul(x,0x9e3779b1)^Math.imul(y,0x85ebca6b)^Math.imul(z,0xc2b2ae35))>>>17;
    for(let found;(found=known[at]);at=at+1&(cornerSlots-1)){
      const k=found*3-3;
      if(roomBits[k]===x&&roomBits[k+1]===y&&roomBits[k+2]===z)return found-1;
    }
    const k=used*3;
    roomBits[k]=x;roomBits[k+1]=y;roomBits[k+2]=z;
    known[at]=++used;
    return used-1;
  }
  // The faces over each four-metre tile, in the order they arrived: a table
  // of tile keys with open addressing, and for each slot where its run of
  // faces starts. A run gives each face by its step from the one before, in
  // seven bits to a byte with the eighth set while more follow, and ends in
  // a zero.
  let slots=new Int32Array(2),firsts=new Uint32Array(2),runs=new Uint8Array(1),mask=1,tileCount=0;
  const empty=-0x80000000;
  slots.fill(empty);
  function find(id){
    let at=Math.imul(id,0x9e3779b1)>>>0&mask;
    for(;;){
      const held=slots[at];
      if(held===id)return at;
      if(held===empty)return -1;
      at=at+1&mask;
    }
  }
  // The pending faces already have their exact float corners. Walk those
  // again instead of keeping a second list of millions of tile/face pairs.
  // Exceptional faces keep a plane, so remember just their original bounds.
  let settled=0;
  const bounds=[];
  function eachPair(visit){
    let next=0;
    for(let id=settled;id<faceCount;id++){
      const page=id>>>facePageShift,slot=id&(facesPerPage-1);
      let l,r,t,u;
      if(flags[page][slot]&heldFace){
        l=bounds[next++];r=bounds[next++];t=bounds[next++];u=bounds[next++];
      }else{
        const list=corners[page],data=points[page],i=slot*3;
        const a=list[i]*3,b=list[i+1]*3,c=list[i+2]*3,x=data[a],z=data[a+2];
        const bx=data[b]-x,bz=data[b+2]-z,cx=data[c]-x,cz=data[c+2]-z;
        l=floor((x+min(0,bx,cx))/4);r=floor((x+max(0,bx,cx))/4);
        t=floor((z+min(0,bz,cz))/4);u=floor((z+max(0,bz,cz))/4);
      }
      for(let v=t;v<=u;v++)for(let j=l;j<=r;j++)visit(key(j,v),id);
    }
  }
  // Each tile keeps its earlier faces first, then the new ones in order.
  function settle(){
    if(settled===faceCount)return;
    const added=new Set();
    eachPair(id=>added.add(id));
    let fresh=0;
    for(const id of added)if(find(id)<0)fresh++;
    const total=tileCount+fresh;
    let room=2;
    while(room<total*2)room*=2;
    const nextSlots=new Int32Array(room).fill(empty),nextFirsts=new Uint32Array(room),nextMask=room-1;
    // The slot of a tile, which it takes if it has none.
    const place=id=>{
      let at=Math.imul(id,0x9e3779b1)>>>0&nextMask;
      for(let held;(held=nextSlots[at])!==id;at=at+1&nextMask)if(held===empty){
        nextSlots[at]=id;
        break;
      }
      return at;
    };
    // For each tile the bytes of its run and its last face, as they are now
    // and as they will be.
    const size=new Uint32Array(room),last=new Int32Array(room).fill(-1);
    for(let at=0;at<slots.length;at++){
      const id=slots[at];
      if(id===empty)continue;
      const to=place(id),from=firsts[at];
      let end=from,face=-1;
      for(let byte;(byte=runs[end++]);){
        let step=byte&127;
        for(let shift=7;byte&128;shift+=7){byte=runs[end++];step|=(byte&127)<<shift;}
        face+=step;
      }
      // Where the run lies until it is copied.
      nextFirsts[to]=from;
      size[to]=end-1-from;
      last[to]=face;
    }
    const cursor=size.slice(),earlier=last.slice();
    eachPair((id,face)=>{
      const to=place(id),step=face-last[to];
      size[to]+=step<128?1:step<16384?2:step<2097152?3:4;
      last[to]=face;
    });
    let end=0;
    for(let to=0;to<room;to++)if(nextSlots[to]!==empty)end+=size[to]+1;
    // A tile's run is found through its slot, so the runs may lie in any order.
    const nextRuns=new Uint8Array(end);
    end=0;
    for(let to=0;to<room;to++){
      if(nextSlots[to]===empty)continue;
      const from=nextFirsts[to],length=cursor[to];
      if(length)nextRuns.set(runs.subarray(from,from+length),end);
      nextFirsts[to]=end;
      cursor[to]=end+length;
      end+=size[to]+1;
    }
    eachPair((id,face)=>{
      const to=place(id);
      let step=face-earlier[to],write=cursor[to];
      earlier[to]=face;
      for(;step>127;step>>>=7)nextRuns[write++]=step&127|128;
      nextRuns[write++]=step;
      cursor[to]=write;
    });
    runs.buffer.transfer?.(0);
    slots=nextSlots;firsts=nextFirsts;runs=nextRuns;mask=nextMask;tileCount=total;
    bounds.length=0;
    settled=faceCount;
  }
  // A phone reads each portion of a part while its corners are still in
  // script memory and passes "later". Those faces join the index with the
  // rest of the part, so nothing built meanwhile stands on them early.
  function addMeshes(meshes,later=false){
    for(const mesh of meshes) {
      if(!mesh.isMesh||!layer.test(mesh.name))continue;
      const {index,attributes:{position}}=mesh.geometry;
      const ground=mesh.name==='Kunagora';
      if(ground&&terrain)continue;
      const soft=ground||mesh.name.startsWith('grass ');
      const stair=mesh.name.startsWith('steps ');
      const road=/^(?:asphalt|carriageway) /.test(mesh.name);
      const paving=/^(?:square|pavers) /.test(mesh.name);
      if(!index)continue;
      const order=index.array,at=position.array;
      // Corners in any other precision keep their plane as it is.
      const single=at instanceof Float32Array;
      const bits=single?new Int32Array(at.buffer,at.byteOffset,at.length):null;
      const climbable=mesh.userData.climbable;
      const kind=(soft?softFace:0)|(road?roadFace:0)|(stair?stairFace:0)|(climbable?climbableFace:0)|(paving?pavingFace:0);
      for(let i=0;i<index.count;i+=3){
        const a=order[i],b=order[i+1],c=order[i+2];
        const x=at[a*3],z=at[a*3+2];
        const bx=at[b*3]-x,bz=at[b*3+2]-z;
        const cx=at[c*3]-x,cz=at[c*3+2]-z;
        const det=bx*cz-bz*cx;
        if(abs(det)<.00001)continue;
        if(ground&&!withinTerrainContact(x,z))continue;
        const cushion=mesh.userData.cushions?.get(a);
        const faceId=nextFace(),page=faceId>>>facePageShift,slot=faceId&(facesPerPage-1);
        if(cushion||!single){
          // Keep the shape of these and any cushion metadata as an object
          // alongside the packed ordinary faces.
          const y=at[a*3+1],dy=at[b*3+1]-y,ey=at[c*3+1]-y;
          const ax=cz/det,az=-cx/det,bu=-bz/det,bv=bx/det;
          const face={x,y,z,ax,az,bx:bu,bz:bv,dy,ey,soft,road};
          if(stair)face.stair=true;
          if(paving)face.paving=true;
          if(climbable)face.climbable=true;
          if(cushion)face.cushion=cushion;
          held.set(faceId,face);
          flags[page][slot]=kind|heldFace;
          bounds.push(floor((x+min(0,bx,cx))/4),floor((x+max(0,bx,cx))/4),
            floor((z+min(0,bz,cz))/4),floor((z+max(0,bz,cz))/4));
        }else{
          const list=corners[page],i=slot*3;
          list[i]=corner(bits,a*3);list[i+1]=corner(bits,b*3);list[i+2]=corner(bits,c*3);
          flags[page][slot]=kind;
        }
      }
    }
    if(!later)settle();
  }
  // Construction reads every face, the drive only those near the wheels.
  // Archive complete pages of points and corner numbers as differences
  // and keep a small ring of recently decoded pages. The last page
  // remains writable, as do the flags and any exposed paving faces.
  const stored=[],recent=[];
  let hand=0;
  async function archive(){
    if(typeof CompressionStream==='undefined')return;
    const end=Math.min(corners.length-1,settled>>>facePageShift);
    // A page is fully compressed before the next one starts. Reuse a
    // single staging buffer while the first view is being prepared.
    const staging=new Uint8Array(pageCorners*14);
    for(let page=0;page<end;page++){
      if(stored[page])continue;
      const list=corners[page],bits=new Uint32Array(points[page].buffer),n=bits.length;
      const raw=staging.subarray(0,list.byteLength+bits.byteLength);
      const steps=new Uint16Array(raw.buffer,0,pageCorners);
      steps.set(list);
      for(let i=steps.length-1;i>0;i--)steps[i]-=steps[i-1];
      // Subtract the previous vertex by coordinate as integer bits,
      // then group equal byte positions. No arithmetic on the floats.
      for(let i=0;i<n;i++){
        const step=i<3?bits[i]:bits[i]-bits[i-3];
        for(let j=0;j<4;j++)raw[list.byteLength+i+j*n]=step>>>(j*8);
      }
      try{
        const bytes=await through(raw,new CompressionStream('deflate'));
        if(bytes.length>=raw.length)continue;
        stored[page]={bytes,n};
        list.buffer.transfer?.(0);
        bits.buffer.transfer?.(0);
        points[page]=corners[page]=null;
      }catch{
        // Compression is optional. This and later pages stay in place.
        return;
      }
    }
  }
  let scratch;
  function unpack(page){
    const old=recent[hand],{bytes,n}=stored[page];
    const list=old===undefined?new Uint16Array(pageCorners):corners[old];
    const buffer=points[old]?.buffer;
    const bits=buffer?.byteLength>=n*4?new Uint32Array(buffer,0,n):new Uint32Array(n);
    if(old!==undefined)points[old]=corners[old]=null;
    recent[hand]=page;
    hand=(hand+1)%24;
    // At most one Uint16 reference and three Float32 coordinates per corner.
    scratch??=new Uint8Array(pageCorners*14);
    unzlibSync(bytes,{out:scratch.subarray(0,list.byteLength+bits.byteLength)});
    list.set(new Uint16Array(scratch.buffer,0,pageCorners));
    for(let i=1;i<list.length;i++)list[i]+=list[i-1];
    for(let i=0;i<n;i++){
      let step=0;
      for(let j=0;j<4;j++)step|=scratch[list.byteLength+i+j*n]<<(j*8);
      bits[i]=i<3?step:bits[i-3]+step;
    }
    points[page]=new Float32Array(bits.buffer,0,n);
    return corners[page]=list;
  }
  // Paving queries expose a face as an object, by identity. From then on
  // that object is the face.
  function expose(id){
    let face=held.get(id);
    if(face)return face;
    const page=id>>>facePageShift,slot=id&(facesPerPage-1),kind=flags[page][slot];
    const list=corners[page]??unpack(page),data=points[page],i=slot*3,p=list[i]*3,q=list[i+1]*3,r=list[i+2]*3;
    const x=data[p],y=data[p+1],z=data[p+2];
    const bx=data[q]-x,bz=data[q+2]-z,cx=data[r]-x,cz=data[r+2]-z,det=bx*cz-bz*cx;
    face={x,y,z,ax:cz/det,az:-cx/det,bx:-bz/det,bz:bx/det,dy:data[q+1]-y,ey:data[r+1]-y,
      soft:Boolean(kind&softFace),road:Boolean(kind&roadFace)};
    if(kind&stairFace)face.stair=true;
    if(kind&pavingFace)face.paving=true;
    if(kind&climbableFace)face.climbable=true;
    held.set(id,face);
    flags[page][slot]=kind|heldFace;
    return face;
  }
  function sample(x,z,planting=false,paving=false) {
    const tile=find(key(floor(x/4),floor(z/4)));
    let height=terrain?.(x,z)??-Infinity,top,topFlags=softFace;
    if(tile>=0)for(let at=firsts[tile],id=-1,byte;(byte=runs[at++]);) {
      let step=byte&127;
      for(let shift=7;byte&128;shift+=7){byte=runs[at++];step|=(byte&127)<<shift;}
      id+=step;
      const page=id>>>facePageShift,slot=id&(facesPerPage-1),kind=flags[page][slot];
      let face,value;
      if(kind&heldFace){
        face=held.get(id);
        const dx=x-face.x,dz=z-face.z;
        const a=dx*face.ax+dz*face.az;
        if(a<-.00001||a>1.00001)continue;
        const b=dx*face.bx+dz*face.bz;
        if(b<-.00001||a+b>1.00001)continue;
        value=face.y+a*face.dy+b*face.ey;
        if(planting&&!face.road&&!face.soft)continue;
      }else{
        if(planting&&!(kind&(roadFace|softFace)))continue;
        const list=corners[page]??unpack(page),data=points[page],i=slot*3,p=list[i]*3,q=list[i+1]*3,r=list[i+2]*3;
        const ox=data[p],oz=data[p+2];
        const bx=data[q]-ox,bz=data[q+2]-oz,cx=data[r]-ox,cz=data[r+2]-oz;
        const det=bx*cz-bz*cx;
        const dx=x-ox,dz=z-oz;
        const a=dx*(cz/det)+dz*(-cx/det);
        if(a<-.00001||a>1.00001)continue;
        const b=dx*(-bz/det)+dz*(bx/det);
        if(b<-.00001||a+b>1.00001)continue;
        const oy=data[p+1];
        value=oy+a*(data[q+1]-oy)+b*(data[r+1]-oy);
      }
      if(value>height){height=value;top=face;topFlags=kind;}
    }
    if(planting)return top?(top.road??false):Boolean(topFlags&roadFace);
    if(paving)return (top?top.paving:topFlags&pavingFace)?height:null;
    if(!Number.isFinite(height))height=elevation(x,z)-.15;
    if(sample.ice&&height<lakeLevel&&bankDistance(x,z)<0)return {height:lakeLevel,soft:false};
    const patch={height,soft:top?(top.soft??true):Boolean(topFlags&softFace)};
    if(top?.stair||(topFlags&stairFace))patch.stair=true;
    if(top?.climbable||(topFlags&climbableFace))patch.climbable=true;
    if(top?.cushion)patch.cushion=top.cushion;
    return patch;
  }
  addMeshes(scene.children);
  sample.addMeshes=addMeshes;
  sample.archive=archive;
  sample.roadAt=(x,z)=>sample(x,z,true);
  sample.pavingAt=(x,z)=>sample(x,z,false,true);
  sample.pavingFaces=(minX,minZ,maxX,maxZ)=>{
    const faces=new Set();
    for(let v=floor(minZ/4);v<=floor(maxZ/4);v++){
      for(let u=floor(minX/4);u<=floor(maxX/4);u++){
        const tile=find(key(u,v));
        if(tile<0)continue;
        for(let at=firsts[tile],id=-1,byte;(byte=runs[at++]);){
          let step=byte&127;
          for(let shift=7;byte&128;shift+=7){byte=runs[at++];step|=(byte&127)<<shift;}
          id+=step;
          const kind=flags[id>>>facePageShift][id&(facesPerPage-1)];
          if(kind&heldFace?held.get(id).paving:kind&pavingFace)faces.add(expose(id));
        }
      }
    }
    return faces;
  };
  return sample;
}

function projector(field){
  // Keep the elevation memo and transformed vertices local to this pass.
  const relief=new Map();
  // The corners of a face mostly share one half-metre cell.
  let lastU=NaN,lastV=NaN,level;
  function base(x,z) {
    const u=Math.round(x*2),v=Math.round(z*2);
    if(u===lastU&&v===lastV)return level;
    const id=key(u,v);
    level=relief.get(id);
    if(level===undefined){level=churchDeck(u*.5,v*.5)??elevation(u*.5,v*.5);
      relief.set(id,level);}
    lastU=u;lastV=v;
    return level;
  }
  let pos=new Float32Array(3*65536);
  function edge(x,z,h,a,b,k){
    if(h>1.35&&k>1.35||h<.302&&k<.302)return;
    const t=k===h?0:clamp((.302-h)/(k-h));
    const s=k===h?1:clamp((1.35-h)/(k-h));
    field.line(x+(a-x)*t,z+(b-z)*t,x+(a-x)*s,z+(b-z)*s);
  }
  return (p,index,e,vegetation=[],spans=[])=>{
    const yielding=spans.length||vegetation.length?new Uint8Array(p.count):null;
    for(const [first,end] of vegetation)yielding.fill(1,first,end);
    for(const {first,end} of spans)yielding.fill(1,first,end);
    if(pos.length<p.count*3)pos=new Float32Array(p.count*3);
    // Batches hold plain numbers. Loaded models may be packed or interleaved.
    const plain=p.array instanceof Float32Array&&!p.isInterleavedBufferAttribute&&!p.normalized&&p.itemSize===3?p.array:null;
    for(let i=0;i<p.count;i++){
      if(yielding?.[i])continue;
      const u=plain?plain[i*3]:p.getX(i),v=plain?plain[i*3+1]:p.getY(i),w=plain?plain[i*3+2]:p.getZ(i);
      const x=e[0]*u+e[4]*v+e[8]*w+e[12],z=e[2]*u+e[6]*v+e[10]*w+e[14];
      pos[i*3]=x;
      pos[i*3+1]=e[1]*u+e[5]*v+e[9]*w+e[13]-base(x,z);
      pos[i*3+2]=z;
    }
    const count=index?.count??p.count,order=index?.array;
    for(let i=0;i<count;i+=3) {
      const a=(order?order[i]:i)*3,b=(order?order[i+1]:i+1)*3,c=(order?order[i+2]:i+2)*3;
      if(yielding?.[a/3])continue; // A yielding span contains whole faces.
      const h=pos[a+1],k=pos[b+1],l=pos[c+1];
      if(min(h,k,l)>1.35||max(h,k,l)<.302)continue;
      edge(pos[a],pos[a+2],h,pos[b],pos[b+2],k);
      edge(pos[b],pos[b+2],k,pos[c],pos[c+2],l);
      edge(pos[c],pos[c+2],l,pos[a],pos[a+2],h);
    }
  };
}

// A tile contains 50 words of ten-centimetre occupancy bits. Merge only
// static scenery, before parked vehicles add their individual identities.
export function projectTiles(meshes){
  const blocks=new Map(),project=projector(buildContactField([],blocks,true));
  for(const {positions,indices,matrix} of meshes){
    project({array:positions,count:positions.length/3,itemSize:3},
      indices&&{array:indices,count:indices.length},matrix);
  }
  const tiles=new Int32Array(blocks.size*(tileWords+1));
  let at=0;
  for(const [id,cells] of blocks){
    tiles[at++]=id;
    tiles.set(cells,at);
    at+=tileWords;
  }
  return tiles;
}

// Project the parts of walls, posts, fences and furniture at wheel to roof
// height. The car can go under an awning, past a tree's crown and through an
// open gate. Height is measured locally even for a long wall on a hill.
// A phone projects each part of the town while its corners are still in
// script memory, so a mesh seen by an earlier pass is not read again.
function projectScenery(scene,field,signs=new Set(),seen=null,run){
  const project=projector(field);
  const remote=[];
  let size=0,pending;
  scene.updateMatrixWorld(true);
  scene.traverseVisible(mesh=>{
    if(seen){
      if(seen.has(mesh))return;
      seen.add(mesh);
    }
    if(mesh.userData.plotBases){
      for(const {x,z,width,length,yaw} of mesh.userData.plotBases)field.box(x,z,width+.12,length+.09,yaw);
      return;
    }
    if(!mesh.isMesh||mesh.isInstancedMesh||mesh.userData.noCollision||mesh.name.startsWith('roadPaint ')||layer.test(mesh.name))return;
    const spans=signSpans(mesh);
    for(const {sign} of spans)signs.add(sign);
    if(mesh.material?.transparent||mesh.material?.alphaTest>.02||mesh.material?.isShaderMaterial)return;
    const {index,attributes:{position:p}}=mesh.geometry;
    const extent=mesh.geometry.boundingSphere;
    if(extent&&extent.radius<.005)return;
    const vegetation=mesh.userData.softVegetation??[];
    // Clone only plain complete streams. Small pieces, bending signs,
    // vegetation masks and packed models stay in the local pass.
    if(run&&!pending&&!spans.length&&!vegetation?.length&&p.count>=512&&
      p.array instanceof Float32Array&&!p.isInterleavedBufferAttribute&&!p.normalized&&p.itemSize===3&&
      p.array.byteLength===p.array.buffer.byteLength&&(!index||index.array.byteLength===index.array.buffer.byteLength)){
      const bytes=p.array.byteLength+(index?.array.byteLength??0);
      if(size+bytes<=3e6){
        remote.push({positions:p.array,indices:index?.array,matrix:mesh.matrixWorld.elements});
        size+=bytes;
        if(size>=1.5e6||remote.length>=64)pending=run('contact',{meshes:remote});
        return;
      }
    }
    project(p,index,mesh.matrixWorld.elements,vegetation,spans);
  });
  const finish=tiles=>{
    if(tiles)field.addTiles(tiles);
    else for(const {positions,indices,matrix} of remote){
      project({array:positions,count:positions.length/3,itemSize:3},
        indices&&{array:indices,count:indices.length},matrix);
    }
    return signs;
  };
  return pending?pending.then(finish):finish();
}

// The fixed obstacles of the town, before its trees and parked cars. The
// list of parked cars is read by index at a collision and may still grow.
export function beginContact(parked,ground){
  const field=contactField(parked),signs=new Set(),seen=new WeakSet();
  field.ground=ground;
  // A car may take to the lake, but it does not fit under the footbridge.
  // People stay on the bank.
  const {from:[x,z],to:[a,c],half}=footbridge,{clear}=field;
  field.box((x+a)/2,(z+c)/2,2*half+.2,Math.hypot(a-x,c-z),Math.atan2(a-x,c-z));
  field.clear=(x,z,radius=.27)=>bankDistance(x,z)>radius&&clear(x,z,radius);
  return {field,signs,project:(scene,run)=>projectScenery(scene,field,signs,seen,run)};
}

export function makeContact(scene,trees,parked,terrain,ground=groundIndex(scene,terrain),begun=beginContact(parked,ground)) {
  begun.project(scene);
  return finishContact(scene,trees,parked,ground,begun);
}

export function finishContact(scene,trees,parked,ground,{field,signs}) {
  if(scene.userData.stage){
    const {x,z,radius}=squareStage,{position,index}=stageDeck(),geometry=new BufferGeometry();
    geometry.setAttribute('position',new Float32BufferAttribute(position,3)).setIndex(index);
    ground.addMeshes([{isMesh:true,name:'pavers stage',geometry,userData:{climbable:true}}]);
    field.open(x,z,radius+.12);
  }
  // Mature trunks occupy the rigid grid. Saplings flex on first contact,
  // then remain bowed until the entire car clears them, including at a stop.
  const saplings=[];
  for(const [index,entry] of trees.entries()){
    const [u,v,h]=entry,[x,z]=site(u,v),radius=clamp(h*.015,.07,.29);
    if(yieldingTree(entry))saplings.push({index,x,z,reach:(rounding+radius)**2,held:false});
    else field.post(x,z,radius);
  }
  field.brush=(p,x,z,yaw)=>{
    if(!field.bend)return false;
    const c=cos(yaw),s=sin(yaw);
    let impact=false;
    for(const tree of saplings){
      const a=tree.x-x,b=tree.z-z;
      if(abs(a)>2.1||abs(b)>2.1){tree.held=false;continue;}
      const u=a*c-b*s,v=a*s+b*c;
      if(max(0,abs(u)-halfWidth)**2+max(0,abs(v)-halfLength)**2>=tree.reach){
        tree.held=false;
        continue;
      }
      if(!tree.held){
        const direction=p.speed<0?1:-1;
        tree.dx=direction*s;tree.dz=direction*c;
        tree.velocity=max(.15,abs(p.speed));tree.held=true;
        impact=true;
        field.damage?.(u,v,tree.velocity*.23);
      }
      field.bend(tree.index,tree.dx,tree.dz,tree.velocity);
    }
    return impact;
  };
  for(const [index,{x,z,model,yaw}] of parked.entries())field.box(x,z,widths[model],lengths[model],yaw,index);
  field.signs=signContacts(signs,field.ground,halfWidth,halfLength,rounding);
  return field;
}
