import {regional} from './areas.js';

// A sign may share a whole street's trim, or a sapling a grove's foliage.
// Keep just the spans that can bend. Register them before the phone lays
// geometries side by side, then read the finished streams on first upload.
const spans=new WeakMap(),rows=new WeakMap();
export function registerBend(part){
  if(!regional())return;
  const geometry=part.mesh.geometry;
  if(!spans.has(geometry))spans.set(geometry,[]);
  spans.get(geometry).push(part);
}

// Offsets are in corners. Phone normals can have a fourth padding byte
// while positions and the float normals of signs still use three values.
function copySpan(part,attribute,saved,store){
  const step=attribute.itemSize,base=part.mesh.geometry.userData.base??0;
  const first=(base+part.first)*step,offset=part.offset*step,length=(part.end-part.first)*step;
  if(store)saved.set(attribute.array.subarray(first,first+length),offset);
  else attribute.array.set(saved.subarray(offset,offset+length),first);
}

function archive(row,position,normal){
  // A whole row of flexible branches needs no second copy.
  if(row.count<position.count){
    row.saved=new position.array.constructor(row.count*position.itemSize);
    row.normals=new normal.array.constructor(row.count*normal.itemSize);
    for(const part of row.parts){
      copySpan(part,position,row.saved,true);
      copySpan(part,normal,row.normals,true);
    }
  }else rows.delete(position);
  row.parts=null;
}

// A distant row can wait indefinitely for its first upload. Stage the
// moving spans now so a collision can happen before the first drawing.
export function streamBends(geometry){
  const {position,normal}=geometry.attributes,row=rows.get(position);
  if(!row)return false;
  archive(row,position,normal);
  if(!row.saved)return false;
  row.changed=new Map();
  return true;
}

// The compressed row contains the original, complete street. Overlay the
// spans still moving in the staging arrays and any signs already down.
export function restoreBend(geometry,attribute,data){
  const {position}=geometry.attributes,row=rows.get(position);
  const step=attribute.itemSize;
  for(const [part,settled] of row.changed){
    const first=((part.mesh.geometry.userData.base??0)+part.first)*step;
    const source=settled?(attribute===position?row.saved:row.normals):attribute.array;
    const start=settled?part.offset*step:first;
    data.set(source.subarray(start,start+(part.end-part.first)*step),first);
  }
  // The full upload includes pending edits. A moving tree still needs
  // its own staging array after the decoded buffer has been returned.
  attribute.clearUpdateRanges();
  if(!row.active)return data;
  attribute.array.set(data);
  return attribute.array;
}

export function stageBends(geometry){
  const parts=spans.get(geometry);
  if(!parts)return;
  spans.delete(geometry);
  const {position,normal}=geometry.attributes;
  let row=rows.get(position);
  if(!row){
    row={parts:[],count:0,active:0};
    rows.set(position,row);
    for(const attribute of [position,normal]){
      const uploaded=attribute.onUploadCallback;
      attribute.onUpload(function(){
        uploaded.call(this);
        if(row.parts)archive(row,position,normal);
        if(row.saved&&!row.active)this.array=null;
      });
    }
  }
  for(const part of parts){
    part.offset=row.count;
    row.count+=part.end-part.first;
    row.parts.push(part);
  }
}

// Three uploads only the dirty ranges. Restore even the planted feet within
// the range, and keep the staging space until the last moving part settles
// and its final change has actually been sent.
export function beginBend(part){
  const {geometry}=part.mesh,{position,normal}=geometry.attributes;
  const row=rows.get(position);
  if(!row?.saved)return;
  row.active++;
  row.changed?.set(part,false);
  position.array??=new row.saved.constructor(position.count*position.itemSize);
  normal.array??=new row.normals.constructor(normal.count*normal.itemSize);
  copySpan(part,position,row.saved,false);
  copySpan(part,normal,row.normals,false);
}

export function endBend(part,permanent=false){
  const {geometry}=part.mesh,{position,normal}=geometry.attributes;
  const row=rows.get(position);
  if(!row?.saved)return;
  row.active--;
  if(!row.changed)return;
  if(!permanent){
    row.changed.delete(part);
    return;
  }
  // A fallen sign never straightens. Retain its final shape in place of
  // the original without keeping the whole street alive.
  copySpan(part,position,row.saved,true);
  copySpan(part,normal,row.normals,true);
  row.changed.set(part,true);
}
