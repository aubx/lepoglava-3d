// The survey measures a road every 5 to 25 m. Joined with straight lines,
// those stations show as corners in the asphalt, kerbs and centre line.
// Replace each corner with an arc tangent to both sides. The ribbons are cut
// every 3.3 m anyway, so the arcs add few triangles.
const sources=new WeakMap();
const slightest=2.5*Math.PI/180,sharpest=40*Math.PI/180,step=3*Math.PI/180;
const depth=.4;   // the most an arc cuts off its corner, in metres

function corner([a,b],[x,z],[c,d]){
  const before=Math.hypot(x-a,z-b),after=Math.hypot(c-x,d-z);
  const ux=(x-a)/before,uz=(z-b)/before,vx=(c-x)/after,vz=(d-z)/after;
  const turn=Math.atan2(ux*vz-uz*vx,ux*vx+uz*vz),half=Math.tan(Math.abs(turn)/2);
  return {before,after,ux,uz,vx,vz,turn,half,reach:Math.min(before/2,after/2,2*depth/half)};
}

// Stations in keep stay exactly where another road starts.
export function curved(raw,keep=[]){
  const round=raw.map((p,i)=>{
    if(!i||i===raw.length-1||keep.some(([u,v])=>u===p[0]&&v===p[1]))return false;
    const turn=Math.abs(corner(raw[i-1],p,raw[i+1]).turn);
    return turn>=slightest&&turn<=sharpest;
  });
  // The stations lie on the road, so an arc inside every corner would pull
  // the whole bend inwards. Move the corner out by half of what it loses.
  const apex=raw.map((p,i)=>{
    if(!round[i])return p;
    const {ux,uz,vx,vz,half,reach}=corner(raw[i-1],p,raw[i+1]);
    const nx=ux-vx,nz=uz-vz,out=reach*half/4/Math.hypot(nx,nz);
    return [p[0]+nx*out,p[1]+nz*out];
  });
  const points=[raw[0]],at=[0];
  for(let i=1;i<raw.length-1;i++){
    if(!round[i]){points.push(raw[i]);at.push(i);continue;}
    const [x,z]=apex[i],{before,after,ux,uz,turn,half,reach}=corner(apex[i-1],apex[i],apex[i+1]);
    const radius=reach/half*Math.sign(turn),count=2*Math.max(1,Math.ceil(Math.abs(turn)/step/2));
    for(let k=0;k<=count;k++){
      const angle=turn*k/count,s=radius*Math.sin(angle),r=radius*(1-Math.cos(angle));
      const p=[x-ux*reach+ux*s-uz*r,z-uz*reach+uz*s+ux*r],last=points.at(-1);
      if(2*k!==count&&Math.hypot(p[0]-last[0],p[1]-last[1])<.05)continue;
      const u=2*k/count-1;
      points.push(p);
      at.push(i+u*reach/(u<0?before:after));
    }
  }
  points.push(raw.at(-1));at.push(raw.length-1);
  sources.set(points,{at,count:raw.length});
  return points;
}

// Survey heights carried on to the arcs of a curved road.
export function curvedHeights(points,heights){
  const source=sources.get(points);
  if(!source||heights.length!==source.count)return heights;
  return source.at.map(t=>{
    const i=Math.min(heights.length-2,Math.floor(t));
    return heights[i]+(heights[i+1]-heights[i])*(t-i);
  });
}

// The stretch between two survey stations, counted before the arcs.
export function stretch(points,from,to){
  const at=sources.get(points)?.at;
  return at?points.filter((_,i)=>at[i]>=from&&at[i]<=to):points.slice(from,to+1);
}

// Where a survey station went in the curved list, and its distance along an
// alignment of these points.
export const surveyIndex=(points,index)=>index&&stretch(points,0,index).length-1;
export const surveyStation=(points,road,index)=>road.stations[surveyIndex(points,index)];
