import {Mesh} from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {rgb,unit} from './mesh.js';

const TAU=Math.PI*2;
const lerp=(a,b,t)=>a+(b-a)*t;
const mix=(a,b,t)=>[lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t)];
const minus=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const normal=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const flat=[0,0,0,0,0,0];

// Round the marked corners of a side-view outline. Points are [z,y,cut].
export function outline(points,steps=4){
  const out=[];
  for(const [i,[z,y,r=0]] of points.entries()){
    const a=points[i-1],b=points[i+1];
    if(!r||!a||!b){out.push([z,y]);continue;}
    const la=Math.hypot(a[0]-z,a[1]-y),lb=Math.hypot(b[0]-z,b[1]-y);
    const ca=Math.min(r,la*.46)/la,cb=Math.min(r,lb*.46)/lb;
    const p=[lerp(z,a[0],ca),lerp(y,a[1],ca)],q=[lerp(z,b[0],cb),lerp(y,b[1],cb)];
    for(let k=0;k<=steps;k++){
      const t=k/steps,u=1-t;
      out.push([u*u*p[0]+2*u*t*z+t*t*q[0],u*u*p[1]+2*u*t*y+t*t*q[1]]);
    }
  }
  return out;
}

// Triangles face the side their smooth normals point to, on either flank.
function tri(batch,kind,a,b,c,color,uv=flat,colors){
  const n=normal(minus(b,a),minus(c,a));
  if(Math.hypot(...n)<1e-9)return;
  const out=dot(n,a.n)+dot(n,b.n)+dot(n,c.n)>=0;
  const points=out?[a,b,c]:[a,c,b];
  const pick=out?[0,1,2]:[0,2,1];
  batch.face(kind,points,color,pick.flatMap(i=>[uv[i*2],uv[i*2+1]]),points.map(p=>p.n),colors&&pick.map(i=>colors[i]));
}

// Lay a grid of f(a,b) over a body surface. Region uv is [u0,v0,u1,v1].
export function patch(batch,kind,f,[a0,a1,na=1],[b0,b1,nb=1],color,uv=[0,0,0,0],shade){
  const rows=[];
  for(let j=0;j<=nb;j++){
    const row=[];
    for(let i=0;i<=na;i++){
      const point=f(lerp(a0,a1,i/na),lerp(b0,b1,j/nb));
      point.uv=[lerp(uv[0],uv[2],i/na),lerp(uv[1],uv[3],j/nb)];
      if(shade)point.ink=rgb(shade(i/na,j/nb));
      row.push(point);
    }
    rows.push(row);
  }
  for(let j=0;j<nb;j++)for(let i=0;i<na;i++){
    const a=rows[j][i],b=rows[j][i+1],c=rows[j+1][i+1],d=rows[j+1][i];
    for(const t of [[a,b,c],[a,c,d]])tri(batch,kind,...t,color,t.flatMap(p=>p.uv),shade&&t.map(p=>p.ink));
  }
}

// A convex outline of surface points, fanned from its first corner.
export function fan(batch,kind,points,color,uvs,inks){
  for(let i=1;i<points.length-1;i++){
    const t=[0,i,i+1];
    tri(batch,kind,...t.map(k=>points[k]),color,uvs?t.flatMap(k=>uvs[k]):flat,inks&&t.map(k=>rgb(inks[k])));
  }
}

// Loft one half body from stations along its side-view outline and mirror it.
// section(station) returns the same number of [x,y] points at every station,
// from the lower outer edge over the roof corner to the centre line.
export function shell({line,arches=[],sill,span=.6,section,bow=()=>0,power=2.6,sideRow=2,sideRows=3}){
  const stations=[];
  for(const [i,[z,top]] of line.entries()){
    const next=line[i+1];
    stations.push({z,top});
    if(!next)continue;
    const count=Math.ceil((next[0]-z)/span);
    for(let k=1;k<count;k++)stations.push({z:lerp(z,next[0],k/count),top:lerp(top,next[1],k/count)});
  }
  const middle=()=>stations.findIndex(st=>st.z>=0);
  function insert(z,arch){
    const mid=middle(),from=z<0?mid:mid-1,step=z<0?-1:1;
    for(let i=from;i>=0&&i<stations.length-1;i+=step){
      const a=stations[i],b=stations[i+1];
      if(b.z-a.z<1e-6||z<a.z-1e-6||z>b.z+1e-6)continue;
      if(Math.abs(z-a.z)<.012)return a.arch=Math.max(a.arch??0,arch);
      if(Math.abs(z-b.z)<.012)return b.arch=Math.max(b.arch??0,arch);
      return stations.splice(i+1,0,{z,top:lerp(a.top,b.top,(z-a.z)/(b.z-a.z)),arch});
    }
  }
  // The bow moves the flank rearwards, so solve for the station under each arch point.
  const under=z=>{let s=z;for(let k=0;k<4;k++)s=z-bow(s);return s;};
  for(const arch of arches){
    const half=Math.sqrt(arch.r**2-(sill-arch.y)**2),start=Math.acos(half/arch.r);
    arch.half=half;
    for(const d of [-half-.09,half+.09])insert(under(arch.z+d),0);
    for(let k=0;k<=arch.steps;k++)insert(under(arch.z-arch.r*Math.cos(lerp(start,Math.PI-start,k/arch.steps))),1);
  }
  const grid=[];
  for(const st of stations){
    const z=st.z+bow(st.z);
    st.floor=sill;st.arch??=0;
    for(const arch of arches)if(Math.abs(z-arch.z)<arch.half+.001){
      st.floor=Math.max(sill,arch.y+Math.sqrt(Math.max(0,arch.r**2-(z-arch.z)**2)));
    }
    // The flank takes the whole bow. Across the end it follows a superellipse,
    // so the corner turns smoothly into the flank.
    const points=section(st),wide=points[sideRows-1][0];
    grid.push(points.map(([x,y],j)=>{
      const t=j<sideRows?1:Math.min(1,x/wide);
      return [x,y,st.z+bow(st.z)*(1-(1-t**power)**(1/power))];
    }));
    st.side=grid.at(-1)[sideRow][2];
  }
  const rows=grid[0].length,mid=middle();
  const away=(i,j,di,dj)=>{
    const from=grid[i][j];
    for(let a=i+di,b=j+dj;a>=0&&a<grid.length&&b>=0&&b<rows;a+=di,b+=dj){
      const d=minus(grid[a][b],from);
      if(Math.hypot(...d)>2e-4)return grid[a][b];
    }
    return from;
  };
  for(let i=0;i<grid.length;i++)for(let j=0;j<rows;j++){
    const du=minus(away(i,j,1,0),away(i,j,-1,0)),dv=minus(away(i,j,0,1),away(i,j,0,-1));
    const n=normal(dv,du);
    if(j===rows-1)n[0]=0;
    grid[i][j].n=Math.hypot(...n)>1e-9?unit(n):[0,1,0];
  }

  function point(s,u,v,off=0){
    const i=Math.max(0,Math.min(grid.length-2,Math.floor(u))),j=Math.max(0,Math.min(rows-2,Math.floor(v)));
    const fu=u-i,fv=v-j;
    const a=grid[i][j],b=grid[i+1][j],c=grid[i+1][j+1],d=grid[i][j+1];
    // Follow the two flat triangles that are drawn, not the curved patch between them.
    const p=fv>=fu?a.map((q,k)=>q+fu*(c[k]-d[k])+fv*(d[k]-q)):a.map((q,k)=>q+fu*(b[k]-q)+fv*(c[k]-b[k]));
    const n=unit(mix(mix(a.n,b.n,fu),mix(d.n,c.n,fu),fv));
    const out=[s*(p[0]+n[0]*off),p[1]+n[1]*off,p[2]+n[2]*off];
    out.n=[s*n[0],n[1],n[2]];
    return out;
  }
  // Search outwards from the cabin so bumper overhangs cannot shadow the roof.
  function along(value,z){
    const front=z<value(mid);
    for(let i=front?mid-1:mid;i>=0&&i<grid.length-1;i+=front?-1:1){
      const a=value(i),b=value(i+1);
      if(b-a>1e-6&&z>=a&&z<=b)return i+(z-a)/(b-a);
    }
    return front?0:grid.length-1;
  }
  function facing(y,front){
    for(let i=front?0:grid.length-2;i>=0&&i<grid.length-1;i+=front?1:-1){
      const a=stations[i].top,b=stations[i+1].top;
      if(Math.abs(b-a)>1e-6&&y>=Math.min(a,b)&&y<=Math.max(a,b))return i+(y-a)/(b-a);
    }
    return front?0:grid.length-1;
  }
  const column=u=>{
    const i=Math.max(0,Math.min(grid.length-2,Math.floor(u)));
    return grid[i].map((p,j)=>mix(p,grid[i+1][j],u-i));
  };
  function height(u,y){
    const c=column(u);
    for(let j=0;j<sideRows-1;j++){
      if(c[j+1][1]-c[j][1]>1e-6&&y<=c[j+1][1])return j+Math.max(0,(y-c[j][1])/(c[j+1][1]-c[j][1]));
    }
    return sideRows-1;
  }
  function across(u,x){
    const c=column(u);
    for(let j=rows-1;j>0;j--){
      if(c[j-1][0]-c[j][0]>1e-6&&x<=c[j-1][0])return j-(x-c[j][0])/(c[j-1][0]-c[j][0]);
    }
    return 0;
  }
  const flank=(s,z,y,off=.006)=>{const u=along(i=>stations[i].side,z);return point(s,u,height(u,y),off);};
  const over=(z,x,off=.006)=>{const u=along(i=>stations[i].z,z);return point(Math.sign(x)||1,u,across(u,Math.abs(x)),off);};
  const end=front=>(y,x,off=.006)=>{const u=facing(y,front);return point(Math.sign(x)||1,u,across(u,Math.abs(x)),off);};

  function skin(batch,kind,color){
    for(const s of [-1,1])for(let i=0;i<grid.length-1;i++)for(let j=0;j<rows-1;j++){
      const a=point(s,i,j),b=point(s,i+1,j),c=point(s,i+1,j+1),d=point(s,i,j+1);
      const ink=color((a[1]+b[1]+c[1]+d[1])/4,(a[2]+b[2]+c[2]+d[2])/4,j,stations[i],stations[i+1]);
      const [finish,tone]=ink.finish?[ink.finish,ink.color]:[kind,ink];
      tri(batch,finish,a,d,c,tone);
      tri(batch,finish,a,c,b,tone);
    }
  }
  // Return each arch lip into a dark housing over the tyre.
  function wells(batch,kind,depth,color,lip=color){
    for(const s of [-1,1])for(let i=0;i<grid.length-1;i++){
      if(Math.max(stations[i].floor,stations[i+1].floor)<=sill)continue;
      const edge=[point(s,i,0),point(s,i+1,0)];
      const ring=(k,inset,drop)=>{
        const p=[edge[k][0]-s*inset,edge[k][1]+drop,edge[k][2]];
        p.n=[0,-1,0];
        return p;
      };
      const arch=arches.find(a=>Math.abs((edge[0][2]+edge[1][2])/2-a.z)<a.r+.1);
      for(const p of edge)p.n=unit([0,arch.y-p[1],arch.z-p[2]]);
      const lipped=[ring(0,.035,0),ring(1,.035,0)],inner=[ring(0,depth,.02),ring(1,depth,.02)];
      for(const p of [...lipped,...inner])p.n=unit([0,arch.y-p[1],arch.z-p[2]]);
      for(const [a,b,ink] of [[edge,lipped,lip],[lipped,inner,color]]){
        tri(batch,kind,a[0],a[1],b[1],ink);
        tri(batch,kind,a[0],b[1],b[0],ink);
      }
    }
  }
  // A shut line or trim strip drawn across one flank.
  function seam(batch,kind,s,[z0,y0],[z1,y1],color,width=.012,steps=1){
    const length=Math.hypot(z1-z0,y1-y0),d=[(z1-z0)/length,(y1-y0)/length];
    patch(batch,kind,(a,b)=>flank(s,z0+d[0]*b-d[1]*a,y0+d[1]*b+d[0]*a,.004),[-width/2,width/2],[0,length,steps],color);
  }
  // A four-cornered [z,y] panel on one flank, split finely enough to stay on it.
  function pane(batch,kind,s,[a,b,c,d],off,color,steps=[3,2],shade){
    const at=(u,v)=>flank(s,lerp(lerp(a[0],b[0],u),lerp(d[0],c[0],u),v),lerp(lerp(a[1],b[1],u),lerp(d[1],c[1],u),v),off);
    patch(batch,kind,at,[0,1,steps[0]],[0,1,steps[1]],color,undefined,shade);
  }
  return {stations,skin,wells,seam,pane,point,flank,over,nose:end(true),tail:end(false)};
}

// Revolve a [offset,radius,colour] profile about a transverse axle. Offsets
// grow towards the outer face, which points along s.
export function lathe(batch,kind,[x,y,z],s,profile,sides=20,hard=false){
  const edges=[];
  for(let k=0;k<profile.length-1;k++){
    const d=[profile[k+1][0]-profile[k][0],profile[k+1][1]-profile[k][1]],l=Math.hypot(...d)||1;
    edges.push([-d[1]/l,d[0]/l]);
  }
  for(let k=0;k<profile.length-1;k++){
    const ends=[0,1].map(e=>{
      const other=edges[k-1+2*e];
      const n=hard||!other?edges[k]:unit([edges[k][0]+other[0],edges[k][1]+other[1],0]);
      return [profile[k+e],n];
    });
    const ring=i=>ends.map(([[o,r],n])=>{
      const a=TAU*i/sides,c=Math.cos(a),q=Math.sin(a);
      const p=[x+s*o,y+r*c,z+r*q];
      p.n=[s*n[0],n[1]*c,n[1]*q];
      return p;
    });
    for(let i=0;i<sides;i++){
      const [a,b]=ring(i),[d,c]=ring(i+1);
      tri(batch,kind,a,b,c,profile[k][2]);
      tri(batch,kind,a,c,d,profile[k][2]);
    }
  }
}

// A rounded block: power 2 is an ellipsoid, higher powers square it off.
export function pod(batch,kind,[x,y,z],[w,h,d],color,power=4,around=10,up=5,shade){
  const curve=t=>Math.sign(t)*Math.abs(t)**(2/power);
  const at=(i,j)=>{
    const a=TAU*i/around,b=Math.PI*(j/up-.5);
    const e=[curve(Math.cos(b)*Math.cos(a)),curve(Math.sin(b)),curve(Math.cos(b)*Math.sin(a))];
    const p=[x+e[0]*w/2,y+e[1]*h/2,z+e[2]*d/2];
    p.n=unit([Math.sign(e[0])*Math.abs(e[0])**(power-1)/w,Math.sign(e[1])*Math.abs(e[1])**(power-1)/h,
      Math.sign(e[2])*Math.abs(e[2])**(power-1)/d]);
    p.e=e;
    return p;
  };
  for(let i=0;i<around;i++)for(let j=0;j<up;j++){
    const q=[at(i,j),at(i+1,j),at(i+1,j+1),at(i,j+1)];
    const inks=shade&&q.map(p=>rgb(shade(p.e)));
    for(const t of [[0,1,2],[0,2,3]])tri(batch,kind,...t.map(k=>q[k]),color,flat,inks&&t.map(k=>inks[k]));
  }
}

// Push a convex outline away from its centre by a fixed margin.
export function grow(points,margin){
  const c=[0,1].map(k=>points.reduce((sum,p)=>sum+p[k],0)/points.length);
  return points.map(p=>[p[0]+Math.sign(p[0]-c[0])*margin,p[1]+Math.sign(p[1]-c[1])*margin]);
}

// Atlas rectangle [x,y,w,h] in pixels as the [u0,v0,u1,v1] a patch expects.
export function region([width,height],[x,y,w,h],flip=false){
  const u=[(x+1)/width,(x+w-1)/width];
  return [u[+flip],1-(y+h-1)/height,u[1-flip],1-(y+1)/height];
}

// Collapse a finished batch to one mesh per material. Plain panels share the
// atlas with the lettering by sampling its white corner.
export function assemble(root,group,white){
  const meshes=group.children;
  for(const mesh of meshes)if(mesh.name.startsWith('solid ')){
    const uv=mesh.geometry.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setXY(i,white[0],white[1]);
  }
  for(const material of new Set(meshes.map(mesh=>mesh.material))){
    const parts=meshes.filter(mesh=>mesh.material===material).map(mesh=>mesh.geometry);
    const mesh=new Mesh(parts.length>1?mergeGeometries(parts,false):parts[0],material);
    mesh.receiveShadow=true;
    if(parts.length>1)parts.forEach(part=>part.dispose());
    root.add(mesh);
  }
}
