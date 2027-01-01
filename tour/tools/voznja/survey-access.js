// Look up the edge and interpolated road level of a short branch from
// its centreline, in the same east, south, height triples as the survey.
export function accessIndex(roads){
  const grid=new Map(),cell=x=>Math.floor(x/32),key=(i,j)=>i+j*256;
  for(const {points,width} of roads)for(let k=1;k<points.length;k++){
    const [x,z,y]=points[k-1],[a,b,c]=points[k],dx=a-x,dz=b-z;
    const segment={x,z,y,dx,dz,dy:c-y,inv:1/(dx*dx+dz*dz),width};
    for(let i=cell(Math.min(x,a)-14);i<=cell(Math.max(x,a)+14);i++)
      for(let j=cell(Math.min(z,b)-14);j<=cell(Math.max(z,b)+14);j++){
        const n=key(i,j);
        if(!grid.has(n))grid.set(n,[]);
        grid.get(n).push(segment);
      }
  }
  return (x,z)=>{
    const list=grid.get(key(cell(x),cell(z)));
    if(!list)return;
    let best=14*14,found;
    for(const p of list){
      const u=x-p.x,v=z-p.z;
      const t=Math.max(0,Math.min(1,(p.dx*u+p.dz*v)*p.inv));
      const d=(u-t*p.dx)**2+(v-t*p.dz)**2;
      if(d>=best)continue;
      best=d;
      found={distance:Math.sqrt(d)-p.width,y:p.y+p.dy*t};
    }
    return found;
  };
}
