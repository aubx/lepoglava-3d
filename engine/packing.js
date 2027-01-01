import {binary} from './wasm/module.js';

// Both packers run synchronously during construction. Reserve the first
// 1280 bytes after the C heap base for ASTC's four byte maps and trits.
// A mesh and a texture never need their work space at the same time.
const page=65536,limit=24*page;
let packing=null;

export function startPacking(){
  packing=null;
  try{
    const code=Uint8Array.from(atob(binary),c=>c.charCodeAt(0));
    usePacking(new WebAssembly.Module(code));
  }catch{
    // Keep the JavaScript path when compilation is unavailable.
  }
}

// Workers can share compiled code. Each instance owns its scratch space.
export function usePacking(module){
  try{
    const {exports}=new WebAssembly.Instance(module);
    const tables=Number(exports.__heap_base);
    packing={...exports,module,tables,base:tables+1280,initialized:false};
  }catch{
    // Wasm may be unavailable, blocked by browser policy or out of memory.
  }
}

export function packingModule(){return packing?.module;}
export function endPacking(){packing=null;}

// Grow before making any views. Each growth detaches the old buffer.
// Skip oversized inputs individually. A trap disables both fast paths.
function reserve(end){
  if(!Number.isSafeInteger(end)||end>limit)return null;
  const {memory}=packing;
  if(end>memory.buffer.byteLength)memory.grow(Math.ceil((end-memory.buffer.byteLength)/page));
  return memory.buffer;
}

export function packBlocks(source,width,height,flip,clear,small,large,threes){
  if(!packing)return null;
  const {base,tables,encode}=packing;
  const input=width*height*4,output=base+input;
  const bytes=Math.ceil(width/4)*Math.ceil(height/4)*16;
  if(width<1||height<1||!Number.isInteger(width)||!Number.isInteger(height)||input>source.length)return null;
  try{
    const buffer=reserve(output+bytes);
    if(!buffer)return null;
    if(!packing.initialized){
      let at=tables;
      for(const map of [small.index,small.snap,large.index,large.snap,threes]){
        new Uint8Array(buffer,at,map.length).set(map);
        at+=map.length;
      }
      packing.initialized=true;
    }
    new Uint8Array(buffer,base,input).set(source.subarray(0,input));
    const off=encode(base,output,width,height,flip,clear,tables);
    // Mipmaps and later meshes immediately reuse this storage.
    return {off,data:new Uint8Array(buffer,output,bytes).slice()};
  }catch{
    endPacking();
    return null;
  }
}

const aligned=n=>Math.ceil(n/4)*4;
export function packVertices(attributes,names,index,count,room){
  if(!packing)return null;
  const {base,dedup}=packing;
  const slots=base+12*names.length,remap=slots+room*4,order=remap+count*4;
  let end=order+aligned(index.byteLength);
  if(!(index instanceof Uint16Array||index instanceof Uint32Array||index instanceof Uint8Array))return null;
  for(const name of names){
    const {array,itemSize}=attributes[name];
    if(!array||array.length!==count*itemSize||![1,2,4].includes(array.BYTES_PER_ELEMENT))return null;
    end+=aligned(array.byteLength);
  }
  try{
    const buffer=reserve(end);
    if(!buffer)return null;
    const layout=new Uint32Array(buffer,base,3*names.length);
    const indices=new index.constructor(buffer,order,index.length);
    indices.set(index);
    let at=order+aligned(index.byteLength);
    for(let i=0;i<names.length;i++){
      const {array,itemSize}=attributes[names[i]];
      layout[i*3]=at;
      layout[i*3+1]=array.BYTES_PER_ELEMENT;
      layout[i*3+2]=itemSize;
      new Uint8Array(buffer,at,array.byteLength).set(new Uint8Array(array.buffer,array.byteOffset,array.byteLength));
      at+=aligned(array.byteLength);
    }
    const kept=dedup(base,names.length,count,slots,room,remap,order,index.length,index.BYTES_PER_ELEMENT);
    if(kept<1||kept>count)return null;
    if(kept===count)return count;
    // Finish the entire computation before changing any source. Copy back
    // raw bytes so signed zero, half floats and packed colours stay exact.
    const copies=names.map((name,i)=>{
      const {array,itemSize}=attributes[name],length=kept*itemSize*array.BYTES_PER_ELEMENT;
      return [new Uint8Array(array.buffer,array.byteOffset,length),new Uint8Array(buffer,layout[i*3],length)];
    });
    index.set(indices);
    for(const [to,from] of copies)to.set(from);
    return kept;
  }catch{
    endPacking();
    return null;
  }
}
