// Counts what a page has asked the graphics card to hold: buffers, textures
// and render buffers, in number and megabytes. A phone's browser ends a page
// by its memory and gives the page no figure of its own, so the launch trail
// records these beside each step. Texture sizes are estimates: the bytes a
// texel of its format takes on the phone's graphics card, where three bytes
// are held as four and an ASTC block of sixteen texels takes sixteen, and a
// third more with mipmaps. The last figure is what Safari's graphics
// layer adds unasked: on Metal a vertex stream whose step or offset is not a
// multiple of four bytes is copied into one that is, from that offset to the
// end of its buffer, when it is first drawn, and both copies stay.
export function gauge(gl,metal){
  const sums={b:[0,0],t:[0,0],r:[0,0],v:[0,0]},copied=new WeakMap(),
    width={[gl.BYTE]:1,[gl.UNSIGNED_BYTE]:1,[gl.SHORT]:2,[gl.UNSIGNED_SHORT]:2,[gl.HALF_FLOAT]:2},sizes=new WeakMap(),bound={bindBuffer:{},bindTexture:{},bindRenderbuffer:{}};
  const set=(kind,object,bytes)=>{
    if(!object)return;
    const sum=sums[kind],before=sizes.get(object);
    if(before===undefined)sum[0]++;
    sum[1]+=bytes-(before??0);
    sizes.set(object,bytes);
  };
  const drop=(kind,object)=>{
    const before=sizes.get(object);
    if(before===undefined)return;
    sums[kind][0]--;
    sums[kind][1]-=before;
    sizes.delete(object);
  };
  const wrap=(name,after)=>{
    const original=gl[name];
    if(typeof original!=='function')return;
    gl[name]=function(...args){
      const result=original.apply(gl,args);
      try{after(...args);}catch{}
      return result;
    };
  };
  // Bytes a texel by internal format. Anything not named takes four.
  const texel={0x8229:1,0x822B:2,0x822D:2,0x822F:4,0x881A:8,0x881B:8,0x8814:16,0x8815:16,0x8230:8,0x81A5:2,0x8D62:2,0x8056:2,0x8057:2,
    0x93B0:1,0x93D0:1,0x1909:1,0x1906:1,0x190A:2};
  const each=format=>texel[format]??4;
  const face=target=>target>=gl.TEXTURE_CUBE_MAP_POSITIVE_X&&target<=gl.TEXTURE_CUBE_MAP_NEGATIVE_Z?gl.TEXTURE_CUBE_MAP:target;
  // Binding happens for every drawing, so these three stay as thin as they can.
  for(const name of ['bindBuffer','bindTexture','bindRenderbuffer']){
    const original=gl[name],held=bound[name];
    gl[name]=function(target,object){
      held[target]=object;
      return original.call(gl,target,object);
    };
  }
  wrap('bufferData',(target,data)=>set('b',bound.bindBuffer[target],typeof data==='number'?data:data?.byteLength??0));
  wrap('deleteBuffer',buffer=>drop('b',buffer));
  if(metal)wrap('vertexAttribPointer',(index,size,type,normalized,stride,offset)=>{
    const item=size*(width[type]??4),step=stride||item;
    if(!(step%4)&&!(offset%4))return;
    const buffer=bound.bindBuffer[gl.ARRAY_BUFFER],bytes=sizes.get(buffer);
    if(!bytes)return;
    let seen=copied.get(buffer);
    if(!seen)copied.set(buffer,seen=new Set());
    const key=type+' '+size+' '+step+' '+offset;
    if(seen.has(key))return;
    seen.add(key);
    sums.v[0]++;
    sums.v[1]+=Math.ceil((bytes-offset)/step)*Math.ceil(item/4)*4;
  });
  wrap('texStorage2D',(target,levels,format,width,height)=>
    set('t',bound.bindTexture[target],width*height*each(format)*(levels>1?4/3:1)*(target===gl.TEXTURE_CUBE_MAP?6:1)));
  wrap('texStorage3D',(target,levels,format,width,height,depth)=>
    set('t',bound.bindTexture[target],width*height*depth*each(format)*(levels>1?4/3:1)));
  wrap('texImage2D',(target,level,format,...rest)=>{
    if(level)return;
    const texture=bound.bindTexture[face(target)],source=rest.length<=3?rest[2]:null;
    const width=source?source.width??source.videoWidth??0:rest[0],height=source?source.height??source.videoHeight??0:rest[1];
    const bytes=width*height*each(format);
    // The six faces of a cube arrive one by one.
    set('t',texture,face(target)===target?bytes:(target===gl.TEXTURE_CUBE_MAP_POSITIVE_X?0:sizes.get(texture)??0)+bytes);
  });
  wrap('compressedTexImage2D',(target,level,format,width,height)=>{
    if(!level)set('t',bound.bindTexture[target],width*height*each(format));
  });
  wrap('deleteTexture',texture=>drop('t',texture));
  wrap('renderbufferStorage',(target,format,width,height)=>set('r',bound.bindRenderbuffer[target],width*height*4));
  wrap('renderbufferStorageMultisample',(target,samples,format,width,height)=>
    set('r',bound.bindRenderbuffer[target],width*height*4*Math.max(1,samples)));
  wrap('deleteRenderbuffer',buffer=>drop('r',buffer));
  const megabytes=bytes=>Math.round(bytes/1048576);
  return {
    trail:()=>`b${sums.b[0]}/${megabytes(sums.b[1])} t${sums.t[0]}/${megabytes(sums.t[1])} r${sums.r[0]}/${megabytes(sums.r[1])} v${sums.v[0]}/${megabytes(sums.v[1])} c${gl.drawingBufferWidth}x${gl.drawingBufferHeight}`,
    bytes:()=>sums.b[1]+sums.t[1]+sums.r[1]+sums.v[1]
  };
}
