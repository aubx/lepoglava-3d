// Both terrain samplers clip each triangle by its first vertex.
export const contactEast=1464,contactSouth=2404;
export function withinTerrainContact(x,z){
  return x>=-285&&x<=contactEast&&z>=-260&&z<=contactSouth;
}

function cell(axis,value) {
  let lo=0,hi=axis.length-1;
  while(hi-lo>1){
    const mid=(lo+hi)>>1;
    if(axis[mid]<=value)lo=mid;
    else hi=mid;
  }
  return lo;
}

// The axes already supply x and z. A phone returns the vertex stream
// after upload, so let contact keep just the original float heights.
export function terrainContact(xs,zs,positions,heightsOnly=false) {
  const xAxis=Float32Array.from(xs),zAxis=Float32Array.from(zs);
  const width=xAxis.length;
  const stride=heightsOnly?1:3,offset=heightsOnly?0:1;
  if(heightsOnly){
    const heights=new Float32Array(width*zAxis.length);
    for(let i=0;i<heights.length;i++)heights[i]=positions[i*3+1];
    positions=heights;
  }
  return (x,z)=>{
    if(x<xAxis[0]||x>xAxis.at(-1)||z<zAxis[0]||z>zAxis.at(-1))return -Infinity;
    const column=cell(xAxis,x),row=cell(zAxis,z);
    const left=xAxis[column],right=xAxis[column+1],top=zAxis[row],bottom=zAxis[row+1];
    const u=(x-left)/(right-left),v=(z-top)/(bottom-top);
    const topLeft=(row*width+column)*stride+offset;
    const topRight=topLeft+stride,bottomLeft=topLeft+width*stride,bottomRight=bottomLeft+stride;
    const upper=u+v<=1;
    const startX=upper?left:right;
    if(!withinTerrainContact(startX,top))return -Infinity;
    const yRight=positions[topRight],yLeft=positions[bottomLeft];
    return upper
      ?positions[topLeft]*(1-u-v)+yRight*u+yLeft*v
      :positions[bottomRight]*(u+v-1)+yRight*(1-v)+yLeft*(1-u);
  };
}
