// The full grid is only used to accumulate normals. Visit the triangles
// in the same order as Three, without building a second index of the whole
// town. terrainDetail writes the actual draw indices directly into tiles.
export function gridNormals(pos,width){
  const n=new Float32Array(pos.length),stride=width*3;
  function add(i,x,y,z){n[i]+=x;n[i+1]+=y;n[i+2]+=z;}
  for(let row=0;row<pos.length-stride;row+=stride)for(let a=row;a<row+stride-3;a+=3){
    const b=a+stride,c=a+3,d=b+3;
    const dx=pos[c]-pos[a],dz=pos[b+2]-pos[a+2],y=dx*dz;
    const ab=pos[a+1]-pos[b+1],cb=pos[c+1]-pos[b+1],db=pos[d+1]-pos[b+1];
    // Triangles (a,b,c) and (c,b,d), each with its origin at b.
    const x1=cb*(-dz)-(-dz)*ab,z1=dx*ab;
    add(a,x1,y,z1);add(b,x1,y,z1);add(c,x1,y,z1);
    const x2=db*(-dz),z2=dx*cb-db*dx;
    add(c,x2,y,z2);add(b,x2,y,z2);add(d,x2,y,z2);
  }
  for(let i=0;i<n.length;i+=3){
    const x=n[i],y=n[i+1],z=n[i+2],scale=1/(Math.sqrt(x*x+y*y+z*z)||1);
    n[i]=x*scale;n[i+1]=y*scale;n[i+2]=z*scale;
  }
  return n;
}

// Grid line at or before a coordinate, -1 outside the grid.
function cellOf(axis,value){
  let lo=0,hi=axis.length-1;
  if(value<axis[0]||value>axis[hi])return -1;
  while(hi-lo>1){
    const mid=(lo+hi)>>1;
    if(axis[mid]<=value)lo=mid;
    else hi=mid;
  }
  return lo;
}

// This part of terrainDetail needs only numeric data. Preserve the same
// triangle order on the main thread and in the startup worker.
export function terrainBlocks(pos,xs,zs,keepDetail,roads,IndexArray){
  const length=xs.length,crossed=new Map(),blocks=[];
  for(let k=0;k<roads.length;k+=3){
    const x=roads[k],z=roads[k+1],y=roads[k+2];
    const i=cellOf(xs,x),j=cellOf(zs,z);
    if(i<0||j<0||i>length-2||j>zs.length-2)continue;
    const key=Math.floor(j/24)*length+Math.floor(i/24);
    if(!crossed.has(key))crossed.set(key,[]);
    crossed.get(key).push([x,z,y,i%24,j%24]);
  }
  // Whether the triangles drawn for a lighter cell rise above the road.
  function covers(road,triangles){
    for(let k=0;k<triangles.length;k+=3){
      const a=triangles[k],b=triangles[k+1],c=triangles[k+2];
      const ax=pos[3*a],az=pos[3*a+2],bx=pos[3*b],bz=pos[3*b+2],cx=pos[3*c],cz=pos[3*c+2];
      const area=(bz-cz)*(ax-cx)+(cx-bx)*(az-cz);
      for(const [x,z,y] of road){
        const p=((bz-cz)*(x-cx)+(cx-bx)*(z-cz))/area,q=((cz-az)*(x-cx)+(ax-cx)*(z-cz))/area,r=1-p-q;
        if(p>-1e-6&&q>-1e-6&&r>-1e-6&&p*pos[3*a+1]+q*pos[3*b+1]+r*pos[3*c+1]>y-.03)return true;
      }
    }
    return false;
  }
  function indices(x0,z0,x1,z1,step){
    if(step===1)return grid(x0,z0,x1,z1,step);
    const road=crossed.get(Math.floor(z0/24)*length+Math.floor(x0/24));
    const dense=new Set();
    const roadCells=new Map();
    // Bin once in the same grid as dense. A road may be tested repeatedly
    // as adjacent cells change their triangulation.
    if(road)for(const sample of road){
      const x=x0+Math.floor(sample[3]/step)*step,z=z0+Math.floor(sample[4]/step)*step;
      const key=z*length+x;
      if(!roadCells.has(key))roadCells.set(key,[]);
      roadCells.get(key).push(sample);
    }
    // A cell beside a dense one splits its shared edge, which moves its
    // surface a little, so look again until nothing changes.
    for(let found=Boolean(road);found;){
      found=false;
      for(let z=z0;z<z1;z+=step)for(let x=x0;x<x1;x+=step){
        const key=z*length+x;
        if(dense.has(key))continue;
        const inside=roadCells.get(key);
        if(inside?.length&&covers(inside,grid(x0,z0,x1,z1,step,dense,key))){dense.add(key);found=true;}
      }
    }
    return grid(x0,z0,x1,z1,step,dense);
  }
  function grid(x0,z0,x1,z1,step,dense,only){
    const result=[];
    for(let z=z0;z<z1;z+=step)for(let x=x0;x<x1;x+=step){
      if(only!==undefined&&only!==z*length+x)continue;
      const u=Math.min(x+step,x1),v=Math.min(z+step,z1);
      const a=z*length+x,b=v*length+x,c=v*length+u,d=z*length+u;
      const fine=(i,j)=>Boolean(dense?.has(j*length+i));
      const west=x===x0||fine(x-step,z),south=v===z1||fine(x,z+step);
      const east=u===x1||fine(x+step,z),north=z===z0||fine(x,z-step);
      if(step===1||!(west||south||east||north||fine(x,z))) {
        result.push(a,b,d,d,b,c);
        continue;
      }
      const mid=((z+v)>>1)*length+((x+u)>>1);
      // The final partial cell can be a single column or row.
      if(u-x===1||v-z===1||fine(x,z)){
        for(let j=z;j<v;j++)for(let i=x;i<u;i++){
          const k=j*length+i;
          result.push(k,k+length,k+1,k+1,k+length,k+length+1);
        }
        continue;
      }
      function fan(first,last,stride) {
        for(let k=first;k!==last;k+=stride)result.push(k,k+stride,mid);
      }
      fan(a,b,west?length:b-a);
      fan(b,c,south?1:c-b);
      fan(c,d,east?-length:d-c);
      fan(d,a,north?-1:a-d);
    }
    return result;
  }
  for(let z=0;z<zs.length-1;z+=24)for(let x=0;x<length-1;x+=24) {
    const end=Math.min(x+24,length-1),bottom=Math.min(z+24,zs.length-1);
    const west=xs[x],east=xs[end],north=zs[z],south=zs[bottom];
    const protectedCut=keepDetail.some(([left,right,top,base])=>east>=left&&west<=right&&south>=top&&north<=base);
    const simplify=!protectedCut&&end-x===24&&bottom-z===24&&east-west<131&&south-north<131;
    const build=step=>new IndexArray(indices(x,z,end,bottom,step));
    const full=simplify?null:build(1);
    const medium=full??build(3);
    const coarse=full??build(8);
    blocks.push({west,east,north,south,x,z,end,bottom,options:[full,medium,coarse],tier:0});
  }
  return blocks;
}
