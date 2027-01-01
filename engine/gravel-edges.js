import {overlapsRoad} from '../src/tree-clearance.js';

// Ordinary gravel uses world XZ. The shader can recover those coordinates,
// leaving two floats for four 11-bit distances in centimetres. Keep all four
// sides independent: a small pad can have every corner on its perimeter.
// Reserved UV range for road ribbons.
export const sealOrigin=-7168;
export const gravelTag=2048*2048;
const cell=(u,v)=>u+v*8192;
const key=(x,z)=>Math.round(x*1000)+Math.round(z*1000)*33554432;

// Read the original face fans before welding. Neighbourhood boundaries
// and piece breaks aren't gravel edges, so index the whole batch together.
export function gravelEdges(buckets,materials,ground){
  const grid=new Map(),plain=[],rim=new Map();
  for(const {kind,pieces} of buckets.values()){
    if(kind!=='asphalt gravel'&&(!/gravel/i.test(kind)||!materials[kind]?.defines?.TOWN_GRAVEL))continue;
    for(const {index,indices,pos,normal,uv} of pieces){
      for(let j=0;j<indices;){
        const base=index[j];
        let count=2;
        do{count++;j+=3;}while(j<indices&&index[j]===base);
        const first=base-index[0];
        // The long southern ribbons already carry their own finish.
        if(Math.abs(normal[first*3+1])<.75||Math.abs(uv[first*2]-sealOrigin)<12)continue;
        let x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity,world=true;
        const points=[];
        for(let i=first;i<first+count;i++){
          const x=pos[i*3],z=pos[i*3+2];
          if(uv[i*2]!==x||uv[i*2+1]!==z)world=false;
          x0=Math.min(x,x0);x1=Math.max(x,x1);
          z0=Math.min(z,z0);z1=Math.max(z,z1);
          points.push({x,z,id:key(x,z)});
        }
        for(let v=Math.floor((z0-.03)/4);v<=Math.floor((z1+.03)/4);v++)
          for(let u=Math.floor((x0-.03)/4);u<=Math.floor((x1+.03)/4);u++){
            const id=cell(u,v);
            if(!grid.has(id))grid.set(id,[]);
            grid.get(id).push(points);
          }
        if(world&&count<=4)plain.push({points,uv,first,side:Math.sign(normal[first*3+1]),edges:[]});
      }
    }
  }
  if(!plain.length)return;
  // Off the mapped roads a yard can meet an asphalt apron, walk or slab.
  // Only keep paving in cells that contain gravel. Hard joins stay opaque.
  for(const {kind,pieces} of buckets.values()){
    if(kind!=='asphalt'&&kind!=='pavers')continue;
    for(const {index,indices,pos,normal} of pieces){
      for(let j=0;j<indices;j+=3){
        const i=(index[j]-index[0])*3,k=(index[j+1]-index[0])*3,l=(index[j+2]-index[0])*3;
        if(Math.abs(normal[i+1])<.75)continue;
        const x=pos[i],z=pos[i+2],a=pos[k],b=pos[k+2],c=pos[l],d=pos[l+2];
        let triangle;
        for(let v=Math.floor(Math.min(z,b,d)/4);v<=Math.floor(Math.max(z,b,d)/4);v++)
          for(let u=Math.floor(Math.min(x,a,c)/4);u<=Math.floor(Math.max(x,a,c)/4);u++){
            const stack=grid.get(cell(u,v));
            if(stack)stack.push(triangle??=[{x,z},{x:a,z:b},{x:c,z:d}]);
          }
      }
    }
  }
  // Sample just outside each side. This also catches a long edge meeting
  // several shorter ones, and the overlap where a path ends in a yard.
  function covered(x,z,own){
    for(const ring of grid.get(cell(Math.floor(x/4),Math.floor(z/4)))??[]){
      if(ring===own)continue;
      let inside=false,a=ring.at(-1);
      for(const b of ring){
        if((a.z>z)!==(b.z>z)&&x<a.x+(b.x-a.x)*(z-a.z)/(b.z-a.z))inside=!inside;
        a=b;
      }
      if(inside)return true;
    }
    return overlapsRoad(x,z,.025)||(ground&&!ground(x,z).soft);
  }
  for(const {points,side,edges} of plain){
    let a=points.at(-1);
    for(const b of points){
      const u=b.x-a.x,v=b.z-a.z,length=Math.hypot(u,v);
      const n=.025*side/length;
      if(length>.005&&!covered((a.x+b.x)/2-v*n,(a.z+b.z)/2+u*n,points)){
        const line={a,b,u,v,length};
        edges.push(line);
        rim.set(a.id,line);rim.set(b.id,line);
      }
      a=b;
    }
  }
  function distance(p,line){
    if(!line)return 2047;
    const {a,u,v,length}=line,x=p.x-a.x,z=p.z-a.z;
    const t=Math.max(0,Math.min(1,(x*u+z*v)/(length*length)));
    return Math.min(2047,Math.round(100*Math.hypot(x-u*t,z-v*t)));
  }
  for(const {points,uv,first,edges} of plain){
    // Continue the fade around a corner into triangles which only touch
    // the boundary at one vertex. Never interpolate across a shared diagonal.
    for(const p of points){
      const line=rim.get(p.id);
      if(line&&!edges.some(e=>e.a.id===p.id||e.b.id===p.id))edges.push(line);
    }
    if(!edges.length)continue;
    for(let i=0;i<points.length;i++){
      const p=points[i];
      uv[(first+i)*2]=distance(p,edges[0])+2048*distance(p,edges[1]);
      uv[(first+i)*2+1]=gravelTag+distance(p,edges[2])+2048*distance(p,edges[3]);
    }
  }
}
