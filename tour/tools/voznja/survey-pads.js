// Group the surveyed building footprints by tile. Level a plot to its sill,
// blending nearby terraces in the space between neighbouring houses.
export function plotIndex(rectangles){
  const cells=new Map(),cell=(x,z)=>Math.floor(x/32)+128*Math.floor(z/32);
  for(const [x,z,yaw,w,d,y] of rectangles){
    const c=Math.cos(yaw),s=Math.sin(yaw);
    const a=(Math.abs(c)*w+Math.abs(s)*d)/2+12,h=(Math.abs(s)*w+Math.abs(c)*d)/2+12;
    const pad={x,z,c,s,u:w/2,v:d/2,y};
    for(let i=Math.floor((x-a)/32);i<=Math.floor((x+a)/32);i++)
      for(let j=Math.floor((z-h)/32);j<=Math.floor((z+h)/32);j++){
        const key=i+128*j;
        if(!cells.has(key))cells.set(key,[]);
        cells.get(key).push(pad);
      }
  }
  function offset(p,x,z){
    return Math.max(Math.abs(x*p.c-z*p.s)-p.u,Math.abs(x*p.s+z*p.c)-p.v);
  }
  function near(x,z,padding=2){
    const nearby=cells.get(cell(x,z));
    if(nearby)for(const p of nearby)if(offset(p,x-p.x,z-p.z)<padding)return true;
    return false;
  }
  function grade(x,z,height){
    const nearby=cells.get(cell(x,z));
    if(!nearby)return height;
    let weight=0,total=0,strength=0;
    for(const p of nearby){
      if(p.y===undefined)continue;
      const d=offset(p,x-p.x,z-p.z);
      if(d<=0)return p.y;
      if(d>=9)continue;
      const t=Math.min(1,(9-d)/8.45),w=t*t*(3-2*t);
      const k=w/(.15+d*d);
      total+=p.y*k;
      weight+=k;
      strength=Math.max(strength,w);
    }
    return weight?height+strength*(total/weight-height):height;
  }
  return {near,grade};
}
