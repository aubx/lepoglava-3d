import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';

const {PI, sin, cos} = Math;
const V = p=>new T.Vector3(...p);
export const lerp=(a,b,t)=>a+(b-a)*t;
export const blend=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t));
export const ends=[-1,1];

// Interpolate the station ordinates of a coachwork section, keeping the tangent
// continuous even where the longitudinal stations aren't evenly spaced.
export function profile(stations,at) {
  const end=stations.length-1;
  if(at<=stations[0][0])return stations[0].slice(1);
  if(at>=stations[end][0])return stations[end].slice(1);
  const i=stations.findIndex(row=>row[0]>at)-1;
  const a=stations[Math.max(i-1,0)],b=stations[i],c=stations[i+1],d=stations[Math.min(end,i+2)];
  const span=c[0]-b[0],t=(at-b[0])/span;
  return b.slice(1).map((v,n)=>{
    const j=n+1;
    const left=(c[j]-a[j])*span/(c[0]-a[0]);
    const right=(d[j]-b[j])*span/(d[0]-b[0]);
    return lerp(v,c[j],t*t*(3-2*t))+t*(1-t)*((1-t)*left-t*right);
  });
}

export function paintCanvas(width,height,paint){
  const canvas=document.createElement('canvas');
  canvas.width=width; canvas.height=height;
  paint(canvas.getContext('2d'),width,height);
  const texture=new T.CanvasTexture(canvas);
  texture.colorSpace=T.SRGBColorSpace;
  texture.anisotropy=4;
  return texture;
}

export function piece(parent,g,material,x,y,z,rotation=[0,0,0]) {
  const part=new T.Mesh(g,material);
  part.position.set(x,y,z);
  part.rotation.set(...rotation);
  parent.add(part);
  return part;
}

// Keep vertex normals at curved joints. All fittings of one material on a
// rigid body share one draw, including the individual spokes and louvres.
export class Coachwork {
  constructor(parent,compact=false){
    this.parent=parent;
    this.compact=compact;
    this.lift=0;
    this.buffers=new Map();
  }
  add(m,g,at,rotation) {
    if(rotation)g.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(...rotation)));
    if(at)g.translate(...at);
    // Trim built from the floor up rises with the floor.
    if(this.lift)g.translate(0,this.lift,0);
    if(!this.buffers.has(m))this.buffers.set(m,{p:[],n:[],uv:[],i:[]});
    const buffer=this.buffers.get(m);
    const {p,n,uv,i}=buffer;
    const offset=p.length/3, a=g.attributes;
    if(this.damagePart){
      const ranges=buffer.damageParts??=[];
      const end=offset+a.position.count, last=ranges.at(-1);
      if(last?.part===this.damagePart&&last.end===offset)last.end=end;
      else ranges.push({part:this.damagePart,start:offset,end});
    }
    for(let k=0;k<a.position.count;k++){
      p.push(a.position.getX(k),a.position.getY(k),a.position.getZ(k));
      n.push(a.normal.getX(k),a.normal.getY(k),a.normal.getZ(k));
      uv.push(a.uv?.getX(k)??0,a.uv?.getY(k)??0);
    }
    const count=g.index?.count??a.position.count;
    for(let k=0;k<count;k++)i.push(offset+(g.index?.getX(k)??k));
    g.dispose();
  }
  box(m,at,size,r=0,rotation) {
    // Keep the bevels on the larger fittings.
    const rounded=r>0&&(!this.compact||r>=.004);
    const g=rounded?new RoundedBoxGeometry(...size,this.compact?1:2,r):new T.BoxGeometry(...size);
    this.add(m,g,at,rotation);
  }
  oval(m,at,size,rotation,segments=22) {
    const largest=Math.max(...size);
    const width=this.compact?Math.min(segments,largest>=.08?24:largest>=.03?16:10):segments;
    this.add(m,new T.SphereGeometry(1,width,Math.ceil(width*.55)).scale(...size),at,rotation);
  }
  ring(m,at,r,d,rotation,segments=40) {
    const width=this.compact&&segments===40?(r<.07?24:32):segments;
    const profile=this.compact?(d>=.008?6:4):8;
    this.add(m,new T.TorusGeometry(r,d,profile,width),at,rotation);
  }
  disc(m,at,r,d,rotation=[0,0,0],segments=32) {
    const width=this.compact?Math.min(segments,r>=.055?28:r>=.025?20:12):segments;
    this.add(m,new T.CylinderGeometry(r,r,d,width).rotateX(PI/2),at,rotation);
  }
  rod(m,a,b,r,rb=r,segments=8){
    const from=V(a),to=V(b),dir=to.clone().sub(from);
    const g=new T.CylinderGeometry(rb,r,dir.length(),this.compact&&Math.max(r,rb)<.018?Math.min(segments,6):segments);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize()));
    this.add(m,g,blend(a,b,.5));
  }
  tube(m,points,r,closed=false,steps=0,sides=6,evenLength=true) {
    const spine=new T.CatmullRomCurve3(points.map(V),closed);
    // Trim already sampled around a window has more points at the corners.
    if(!evenLength)spine.getUtoTmapping=t=>t;
    const lengthSteps=steps||Math.max(8,points.length*2);
    const along=this.compact&&!steps?Math.max(6,Math.ceil(points.length*.9)):lengthSteps;
    const around=this.compact?Math.min(sides,r>=.011?5:4):sides;
    this.add(m,new T.TubeGeometry(spine,along,r,around,closed));
  }
  strip(m,nu,nv,point,flip=false,include) {
    const p=[],uv=[],index=[];
    const same=(a,b)=>p[3*a]===p[3*b]&&p[3*a+1]===p[3*b+1]&&p[3*a+2]===p[3*b+2];
    const triangle=(a,b,c)=>{
      // Window fans and rounded frames can collapse a cell against a point.
      if(!this.compact||(!same(a,b)&&!same(b,c)&&!same(c,a)))index.push(a,b,c);
    };
    for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){
      const u=i/nu,v=j/nv;
      p.push(...point(u,v));uv.push(u,v);
      if(!i||!j||(include&&!include(u-.5/nu,v-.5/nv)))continue;
      const d=j*(nu+1)+i,c=d-1,b=d-nu-1,a=b-1;
      if(flip){triangle(a,c,b);triangle(b,c,d);}
      else{triangle(a,b,c);triangle(b,d,c);}
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setIndex(index);
    g.computeVertexNormals();
    this.add(m,g);
  }
  finish(){
    for(const [material,{p,n,uv,i,damageParts}] of this.buffers) {
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(p,3));
      g.setAttribute('normal',new T.Float32BufferAttribute(n,3));
      g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      g.setIndex(i);
      const mesh=new T.Mesh(g,material);
      if(damageParts)mesh.userData.damageParts=damageParts;
      this.parent.add(mesh);
    }
    this.buffers.clear();
  }
}

export const borderSegments=compact=>compact?7:12;
export function border(x0,x1,y0,y1,rx,ry,compact=false){
  const corners=compact?5:6, straight=borderSegments(compact);
  const points=[];
  for(const [i,x,y] of [[0,x1-rx,y1-ry],[1,x0+rx,y1-ry],[2,x0+rx,y0+ry],[3,x1-rx,y0+ry]]){
    const start=i*PI/2;
    const next=i%2===0?[i===0?x0+rx:x1-rx,i===0?y1:y0]:[i===1?x0:x1,i===1?y0+ry:y1-ry];
    for(let k=0;k<=corners;k++){
      const t=start+PI*k/(2*corners);
      points.push([x+rx*cos(t),y+ry*sin(t)]);
    }
    const a=points.at(-1);
    for(let k=1;k<straight;k++)points.push(blend(a,next,k/straight));
  }
  return points;
}
