import * as T from 'three';
import {startPlace} from './areas.js';
import {preparation} from './preparation.js';
import {packingModule} from './packing.js';
import {distantRows} from './far.js';
import {signSpans} from './bendable-signs.js';
import {astcLevels} from './astc.js';
import {stageBends} from './bend-streams.js';

// The town is built once and then only drawn. Its vertex streams and painted
// textures would otherwise live three times: as JavaScript arrays or canvases,
// as the browser's upload copy and on the GPU. Static geometry gets compact
// normals and colours, every static source is released after its first upload
// and unchanging transforms stop being recomposed each frame.

let textureLimit=Infinity;
export function limitTextures(size){textureLimit=size;}

// Painted canvases can draw directly at the limited size.
export function textureScale(width,height,scale=1){
  return Math.min(scale,textureLimit/Math.max(width,height));
}

const sharers=(map,key)=>{
  let users=map.get(key);
  if(!users)map.set(key,users=[]);
  return users;
};

// Values from low to one as whole numbers. An attribute with anything outside
// that range stays as it is.
function pack(attribute,Type,scale,low){
  // Check before allocating. Repeating paving and roof textures routinely
  // exceed one. A rejected copy would wait for collection during loading.
  const source=attribute.array;
  for(let i=0;i<source.length;i++)if(source[i]<low||source[i]>1)return attribute;
  const packed=new Type(source.length);
  for(let i=0;i<source.length;i++)packed[i]=Math.floor(source[i]*scale+.5);
  const result=new T.BufferAttribute(packed,attribute.itemSize,true);
  result.name=attribute.name;
  return result;
}

// Some finishes brighten the paint above one. Keep the same 1/255 steps
// as the byte colours, but allow a ninth bit and double the step above two.
// Two shorts arrive exactly as floats, even though Three declares colour
// as vec3. The high nibble tells the shader which coordinates go with it.
// Zero is reserved for ordinary colours (including the moving vehicles).
const coordinates=T.ShaderChunk.uv_vertex;
const unpack=`
#if defined(USE_COLOR) && !defined(USE_COLOR_ALPHA)
  vec3 townInk=color;
  vec2 townUv=uv;
  if(color.x>=4096.){
    uvec2 words=uvec2(color.xy);
    uint mode=words.x>>12u;
    uint rgb=(words.x<<16u)|words.y;
    townInk=vec3((rgb>>18u)&511u,(rgb>>9u)&511u,rgb&511u)*(((rgb>>27u)&1u)==0u?1./255.:2./255.);
    if(mode==2u)townUv=position.xz;
    else if(mode>=3u&&mode<=6u)townUv=vec2((mode-3u)&1u,(mode-3u)>>1u);
    else if(mode>=7u)townUv=vec2(mode==7u?-10000.:-20000.,0.);
  }
  #define color townInk
  #define uv townUv
#endif
`;

// Install before the first stand-in links a town shader. Both packed and
// ordinary geometry can then wear the very same material and program.
export function phoneVertices(phone){
  T.ShaderChunk.uv_vertex=phone?unpack+coordinates:coordinates;
}

function ink(geometry,material,blades,fixed,shared){
  const {color,position,uv}=geometry.attributes;
  const source=color.array,p=position.array,sheet=uv?.array;
  const bytes=source instanceof Uint8Array;
  // A cutout's shadow shader reads its coordinates without its colours.
  // Separate models can share colours without sharing their coordinates.
  let implicit=!shared&&!!sheet&&!material.alphaTest&&!material.alphaMap&&!material.displacementMap;
  // The untextured solid and trim finishes read only the two thresholds
  // distinguishing grass and petals in snow (weather-surfaces.js).
  function mode(i,j){
    const x=sheet[j],y=sheet[j+1];
    if(blades)return x< -15000?8:x< -5000?7:3;
    if(fixed&&x===p[i]&&y===p[i+2])return 2;
    return (x===0||x===1)&&(y===0||y===1)?3+x+y*2:1;
  }
  // One irregular corner keeps the entire sheet. Check before allocating
  // a replacement. Byte colours by themselves already take less space.
  if(implicit&&!blades)for(let i=0,j=0;i<source.length;i+=3,j+=2){
    if(mode(i,j)===1){implicit=false;break;}
  }
  if(bytes&&!implicit)return null;
  const packed=new Uint16Array(color.count*2);
  for(let i=0,j=0;i<source.length;i+=3,j+=2){
    let r=source[i],g=source[i+1],b=source[i+2],bright=0;
    if(!bytes){
      const peak=Math.max(r,g,b);
      if(!(peak<=4&&r>=0&&g>=0&&b>=0))return null;
      if(peak>2)bright=2048;
      const scale=bright?127.5:255;
      r=Math.round(r*scale);g=Math.round(g*scale);b=Math.round(b*scale);
    }
    const flag=implicit?mode(i,j):1;
    packed[j]=flag<<12|bright|r<<2|g>>7;
    packed[j+1]=g<<9|b;
  }
  return {attribute:new T.BufferAttribute(packed,2),implicit};
}

const everything=['*'],shape=['position','normal'],nothing=[];

// Name the attributes a mesh rewrites while the game runs. A bent sign or
// sapling moves vertices and normals. Its colours, coordinates and triangles
// never change.
function rewritten(mesh){
  const geometry=mesh.geometry;
  if(mesh.isSkinnedMesh||mesh.userData.damageParts||Object.keys(geometry.morphAttributes).length)return everything;
  for(const attribute of Object.values(geometry.attributes)){
    if(attribute.isInterleavedBufferAttribute||attribute.usage!==T.StaticDrawUsage)return everything;
  }
  return mesh.userData.keepArrays||signSpans(mesh).length?shape:nothing;
}

// A joined batch on a phone marks arrays that are its alone. Those are
// emptied on the spot: Safari may not collect them before the next ones
// arrive, and the first frames send several hundred megabytes.
function release(){
  if(this.sole)this.array.buffer.transfer?.(0);
  this.array=null;
}

const base=T.Object3D.prototype;

// Three walks the whole scene before every render to see whether a matrix
// changed, and nearly all of the town never moves. Once the town is frozen,
// the scene's own update visits only what can move: objects that were not
// frozen and objects that arrive later. Looking at each frozen object every
// frame would cost as much as the walk, so a frozen object reports the two
// things that can still move it: a recomposed matrix or a new child. Its
// whole branch then returns to the ordinary walk. A forced update still
// visits everything.
//
// Three also gives every object a model-view and a normal matrix of its own
// and fills both from the camera just before each draw of that object, for
// the view and again for every shadow. Nothing reads them between draws, so
// the frozen town writes them all into one pair: 25 numbers less to keep
// for each of some ten thousand objects.
const drawView=new T.Matrix4().elements,drawNormal=new T.Matrix3().elements;
function settle(scene){
  const live=new Set(),disturbed=[];
  function add(){
    disturbed.push(this);
    return base.add.apply(this,arguments);
  }
  function updateMatrix(){
    base.updateMatrix.call(this);
    disturbed.push(this);
  }
  function mark(node){
    if(node.matrixAutoUpdate){
      live.add(node);
      return;
    }
    node.settled=true;
    node.modelViewMatrix.elements=drawView;
    node.normalMatrix.elements=drawNormal;
    node.add=add;
    node.updateMatrix=updateMatrix;
    for(const child of node.children)mark(child);
  }
  for(const child of scene.children)mark(child);
  function unsettle(){
    for(const node of disturbed.splice(0)){
      if(!node.settled)continue;
      let top=node;
      while(top.parent&&top.parent!==scene)top=top.parent;
      top.traverse(object=>{
        if(!object.settled)return;
        object.settled=false;
        delete object.add;
        delete object.updateMatrix;
      });
      base.updateMatrixWorld.call(top,true);
      if(top.parent===scene)live.add(top);
    }
  }
  scene.add=function(...objects){
    for(const object of objects){
      if(!object?.isObject3D||object===this)continue;
      if(object.settled)disturbed.push(object);
      else live.add(object);
    }
    return base.add.apply(this,objects);
  };
  scene.updateMatrixWorld=function(force){
    if(force||this.matrixAutoUpdate||this.matrixWorldNeedsUpdate)return base.updateMatrixWorld.call(this,force);
    if(disturbed.length)unsettle();
    for(const node of live){
      if(node.parent)node.updateMatrixWorld();
      else live.delete(node);
    }
  };
}

const bitmap=image=>typeof ImageBitmap!=='undefined'&&image instanceof ImageBitmap;

// Safari on an iPhone gives every buffer whole pages of 16 kB, in graphics
// memory that counts against the page: 40,000 buffers of 500 bytes took
// 689 MB in the iPhone simulator on 30 December 2026, and the town sent about
// 45,000 buffers, 508 MB that occupied 1.1 GB. So a phone lays the streams of
// the geometries it sends side by side in shared ones, up to as many corners
// as a short index reaches, and each geometry draws its own span of them.
const room=65535,largest=32767;
// The streams that have reached the graphics card with no one waiting for
// them. A shared copy of one of those would be sent a second time.
const sent=new WeakSet();
function noteUploads(){
  T.BufferAttribute.prototype.onUploadCallback=function(){sent.add(this);};
}
// A geometry that goes leaves the shared streams to the others.
function leaveShared(){
  this.attributes={};
  this.index=null;
}

export function createLean(renderer,scene,{compact=false,keep=[],own=false,squeeze=own,blades=[]}={}){
  const geometries=new WeakSet(),converted=new WeakMap(),freed=new WeakSet();
  // The streams a bendable tree or sign rewrites, where they are its alone.
  const keeps=new WeakMap();
  const textures=new WeakSet(),waiting=new WeakMap(),bitmaps=new WeakSet();
  // What still waits for its first drawing, for a phone that sends it ahead.
  const unsent=[],unsentSheets=[];
  let first=true;
  if(own)noteUploads();
  const home=own&&startPlace();
  const archive=home&&typeof CompressionStream!=='undefined'?preparation():null;
  const far=home&&typeof CompressionStream!=='undefined'?distantRows(home,geometry=>upload([geometry]),remove,archive):null;

  // Evict the whole row together. Three must see the streams when it frees
  // their buffers and invalidate every member's vertex array bindings.
  function remove(geometry){
    const shared=geometry.hasEventListener('dispose',leaveShared);
    if(shared)geometry.removeEventListener('dispose',leaveShared);
    // The global sheet index belongs to all rows. Keep it out of Three's
    // disposal pass, then put the binding back for the next visit.
    const cards=geometry.index===grid;
    if(cards)geometry.setIndex(null);
    geometry.dispose();
    if(cards)geometry.setIndex(grid);
    if(shared)geometry.addEventListener('dispose',leaveShared);
  }

  // What a geometry's streams are, for laying it beside others like it, or
  // nothing when it keeps streams of its own: one already sent, an index of
  // its own kind, or a span chosen while driving. A stream that a tree or a
  // sign rewrites is shared with its array kept, and userData.base says where
  // the geometry's corners begin in it.
  function alike(geometry){
    const position=geometry.attributes.position,index=geometry.index,kept=keeps.get(geometry);
    if(!position||position.count>largest||geometry.userData.ranged||geometry.isInstancedBufferGeometry||
      geometry.drawRange.start||geometry.drawRange.count!==Infinity||Object.keys(geometry.morphAttributes).length)return null;
    if(index&&(!(index.array instanceof Uint16Array)||!freed.has(index)||sent.has(index)))return null;
    let key=index?'indexed':'plain';
    for(const name of Object.keys(geometry.attributes).sort()){
      const stream=geometry.attributes[name];
      const stays=kept?.has(name);
      if(!stream.array||stream.isInterleavedBufferAttribute||stream.isInstancedBufferAttribute||stream.count!==position.count||
        (stays?stream.usage!==T.StaticDrawUsage:!freed.has(stream))||sent.has(stream))return null;
      key+=' '+name+':'+stream.itemSize+stream.array.constructor.name+(stream.normalized?'n':'')+(stream.gpuType??'')+
        (stream.isFloat16BufferAttribute?'h':'')+(stays?'k':'');
    }
    return far?key+far.key(geometry):key;
  }
  function shared(source,length,stays){
    const stream=new T.BufferAttribute(new source.array.constructor(length*source.itemSize),source.itemSize,source.normalized);
    stream.name=source.name;
    if(source.gpuType!==undefined)stream.gpuType=source.gpuType;
    if(source.isFloat16BufferAttribute)stream.isFloat16BufferAttribute=true;
    if(stays)return stream;
    stream.sole=true;
    freed.add(stream);
    stream.onUpload(release);
    return stream;
  }
  // A row stays open from one portion to the next until it is worth buffers
  // of its own. A hand-over sends a few megabytes, and closing every row with
  // it left some 7,600 streams under one page each.
  const open=new Map(),dropped=new WeakSet(),worth=1<<20;
  function drop(){dropped.add(this);}
  function lay({key,waiting},ready){
    // One that was drawn or disposed while its row stood open is left as it is.
    const members=[];
    let corners=0,indices=0;
    for(const geometry of waiting){
      geometry.removeEventListener('dispose',drop);
      delete geometry.userData.sharing;
      if(dropped.has(geometry))continue;
      ready.push(geometry);
      if(alike(geometry)!==key)continue;
      members.push(geometry);
      corners+=geometry.attributes.position.count;
      indices+=geometry.index?.count??0;
    }
    if(members.length<2)return;
    const streams={},kept=keeps.get(members[0]);
    for(const [name,stream] of Object.entries(members[0].attributes))streams[name]=shared(stream,corners,kept?.has(name));
    const index=members[0].index?shared(members[0].index,indices):null;
    let corner=0,at=0;
    for(const geometry of members){
      const count=geometry.attributes.position.count;
      for(const [name,stream] of Object.entries(geometry.attributes)){
        streams[name].array.set(stream.array,corner*stream.itemSize);
        if(stream.sole||kept?.has(name))stream.array.buffer.transfer?.(0);
        geometry.setAttribute(name,streams[name]);
      }
      geometry.userData.base=corner;
      let start=corner,length=count;
      if(index){
        const source=geometry.index.array,target=index.array;
        length=source.length;
        for(let i=0;i<length;i++)target[at+i]=source[i]+corner;
        if(geometry.index.sole)source.buffer.transfer?.(0);
        geometry.setIndex(index);
        start=at;
        at+=length;
      }
      for(const group of geometry.groups)group.start+=start;
      geometry.setDrawRange(start,length);
      geometry.addEventListener('dispose',leaveShared);
      corner+=count;
    }
  }
  // Returns what can be sent now: the rows that closed and whatever keeps
  // streams of its own. The last call closes every row.
  function share(portion,last){
    const ready=[];
    for(const geometry of portion){
      const key=alike(geometry);
      if(!key){
        ready.push(geometry);
        continue;
      }
      const count=geometry.attributes.position.count;
      let row=open.get(key);
      if(row&&row.corners+count>room){
        lay(row,ready);
        row=null;
      }
      if(!row)open.set(key,row={key,waiting:[],corners:0,bytes:0});
      row.waiting.push(geometry);
      row.corners+=count;
      row.bytes+=held(geometry);
      // Joining leaves a batch alone while it waits here.
      geometry.userData.sharing=true;
      geometry.addEventListener('dispose',drop);
    }
    // Distant rows are local to each part of the map. Close smaller ones
    // earlier so a hundred neighbourhoods never wait here with a megabyte
    // each. Bound the last flush too, while the compressor takes its copy.
    let closing=0;
    for(const [key,row] of open){
      if(!last&&row.bytes<(far?.key(row.waiting[0])?worth/4:worth))continue;
      open.delete(key);
      lay(row,ready);
      closing+=row.bytes;
      if(far&&closing>=8e6)break;
    }
    return ready;
  }

  function leanGeometry(geometry,kept){
    geometry.boundingSphere??geometry.computeBoundingSphere();
    geometry.boundingBox??geometry.computeBoundingBox();
    for(const [name,attribute] of Object.entries(geometry.attributes)){
      if(kept.has(name))continue;
      let result=converted.get(attribute);
      if(!result){
        result=attribute;
        if(attribute.array instanceof Float32Array&&attribute.itemSize===3&&attribute.version===0){
          // Eight bits keep flat walls exact. Larger displays use sixteen so
          // glossy paint and dark trims keep their gradients.
          if(name==='normal')result=compact?pack(attribute,Int8Array,127,-1):pack(attribute,Int16Array,32767,-1);
          if(name==='color')result=compact?pack(attribute,Uint8Array,255,0):pack(attribute,Uint16Array,65535,0);
        }
        if(result!==attribute&&attribute.sole){
          // The floats this replaces belonged to the batch alone.
          result.sole=true;
          attribute.array.buffer.transfer?.(0);
        }
        converted.set(attribute,result);
        converted.set(result,result);
      }
      if(result!==attribute)geometry.setAttribute(name,result);
      if(!freed.has(result)){
        freed.add(result);
        // An attribute already on the GPU never reports again and simply
        // keeps its array.
        result.onUpload(release);
      }
    }
    const index=geometry.index;
    if(index&&index.usage===T.StaticDrawUsage&&!freed.has(index)){
      freed.add(index);
      index.onUpload(release);
    }
    if(own)unsent.push(geometry);
  }

  function discard(source){
    const image=source.data;
    if(!image)return;
    if(typeof HTMLCanvasElement!=='undefined'&&image instanceof HTMLCanvasElement)image.width=image.height=0;
    else if(bitmap(image)){
      source.data={width:image.width,height:image.height};
      image.close();
    }else source.data={width:image.width,height:image.height};
  }

  function reduce(texture){
    const image=texture.image,size=Math.max(image.width,image.height);
    // Scanned vehicle maps cover a few hundred pixels of the phone screen.
    const limit=compact&&bitmap(image)?Math.min(512,textureLimit):textureLimit;
    if(size<=limit)return;
    const scale=limit/size;
    const canvas=document.createElement('canvas');
    canvas.width=Math.max(1,Math.round(image.width*scale));
    canvas.height=Math.max(1,Math.round(image.height*scale));
    const context=canvas.getContext('2d');
    context.imageSmoothingQuality='high';
    context.drawImage(image,0,0,canvas.width,canvas.height);
    if(bitmap(image)){
      // A bitmap has its orientation applied when it is decoded.
      bitmaps.add(texture.source);
      image.close();
    }else if(typeof HTMLCanvasElement!=='undefined'&&image instanceof HTMLCanvasElement)image.width=image.height=0;
    texture.source.data=canvas;
  }

  // A phone's graphics card reads ASTC blocks as they are: a painted sheet
  // then takes a quarter of its bytes there, with its smaller copies made
  // here. The sheet is packed when it is about to be sent, so whatever was
  // painted on it until then is in, and its canvas goes at once. Every
  // texture that waits on the same picture wears the packed one.
  // A sheet that would come out visibly off stays as it was painted: 28 dB
  // for a picture, 40 dB for one that holds numbers, as a normal map does.
  // Where every material that wears a sheet hides its fully transparent
  // texels, those are free to take the colour beside them.
  const packs=squeeze&&renderer.extensions?.has('WEBGL_compressed_texture_astc')===true,unpacked=new WeakSet(),bare=new WeakSet(),packed=new WeakMap();
  const bytes=image=>typeof HTMLCanvasElement!=='undefined'&&image instanceof HTMLCanvasElement?
    image.getContext('2d')?.getImageData(0,0,image.width,image.height).data:
    image.data instanceof Uint8Array||image.data instanceof Uint8ClampedArray?image.data:null;
  const packing=new Map();
  // Keep the original single-worker budget on smaller devices and during
  // recovery. A second worker only starts for a launch that can use it.
  const parallel=packs&&archive&&packingModule()&&navigator.hardwareConcurrency>=6;
  let helper;
  function packSheet(texture,encoder){
    const source=texture.source,image=source.data,users=waiting.get(source);
    if(!packs||unpacked.has(source)||texture.isCompressedTexture||!image||!users?.has(texture))return;
    unpacked.add(source);
    const {width,height}=image;
    if(!(width*height>=1024)||image.depth>1)return;
    for(const user of users){
      if(user.format!==T.RGBAFormat||user.type!==T.UnsignedByteType||user.premultiplyAlpha||user.internalFormat||user.mipmaps.length||
        user.flipY!==texture.flipY||user.colorSpace!==texture.colorSpace||user.generateMipmaps!==texture.generateMipmaps||
        user.minFilter!==texture.minFilter)return;
    }
    const pixels=bytes(image);
    if(pixels?.length!==width*height*4)return;
    const smaller=texture.generateMipmaps&&texture.minFilter!==T.NearestFilter&&texture.minFilter!==T.LinearFilter;
    const srgb=texture.colorSpace===T.SRGBColorSpace;
    const options={flip:texture.flipY,srgb,mipmaps:smaller,clear:!bare.has(source),worst:srgb?103:6.5};
    if(encoder&&!image.data){
      const job=encoder.run({pixels,width,height,options},[pixels.buffer]);
      if(job){
        packing.set(source,job.then(levels=>{
          packing.delete(source);
          if(levels===undefined){
            // A worker can reject just this sheet and keep answering others.
            // Re-read locally once, without queuing the same job again.
            unpacked.delete(source);
            packSheet(texture);
          }else if(levels)useLevels(source,users,image,levels);
        }));
        return;
      }
    }
    const levels=astcLevels(pixels,width,height,options);
    // What was read back from a canvas is this function's alone. Safari may
    // not collect it before the next sheets arrive, so it goes at once.
    if(!image.data)pixels.buffer.transfer?.(0);
    if(levels)useLevels(source,users,image,levels);
  }
  function useLevels(source,users,image,levels){
    const {width,height}=image;
    packed.set(source,levels);
    if(image.data)source.data={width,height};
    else{
      image.width=image.height=0;
      source.data={width,height};
    }
    for(const user of users){
      user.isCompressedTexture=true;
      user.isDataTexture=false;
      user.format=T.RGBA_ASTC_4x4_Format;
      user.mipmaps=levels.slice();
      user.generateMipmaps=false;
      user.flipY=false;
    }
  }

  const drawable=image=>image&&image.width>0&&(
    typeof HTMLCanvasElement!=='undefined'&&image instanceof HTMLCanvasElement||
    bitmap(image)||
    typeof HTMLImageElement!=='undefined'&&image instanceof HTMLImageElement&&image.complete);

  // A picture still on its way waits for the full pass, which runs once
  // nothing is pending. Its texture may have no image at all until then.
  function leanTexture(texture,early){
    if(textures.has(texture)||early&&!texture.isDataTexture&&!drawable(texture.image))return;
    textures.add(texture);
    // A sheet computed texel by texel and never rewritten is as static as a
    // painted one. A phone hands its array back too.
    const computed=own&&texture.isDataTexture&&texture.userData.once===true;
    if(texture.isRenderTargetTexture||texture.isDataTexture&&!computed||texture.isCubeTexture||texture.isCompressedTexture||
      texture.isVideoTexture||texture.userData.keepSource||!computed&&!drawable(texture.image))return;
    const source=texture.source;
    const state=renderer.properties.get(texture);
    const uploaded=state.__webglTexture&&state.__version===texture.version;
    let users=waiting.get(source);
    if(!users){
      waiting.set(source,users=new Set());
      pending.push(source);
      if(!uploaded&&!computed)reduce(texture);
    }
    if(bitmaps.has(source))texture.flipY=false;
    if(uploaded)return;
    users.add(texture);
    if(own)unsentSheets.push(texture);
    const previous=texture.onUpdate;
    texture.onUpdate=value=>{
      texture.onUpdate=previous;
      previous?.(value);
      // The packed blocks have arrived and no longer wait here.
      if(packed.has(source)&&texture.isCompressedTexture)texture.mipmaps=[];
      users.delete(texture);
      if(!users.size&&packed.has(source)){
        for(const level of packed.get(source))level.data.buffer.transfer?.(0);
        packed.delete(source);
      }
      if(!users.size)discard(source);
    };
  }
  const pending=[];

  function leanMaterial(material,early){
    const hides=material.transparent||material.alphaTest>0;
    for(const [key,value] of Object.entries(material)){
      if(!value?.isTexture)continue;
      if(!hides||key!=='map'&&key!=='emissiveMap')bare.add(value.source);
      leanTexture(value,early);
    }
    if(material.uniforms)for(const {value} of Object.values(material.uniforms)){
      if(!value?.isTexture)continue;
      bare.add(value.source);
      leanTexture(value,early);
    }
  }

  // Safari ends a page that holds too much. Send the opening neighbourhood
  // and painted sheets before the drive, a portion at a time. Distant rows
  // take the same path one at a time on approach.
  // Three sends a geometry when it prepares an object that wears it, so each
  // portion is drawn as stand-ins with nothing to draw, into a single pixel.
  let plain=null,pixel=null;
  const eye=new T.Camera();
  const held=geometry=>{
    let size=0;
    for(const attribute of Object.values(geometry.attributes))size+=attribute.array?.byteLength??0;
    return size+(geometry.index?.array?.byteLength??0);
  };
  // Most trees are sheets made of the same two triangles. Even across
  // separate vertex buffers they can draw from a single short index.
  // Check every element: a weld or a distance sort changes that order.
  const cards=new WeakMap(),capacity=Math.floor(room/4)*6;
  let grid;
  function sheetIndex(geometry){
    const index=geometry.index,order=index?.array;
    if(!index?.sole||!(order instanceof Uint16Array)||index.count%6||
       index.count<16*6||index.count>capacity||!freed.has(index)||sent.has(index))return;
    if(!cards.has(index)){
      cards.set(index,false);
      for(let i=0,k=0;i<order.length;i+=6,k+=4){
        if(order[i]!==k||order[i+1]!==k+1||order[i+2]!==k+2||
          order[i+3]!==k||order[i+4]!==k+2||order[i+5]!==k+3)return;
      }
      cards.set(index,true);
      order.buffer.transfer?.(0);
    }
    if(!cards.get(index))return;
    if(!grid){
      const triangles=new Uint16Array(capacity);
      for(let i=0,k=0;i<triangles.length;i+=6,k+=4){
        triangles[i]=triangles[i+3]=k;
        triangles[i+1]=k+1;
        triangles[i+2]=triangles[i+4]=k+2;
        triangles[i+5]=k+3;
      }
      grid=new T.BufferAttribute(triangles,1).onUpload(release);
    }
    const range=geometry.drawRange;
    range.count=Math.min(range.count,index.count-range.start);
    geometry.setIndex(null);
    geometry.addEventListener('dispose',leaveIndex);
    return true;
  }
  function leaveIndex(){this.index=null;}

  // Safari draws through Metal, which steps through a vertex stream four
  // bytes at a time. A stream of three bytes a corner, as packed normals and
  // colours are, is copied there into one of four when it is first drawn,
  // from its offset to the end of its buffer, and both copies count against
  // the page. Send such a stream with a spare byte after each corner instead:
  // a third more than was asked for, and less than half of what it took.
  const widened=new WeakMap();
  function widen(geometry){
    const kept=keeps.get(geometry);
    for(const [name,stream] of Object.entries(geometry.attributes)){
      const writable=kept?.has(name);
      if(writable&&(name!=='normal'||!(stream.array instanceof Int8Array)))continue;
      let wide=widened.get(stream);
      if(wide===undefined){
        wide=null;
        const array=stream.array,size=stream.itemSize;
        if(array&&(writable||freed.has(stream))&&!sent.has(stream)&&!stream.isInterleavedBufferAttribute&&!stream.isInstancedBufferAttribute&&
            stream.usage===T.StaticDrawUsage&&(stream.gpuType??T.FloatType)===T.FloatType&&!stream.isFloat16BufferAttribute&&
            size*array.BYTES_PER_ELEMENT%4){
          const step=Math.ceil(size*array.BYTES_PER_ELEMENT/4)*4/array.BYTES_PER_ELEMENT,count=stream.count;
          const data=new array.constructor(count*step);
          for(let corner=0,from=0,to=0;corner<count;corner++,to+=step){
            for(let part=0;part<size;part++)data[to+part]=array[from++];
          }
          // A sapling still writes XYZ and uploads a range of its row.
          // Keep the stride on the attribute so setXYZ steps over padding.
          if(writable)wide=new T.BufferAttribute(data,step,stream.normalized);
          else{
            const buffer=new T.InterleavedBuffer(data,step);
            buffer.onUpload(function(){this.array=null;});
            wide=new T.InterleavedBufferAttribute(buffer,size,0,stream.normalized);
          }
          wide.name=stream.name;
          if(stream.sole||writable)array.buffer.transfer?.(0);
        }
        widened.set(stream,wide);
      }
      if(wide)geometry.setAttribute(name,wide);
    }
  }
  function upload(batch){
    const stage=new T.Scene(),ranges=[];
    for(const geometry of batch){
      const stand=new T.Mesh(geometry,plain??=new T.MeshBasicMaterial());
      stand.frustumCulled=false;
      ranges.push([geometry,geometry.drawRange.start,geometry.drawRange.count]);
      geometry.setDrawRange(0,0);
      stage.children.push(stand);
    }
    if(ranges.length){
      const target=renderer.getRenderTarget(),shadow=renderer.shadowMap?.needsUpdate;
      try{
        renderer.setRenderTarget(pixel??=new T.WebGLRenderTarget(1,1,{depthBuffer:false}));
        renderer.render(stage,eye);
      }finally{
        renderer.setRenderTarget(target);
        if(renderer.shadowMap)renderer.shadowMap.needsUpdate=shadow;
        for(const [geometry,start,count] of ranges)geometry.setDrawRange(start,count);
      }
    }
  }
  // The main thread encodes data textures and any sheets outside this
  // window. Balance the two workers by pixels, since sheet sizes vary.
  function packAhead(){
    if(!packs||!archive||packing.size||!unsentSheets.length)return;
    const limit=parallel?520000:260000;
    let first=0,second=0;
    for(let i=unsentSheets.length-1;i>=0;i-=parallel?1:2){
      const texture=unsentSheets[i],image=texture.image;
      if(!image||image.data||unpacked.has(texture.source))continue;
      const area=image.width*image.height;
      if(area<(parallel?1024:16384))continue;
      if(parallel&&second<first&&helper===undefined)helper=preparation('Tour textures')??null;
      if(helper&&second<first){
        if(second+area>limit)break;
        packSheet(texture,helper);
        second+=area;
      }else{
        if(first+area>limit)break;
        packSheet(texture,archive);
        first+=area;
      }
    }
  }

  function close(){
    archive?.close();
    helper?.close();
  }

  // Returns whether more is left for another call. The last round before
  // the drive says so, and the rows still open go with it.
  function send(limit=16e6,sheetLimit=1.5e6,last=false){
    if(renderer.getContext().isContextLost()){close();return false;}
    if(far?.busy(false))return true;
    packAhead();
    const portion=[],batch=[];
    let size=0;
    while(unsent.length&&size<limit){
      const geometry=unsent.pop(),bytes=held(geometry);
      if(!bytes)continue;
      size+=bytes;
      portion.push(geometry);
    }
    const ready=share(portion,last&&!unsent.length);
    // Finish registering every member of a shared row before the first
    // member hands its streams to the scenery archive.
    if(own)for(const geometry of ready){
      widen(geometry);
      stageBends(geometry);
    }
    for(const geometry of ready){
      // Archive each final stream exactly once. The quad index is global
      // and the leaf depth shader reads the lit normal under a second name.
      const sheet=own&&sheetIndex(geometry);
      if(!far?.store(geometry,keeps.get(geometry)))batch.push(geometry);
      if(sheet)geometry.setIndex(grid);
      if(leaves.has(geometry))geometry.setAttribute('uv',geometry.attributes.normal);
    }
    upload(batch);
    let area=0,uploaded=false;
    const delayed=[];
    while(unsentSheets.length&&area<sheetLimit){
      const texture=unsentSheets.pop();
      // One that a drawing has sent since then is no longer waiting.
      if(!waiting.get(texture.source)?.has(texture)||!drawable(texture.image)&&!texture.image?.data&&!texture.mipmaps.length)continue;
      if(packing.has(texture.source)){
        delayed.push(texture);
        if(parallel)area+=texture.image.width*texture.image.height;
        continue;
      }
      packSheet(texture);
      area+=texture.image.width*texture.image.height;
      renderer.initTexture(texture);
      uploaded=true;
    }
    while(delayed.length)unsentSheets.push(delayed.pop());
    // Uploads only queue for the browser's graphics process. A phone's page
    // can queue them faster than they are taken, and the waiting copies count
    // against it. Wait here until this portion has been taken.
    if(batch.length||uploaded)renderer.getContext().finish();
    if(unsent.length||unsentSheets.length||last&&open.size||far?.busy(last))return true;
    if(last)close();
    // Disposing the stand-in releases the bindings of the previous portion.
    plain?.dispose();pixel?.dispose();
    plain=pixel=null;
    return false;
  }

  // Each axis of the four-by-four leaf atlas has just two coordinates
  // per cell. Include the four seasonal copies along U: 32 x 8 choices,
  // one byte. Three signed normal bytes fill the rest of the same word.
  // Leave the whole sheet alone if even one corner is not an atlas corner.
  const atlas=new Map(),leaves=new WeakSet();
  if(own)for(let i=0;i<32;i++)atlas.set(Math.fround((i>>1)*.25+(i%2?.244:.006)),i);
  function leafCorners(geometry){
    const {normal,uv}=geometry.attributes;
    if(!normal?.sole||!(normal.array instanceof Int8Array)||!normal.normalized||normal.itemSize!==3||
      !uv?.sole||uv.itemSize!==2||!(uv.array instanceof Float32Array))return;
    const source=uv.array,n=normal.array,data=new Uint16Array(source.length);
    for(let i=0,j=0;i<source.length;i+=2,j+=3){
      const x=atlas.get(source[i]),y=atlas.get(source[i+1]);
      if(x===undefined||y===undefined||y>=8||n[j]===-128||n[j+1]===-128||n[j+2]===-128)return;
      data[i]=(n[j]+128)*256+n[j+1]+128;
      data[i+1]=(n[j+2]+128)*256+y*32+x;
    }
    const packed=new T.BufferAttribute(data,2).onUpload(release);
    packed.sole=true;
    freed.add(packed);
    geometry.setAttribute('normal',packed);
    geometry.deleteAttribute('uv');
    source.buffer.transfer?.(0);
    n.buffer.transfer?.(0);
    leaves.add(geometry);
  }

  // Whole textures get 16 bits per coordinate. Repeated sheets can take
  // half floats if every corner stays within a sixth of a texel on a
  // 1024-pixel sheet. Do not lose the tags and distances on road margins.
  function shortUV(geometry){
    const uv=geometry.attributes.uv;
    if(!uv||!(uv.array instanceof Float32Array)||uv.itemSize!==2||uv.normalized||sent.has(uv))return;
    const source=uv.array;
    let result=pack(uv,Uint16Array,65535,0);
    if(result===uv&&typeof Float16Array!=='undefined'&&Math.f16round){
      let i=0;
      while(i<source.length&&Math.abs(Math.f16round(source[i])-source[i])<=.00015)i++;
      if(i===source.length)result=new T.BufferAttribute(new Float16Array(source),2);
    }
    if(result===uv)return;
    converted.set(uv,result);
    if(uv.sole){
      result.sole=true;
      source.buffer.transfer?.(0);
    }
    freed.add(result);
    result.onUpload(release);
    geometry.setAttribute('uv',result);
  }

  // Most colours belong to one batch. The tiles of the land all share
  // a grid and must share the replacement too. Leave tiny meshes with
  // their neighbours rather than starting a new row for a few corners.
  const inks=new WeakMap();
  function paint(geometry,mesh,fixed){
    const {color,uv}=geometry.attributes,material=mesh.material;
    if(!color?.array||color.itemSize!==3||color.count<32||!material.vertexColors||
      !geometry.attributes.position?.array||uv&&(uv.itemSize!==2||uv.normalized)||
      !(material.isMeshStandardMaterial||material.isMeshLambertMaterial||material.isMeshBasicMaterial)||
      mesh.customDepthMaterial||mesh.customDistanceMaterial||sent.has(color))return;
    const shared=!color.sole&&mesh.name!=='terrainGrid';
    if(shared&&color.normalized)return;
    if(!(color.array instanceof Uint8Array&&color.normalized||!color.normalized&&
      (color.array instanceof Float32Array||typeof Float16Array!=='undefined'&&color.array instanceof Float16Array)))return;
    let result=inks.get(color);
    if(result===undefined){
      result=ink(geometry,material,blades.includes(material),fixed,shared);
      inks.set(color,result);
    }
    if(!result)return;
    const {attribute,implicit}=result;
    if(!freed.has(attribute)){
      if(color.sole)attribute.sole=true;
      attribute.onUpload(release);
      freed.add(attribute);
    }
    geometry.setAttribute('color',attribute);
    if(color.sole)color.array.buffer.transfer?.(0);
    if(implicit){
      geometry.deleteAttribute('uv');
      if(uv.sole)uv.array.buffer.transfer?.(0);
    }
  }

  // A batch's arrays are its own once it is flushed or joined. Where one
  // mesh wears them and no other geometry draws from them, a phone empties
  // them on upload instead of leaving a few hundred megabytes to be collected.
  function prepare(geometry,meshes,drawn){
    geometries.add(geometry);
    const kept=new Set(meshes.flatMap(rewritten));
    if(kept.has('*'))return;
    const batch=own&&geometry.userData.batch&&meshes.length===1;
    if(batch){
      for(const [name,stream] of [...Object.entries(geometry.attributes),['index',geometry.index]]){
        if(stream&&!kept.has(name)&&drawn.get(stream)===1&&!stream.isInterleavedBufferAttribute)stream.sole=true;
      }
      if(kept.size&&[...kept].every(name=>drawn.get(geometry.attributes[name])===1))keeps.set(geometry,kept);
    }
    leanGeometry(geometry,kept);
    if(own){
      if(meshes.length===1)paint(geometry,meshes[0],!kept.size);
      if(!kept.size&&meshes.length===1&&meshes[0].material.userData?.leafAtlas)leafCorners(geometry);
      shortUV(geometry);
      const {normal}=geometry.attributes;
      // The unlit woods have no shadow or environment map. Their shader
      // derives the card direction from the view ray in the fragment.
      if(normal?.sole&&meshes[0].name.startsWith('woods ')&&meshes[0].material.isMeshBasicMaterial&&!meshes[0].material.envMap){
        geometry.deleteAttribute('normal');
        normal.array.buffer.transfer?.(0);
      }
    }
    if(far&&batch&&(!kept.size||keeps.has(geometry))&&
      (!geometry.index||geometry.index.sole&&geometry.index.array)&&
      Object.entries(geometry.attributes).every(([name,stream])=>stream.array&&(kept.has(name)||stream.sole))){
      far.place(meshes[0]);
    }
  }
  const count=(drawn,geometry)=>{
    for(const stream of [...Object.values(geometry.attributes),geometry.index])if(stream)drawn.set(stream,(drawn.get(stream)??0)+1);
  };

  // The batches of a finished part of the town, while the rest is still being
  // built: send() can then pass them on and the town never lies whole in
  // script memory. Textures and transforms wait for the full pass.
  // The town builder used to make two complete inventories per portion.
  // Count shared streams once, before either pass replaces any attributes.
  // Materials and the remaining models are optional for a batch-only pass.
  function portion(meshes,waits,order){
    const uses=new Map(),drawn=new Map();
    scene.traverse(object=>{
      if(!object.isMesh)return;
      const users=sharers(uses,object.geometry);
      if(!users.length)count(drawn,object.geometry);
      users.push(object);
      if(!waits)return;
      const materials=object.material;
      if(Array.isArray(materials))for(const material of materials)leanMaterial(material,true);
      else if(materials)leanMaterial(materials,true);
    });
    // Material discovery is complete. Encode while this thread prepares
    // vertex streams instead of waiting for the first upload.
    if(waits&&parallel)packAhead();
    if(meshes)for(const {geometry} of meshes){
      if(geometries.has(geometry)||!geometry.userData.batch)continue;
      const users=uses.get(geometry);
      if(users?.length===1)prepare(geometry,users,drawn);
    }
    if(!waits)return;
    for(const [geometry,users] of uses){
      if(geometries.has(geometry)||geometry.userData.batch||users.some(waits))continue;
      if(users.length===1&&users[0].visible)order(users[0]);
      prepare(geometry,users,drawn);
    }
  }

  // Run again after weather or decorations add objects. Everything already
  // seen is skipped.
  lean.send=send;
  lean.wait=last=>packing.size?Promise.all(packing.values()):far?.wait(last);
  lean.approach=far?.approach;
  lean.portion=portion;
  lean.ahead=meshes=>portion(meshes);
  lean.settled=(waits,order)=>portion(null,waits,order);
  return lean;
  function lean(){
    const held=new Set(keep);
    const uses=new Map(),moving=new Set();
    scene.traverse(object=>{
      // A light is aimed by moving its target.
      if(object.isLight&&object.target)moving.add(object.target);
      for(let node=object;node;node=node.parent){
        if(held.has(node)){
          moving.add(object);
          if(object.isMesh)geometries.add(object.geometry);
          return;
        }
      }
      if(object.isMesh)sharers(uses,object.geometry).push(object);
    });
    const drawn=new Map();
    if(own)for(const geometry of uses.keys())count(drawn,geometry);
    for(const [geometry,meshes] of uses){
      if(!geometries.has(geometry))prepare(geometry,meshes,drawn);
    }
    scene.traverse(object=>{
      const materials=object.material;
      if(Array.isArray(materials))materials.forEach(leanMaterial);
      else if(materials)leanMaterial(materials);
      // The town was placed while it was built. Without this every wall and
      // group composes and multiplies its matrix again each frame, because a
      // parent that updates forces all its children to follow. Lights, the
      // car and anything marked as moving keep updating. So does whatever
      // weather, traffic or people add later.
      if(!first||moving.has(object)||object.userData.moves||object.isLight||object.isCamera||
        object.isBone||object.isSkinnedMesh||!object.matrixAutoUpdate)return;
      object.updateMatrix();
      object.matrixAutoUpdate=false;
    });
    if(first){
      scene.updateMatrixWorld(true);
      settle(scene);
    }
    first=false;
    // A source whose textures were all uploaded earlier has no upload to wait for.
    for(const source of pending.splice(0)){
      if(!waiting.get(source).size)discard(source);
    }
  }
}
