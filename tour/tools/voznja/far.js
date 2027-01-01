import {streamBends,restoreBend} from './bend-streams.js';
import {unzlibSync} from 'three/addons/libs/fflate.module.js';

// A row of batches outside the opening views waits in a single, lossless
// copy. The index mainly steps forward one corner at a time, so store its
// differences. The arrays WebGL sees are exactly the ones the builder made.
export async function through(bytes,stream){
  const body=new Response(bytes).body.pipeThrough(stream);
  return new Uint8Array(await new Response(body).arrayBuffer());
}

function save(geometry,kept){
  const parts=[],staged=kept&&streamBends(geometry);
  let size=0;
  for(const [name,attribute] of [...Object.entries(geometry.attributes),['index',geometry.index]]){
    const bend=kept?.has(name);
    if(!attribute||bend&&!staged)continue;
    const stream=attribute.isInterleavedBufferAttribute?attribute.data:attribute;
    const {array}=stream;
    parts.push({stream,Type:array.constructor,length:array.length,offset:size,index:name==='index',bend});
    size=(size+array.byteLength+3)&~3;
  }
  const bytes=new Uint8Array(size);
  for(const {stream,offset,index,bend} of parts){
    const {array}=stream;
    if(index)for(let i=array.length-1;i>0;i--)array[i]-=array[i-1];
    bytes.set(new Uint8Array(array.buffer,array.byteOffset,array.byteLength),offset);
    array.buffer.transfer?.(0);
    stream.array=null;
    // The streams will be views into one buffer. It is returned only after
    // all of them have been uploaded, never by the first onUpload.
    if(!bend)stream.onUpload(clear);
  }
  return {parts,size,bytes,compressed:false,live:false,waiting:null,ready:null,members:[]};
}
function clear(){this.array=null;}

function restore(row,send){
  const bytes=row.ready??(row.compressed?unzlibSync(row.bytes,{out:new Uint8Array(row.size)}):row.bytes.slice());
  row.ready=null;
  const geometry=row.members[0].geometry;
  for(const {stream,Type,offset,length,index,bend} of row.parts){
    const array=new Type(bytes.buffer,bytes.byteOffset+offset,length);
    stream.array=bend?restoreBend(geometry,stream,array):array;
    if(index)for(let i=1;i<length;i++)array[i]+=array[i-1];
  }
  send(geometry);
  bytes.buffer.transfer?.(0);
  row.live=true;
}

const distance=({min,max},x,z)=>Math.sqrt(Math.max(0,min.x-x,x-max.x)**2+Math.max(0,min.z-z,z-max.z)**2);

export function distantRows(home,send,remove,worker){
  const rows=[],places=new WeakMap(),shared=new WeakMap();
  let resume;
  let pending=0,blobs=typeof Blob!=='undefined'&&typeof Blob.prototype.arrayBuffer==='function';
  function place(mesh){
    const {geometry}=mesh;
    if(!mesh.visible||mesh.isInstancedMesh||mesh.userData.landform||mesh.material.isShaderMaterial||
        Array.isArray(mesh.material)||geometry.isInstancedBufferGeometry)return;
    mesh.updateWorldMatrix(true,false);
    const box=geometry.boundingBox.clone().applyMatrix4(mesh.matrixWorld);
    // Keep only the streets at the start pinned. Beyond them townDetail
    // knows which surfaces have a much shorter reach than the skyline.
    if(box.isEmpty()||distance(box,home.x,home.z)<160)return;
    const {min,max}=box;
    const key=' away '+Math.floor((min.x+max.x)/1600)+' '+Math.floor((min.z+max.z)/1600);
    places.set(geometry,{mesh,key});
  }
  async function compress(row){
    pending+=row.size;
    try{
      // The input stays available until the worker replies, just as when
      // Response copies it on this thread. A failed worker loses no row.
      const packed=await worker?.run({bytes:row.bytes});
      const data=packed??await through(row.bytes,new CompressionStream('deflate'));
      row.bytes.buffer.transfer?.(0);
      row.bytes=data;
      row.compressed=true;
      // The immutable Blob outlives each upload without keeping its bytes
      // in an ArrayBuffer on the page. It needs no persistent storage grant.
      if(blobs){
        try{
          row.bytes=new Blob([data]);
          data.buffer.transfer?.(0);
        }catch{
          blobs=false;
        }
      }
    }catch{
      // The uncompressed copy is still complete.
    }finally{
      pending-=row.size;
      if(resume&&pending<=resume.limit){resume.done();resume=null;}
    }
  }
  function store(geometry,kept){
    const member=places.get(geometry);
    if(!member)return false;
    const position=geometry.attributes.position;
    let row=shared.get(position);
    if(!row){
      row=save(geometry,kept);
      shared.set(position,row);
      rows.push(row);
      compress(row);
    }
    row.members.push(member.mesh);
    places.delete(geometry);
    return true;
  }
  async function read(row){
    try{
      const bytes=await through(row.bytes,new DecompressionStream('deflate'));
      if(!row.live)row.ready=bytes;
    }catch{
      // If the streaming decoder or the Blob stream fails, keep this row
      // in memory from now on and use the original decoder.
      if(!(row.bytes instanceof Uint8Array)){
        row.bytes=new Uint8Array(await row.bytes.arrayBuffer());
      }
      if(!row.live)row.ready=unzlibSync(row.bytes,{out:new Uint8Array(row.size)});
    }
  }
  function request(row){
    return row.waiting??=read(row).finally(()=>{row.waiting=null;});
  }
  // Hold the previous picture on a jump. Limit the number of decoded rows
  // waiting to be uploaded, even when crossing the whole map in one frame.
  async function arrive(missing){
    for(let i=0;i<missing.length;i+=8){
      const group=missing.slice(i,i+8);
      await Promise.all(group.map(request));
      for(const row of group)restore(row,send);
    }
  }
  // townDetail supplies the distance left to each actual draw cutoff.
  // Read ahead in all directions so a turn needs no additional uploads.
  function approach(temporary=false){
    let next=null,best=65,missing=null;
    for(const row of rows){
      let gap=Infinity,visible=false;
      for(const mesh of row.members){
        const tiles=mesh.userData.woodTiles;
        // The launch warm-up disables frustum culling. A paired wood
        // normally tests its tiles there, so also hide the mesh itself
        // when neither half is in range.
        if(tiles){
          mesh.visible=tiles[0].visible||tiles[1].visible;
          gap=Math.min(gap,tiles[0].drawGap,tiles[1].drawGap);
        }else gap=Math.min(gap,mesh.drawGap);
        if(mesh.visible)visible=true;
      }
      if(row.live){
        if(!temporary&&!visible&&gap>160){
          for(const mesh of row.members)remove(mesh.geometry);
          row.live=false;
        }
      }else if(visible){
        if(row.ready||row.bytes instanceof Uint8Array)restore(row,send);
        else (missing??=[]).push(row);
      }else if(gap>160)row.ready=null;
      else if(!row.waiting&&gap<best){
        next=row;
        best=gap;
      }
    }
    if(missing)return arrive(missing);
    if(next){
      if(next.ready||!next.compressed)restore(next,send);
      else request(next).catch(()=>{}); // A required read retries and reports any error.
    }
  }
  // One launch loop drains this queue. Resume it as soon as the worker
  // has made room instead of polling once per display frame.
  const limit=last=>last?0:8e6;
  function wait(last){
    if(pending>limit(last))return new Promise(done=>{resume={done,limit:limit(last)};});
  }
  return {place,store,approach,wait,key:geometry=>places.get(geometry)?.key??'',busy:last=>pending>limit(last)};
}
