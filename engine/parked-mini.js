import * as T from 'three';
import {Batch,surface,unit,cross,tint} from './mesh.js';

// The five-door Cooper S outside ALcaffe. x points to the car's right, y up
// and s forward, all in metres from the middle of the car. The fleet looks
// down −Z, so place() turns the model round.
export const parkedMini={model:5,width:1.75,length:4.00};

const paint=0x828377,black=0x111315,trim=0x1d1f20,rubber=0x1c1d1e,silver=0xdcdfde,dark=0x08090a,white=0xf1f3f2;
const tire=.309,arch=.350,axles=[1.195,-1.372];
const place=([x,y,s])=>[x,y,-s];
const mix=(a,b,t)=>a+(b-a)*t;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const range=(n,f)=>Array.from({length:n},(_,i)=>f(i));

// A maximum with a rounded edge joins the panels without a seam.
function soft(a,b,k){
  const h=Math.max(0,k-Math.abs(a-b))/k;
  return Math.max(a,b)+h*h*k/4;
}

function curve(keys){
  const slope=keys.map((key,i)=>{
    const a=keys[Math.max(0,i-1)],b=keys[Math.min(keys.length-1,i+1)];
    return (b[1]-a[1])/(b[0]-a[0]);
  });
  return s=>{
    if(s<=keys[0][0])return keys[0][1];
    let i=1;
    while(i<keys.length&&keys[i][0]<s)i++;
    if(i===keys.length)return keys.at(-1)[1];
    const [a,ya]=keys[i-1],[b,yb]=keys[i],w=b-a,t=(s-a)/w,q=1-t;
    return ya*(1+2*t)*q*q+slope[i-1]*w*t*q*q+yb*t*t*(3-2*t)-slope[i]*w*t*t*q;
  };
}

// Measured from five photographs of the car, solved together for the cameras
// and the shape. Heights and stations carry about a centimetre of error.
const deck=curve([[-2.1,.985],[-1.86,.991],[-1.62,.994],[-1.16,1.000],[-.47,.980],[.3,.960],[.75,.955],[.94,.956],[1.19,.952],[1.45,.936],[1.72,.852],[1.88,.798],[2,.727],[2.2,.60]]);
const rail=curve([[-1.75,1.325],[-1.40,1.372],[-1.05,1.402],[-.757,1.419],[-.40,1.428],[-.10,1.424],[.14,1.405],[.34,1.375],[.7,1.30]]);
const waist=curve([[-1.75,.52],[-1.60,.63],[-1.42,.705],[-1.16,.752],[-.47,.774],[.3,.780],[.73,.768],[1,.75]]);
const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);};

// Each field is negative inside the car and close to a distance outside it.
// Each lamp lies in a plane solved from the photographs. a runs outward at the
// nose and inward at the tail, b up the slope and d out of the car. The tail
// lamps twist slightly as they turn the corner.
function plane(p,n,twist=0){
  n=unit(n);
  const u=unit(cross([0,1,0],n)),v=cross(n,u);
  const dot=(q,e)=>(q[0]-p[0])*e[0]+(q[1]-p[1])*e[1]+(q[2]-p[2])*e[2];
  return {p,height:q=>dot(q,n)-twist*dot(q,u)*dot(q,v),local:q=>dot(q,n)<-.2?null:[dot(q,u),dot(q,v)],
    at:(a,b,d=0)=>({p:p.map((c,k)=>c+u[k]*a+v[k]*b+n[k]*(d+twist*a*b)),n:unit(n.map((c,k)=>c-twist*(b*u[k]+a*v[k])))})};
}
const headlamp=plane([.658,.770,1.624],[.393,.719,.572]);
const tail=plane([.651,.765,-1.792],[.351,.255,-.901],1.70);
const fog=plane([.668,.385,1.795],[.36,-.04,.93]);

function body(x,y,s){
  const f=panels(x,y,s);
  if(Math.abs(s)<1.2)return f;
  // The wings swell to meet the lamps.
  const low=s>0&&y<.55,lamp=low?fog:s>0?headlamp:tail,q=[Math.abs(x),y,s],r=Math.hypot(q[0]-lamp.p[0],y-lamp.p[1],s-lamp.p[2]);
  const [near,far]=low?[.075,.140]:s>0?[.17,.28]:[.14,.21];
  return r<far?mix(f,lamp.height(q),1-smooth(near,far,r)):f;
}
function panels(x,y,s){
  const ax=Math.abs(x),u=ax/.85,u2=u*u,high=Math.max(0,y-.5),low=Math.max(0,.36-y),crown=Math.max(0,y-.56);
  const flank=ax-.864+(y<.55?.72*(y-.55)**2:0);
  // A slanted panel cuts each corner between the flank and the bumper.
  const fold=.747*(ax-.66)-.665*(s-1.62),turn=.817*(ax-.65)+.576*(s+1.79);
  const nose=.665*ax+.747*s-1.778+high*(1.726*high-.20)-.584*fold*(y-.6)+.8*low*low;
  const tail=.576*ax-.817*s-1.938+high*(.248-.142*high)+turn*(.551*turn+.131*(y-.6))+.8*low*low;
  const side=soft(soft(flank,nose,.141),tail,.186);
  const front=s-1.992+u2*(.017+.10*u2*u)+(y>.36?.195*(y-.36)**2:1.2*low*low)+1.634*crown*u2;
  const rear=-s-1.99+.069*u2+.091*smooth(.47,.56,y)+1.4*low*low;
  const top=y-deck(s)+.011*u2;
  return soft(soft(soft(soft(side,front,.12),rear,.12),top,.226),.138-y,.08);
}
const screen=(x,y,s)=>{const u2=(x/.7)**2;return (s-.985+1.80*(y-.955)+.12*u2+.10*u2*u2*u2)/2.06;};
const backlight=(x,y,s)=>{const u2=(x/.7)**2;return (-s-1.745+.72*(y-.975)+.10*u2+.05*u2*u2*u2)/1.23;};
function cabin(x,y,s){
  const side=(Math.abs(x)-waist(s)+.40*(y-.965))/1.08;
  return soft(soft(soft(side,screen(x,y,s),.10),backlight(x,y,s),.10),y-rail(s)+.045*(x/.6)**2,.09);
}

// Follow a ray from inside the field to its surface.
function reach(field,[x,y,s],[dx,dy,ds]){
  const at=t=>field(x+dx*t,y+dy*t,s+ds*t);
  let a=0,b=2.4,fa=at(a),fb=at(b),t=0;
  if(fa<0)for(let i=0;i<24;i++){
    t=(a*fb-b*fa)/(fb-fa);
    const f=at(t);
    if(Math.abs(f)<5e-5)break;
    if(f>0){b=t;fb=f;fa*=.5;}else{a=t;fa=f;fb*=.5;}
  }
  return skin(field,[x+dx*t,y+dy*t,s+ds*t]);
}
function skin(field,p){
  const h=.002,[x,y,s]=p,f=field(x,y,s);
  return {p,n:unit([field(x+h,y,s)-f,field(x,y+h,s)-f,field(x,y,s+h)-f])};
}
const lifted=({p,n},d)=>[p[0]+n[0]*d,p[1]+n[1]*d,p[2]+n[2]*d];
const onFront=(x,y)=>reach(body,[x,y,1.05],[0,0,1]);
const onRear=(x,y)=>reach(body,[x,y,-1.2],[0,0,-1]);
const onTop=(x,s)=>reach(body,[x,.5,s],[0,1,0]);
const onSide=side=>(s,y)=>reach(body,[0,y,s],[side,0,0]);
const onGlass=side=>(s,y)=>reach(cabin,[0,y,s],[side,0,0]);
const onScreen=(x,y)=>reach(cabin,[x,y,-.4],[0,0,1]);
const onBacklight=(x,y)=>reach(cabin,[x,y,-.6],[0,0,-1]);
const onRoof=(x,s)=>reach(cabin,[x,1.05,s],[0,1,0]);

// Keep the side of a polygon where g is negative, and the rest separately.
function split(polygon,g){
  const inside=[],outside=[],value=polygon.map(v=>g(v.p,v.n));
  for(let i=0;i<polygon.length;i++){
    const j=(i+1)%polygon.length,a=polygon[i],b=polygon[j];
    (value[i]<0?inside:outside).push(a);
    if(value[i]<0===value[j]<0)continue;
    const t=value[i]/(value[i]-value[j]);
    const cut={p:a.p.map((v,k)=>mix(v,b.p[k],t)),n:a.n.map((v,k)=>mix(v,b.n[k],t))};
    inside.push(cut);outside.push(cut);
  }
  return [inside.length>2?inside:null,outside.length>2?outside:null];
}

const plain=new Array(24).fill(0);
class Pen {
  constructor(batch){this.batch=batch;this.slope=1;}
  // Snow settles on normals that point up. Lean them level on the lamps and
  // behind the grille, which stay clear.
  shelter(slope,draw){this.slope=slope;draw();this.slope=1;}
  // Wind every face to agree with its normals. The finishes are double-sided
  // and light a face wound the other way from behind.
  face(kind,points,normals,color,colors){
    let x=0,y=0,z=0;
    for(let i=0;i<points.length;i++){
      const a=points[i],b=points[(i+1)%points.length];
      x+=(a[1]-b[1])*(a[2]+b[2]);y+=(a[2]-b[2])*(a[0]+b[0]);z+=(a[0]-b[0])*(a[1]+b[1]);
    }
    if(Math.hypot(x,y,z)<1e-9)return;
    let facing=1;
    if(normals){
      facing=0;
      for(const n of normals)facing+=x*n[0]+y*n[1]+z*n[2];
    }else{
      const flat=unit([x,y,z]);
      normals=points.map(()=>flat);
    }
    if(this.slope<1)normals=normals.map(([x,y,s])=>unit([x,y*this.slope,s]));
    points=points.map(place);normals=normals.map(place);
    // Turning the model round mirrors it, which reverses the winding.
    if(facing>0){points.reverse();normals.reverse();colors=colors?.slice().reverse();}
    this.batch.face(kind,points,color,plain,normals,colors);
  }
  skin(kind,polygon,color,side,shade){
    const flip=([x,y,s])=>[x*side,y,s];
    this.face(kind,polygon.map(v=>flip(v.p)),polygon.map(v=>unit(flip(v.n))),color,shade&&polygon.map(v=>shade(v.p)));
  }
  // A flat strip that follows a surface, for shut lines, pinstripes and badges.
  ribbon(on,path,width,lift,kind,color,closed=false){
    const at=[];
    for(let i=0;i<path.length;i++){
      const [a,b]=path[i],here=on(a,b);
      at.push(here);
      if(i===path.length-1&&!closed)break;
      const [c,d]=path[(i+1)%path.length],next=on(c,d);
      const steps=Math.ceil(Math.hypot(...here.p.map((v,k)=>v-next.p[k]))/.035);
      for(let k=1;k<steps;k++)at.push(on(mix(a,c,k/steps),mix(b,d,k/steps)));
    }
    const count=at.length;
    const edge=at.map((v,i)=>{
      const a=at[closed?(i+count-1)%count:Math.max(0,i-1)].p,b=at[closed?(i+1)%count:Math.min(count-1,i+1)].p;
      const side=unit(cross(v.n,unit([b[0]-a[0],b[1]-a[1],b[2]-a[2]]))),p=lifted(v,lift);
      return [-1,1].map(k=>p.map((c,j)=>c+side[j]*k*width/2));
    });
    for(let i=0;i<count-(closed?0:1);i++){
      const j=(i+1)%count;
      this.face(kind,[edge[i][0],edge[j][0],edge[j][1],edge[i][1]],[at[i].n,at[j].n,at[j].n,at[i].n],color);
    }
  }
  patch(on,points,lift,kind,color){
    const at=points.map(([a,b])=>on(a,b));
    this.face(kind,at.map(v=>lifted(v,lift)),at.map(v=>v.n),color);
  }
  // Concentric bands around an opening. at(radius,angle) returns the surface.
  dish(at,bands,segments=28,shade){
    const cache=new Map();
    const ring=(r,d)=>{
      const key=r+' '+d;
      if(!cache.has(key))cache.set(key,range(segments,i=>{
        const v=at(r,i/segments*Math.PI*2);
        return {p:lifted(v,d),n:v.n};
      }));
      return cache.get(key);
    };
    for(const [r0,d0,r1,d1,kind,color] of bands){
      const a=ring(r0,d0),b=ring(r1,d1);
      const normal=i=>{
        const h=(i+segments-1)%segments,j=(i+1)%segments;
        const n=unit(cross(a[j].p.map((v,k)=>v-a[h].p[k]),b[i].p.map((v,k)=>v-a[i].p[k])));
        return n[0]*a[i].n[0]+n[1]*a[i].n[1]+n[2]*a[i].n[2]<0?n.map(v=>-v):n;
      };
      const level=r1===0||d0===d1,normals=level?a.map(v=>v.n):range(segments,normal);
      for(let i=0;i<segments;i++){
        const j=(i+1)%segments;
        const points=r1===0?[a[i],a[j],b[0]]:[a[i],a[j],b[j],b[i]];
        const n=r1===0?[normals[i],normals[j],b[0].n]:level?[a[i].n,a[j].n,b[j].n,b[i].n]:[normals[i],normals[j],normals[j],normals[i]];
        if(shade)shade(points.map((v,k)=>({p:v.p,n:n[k]})),kind,color);
        else this.face(kind,points.map(v=>v.p),n,color);
      }
    }
  }
  tube(a,b,r0,r1,color,sides,kind,cap=true){this.batch.tube(place(a),place(b),r0,r1,color,sides,kind,cap);}
  box([x,y,s],size,color,kind){this.batch.box([x,y,-s],size,color,0,kind);}
}

// A closed shell around an axis, with a dome at each end. Draw one half and
// mirror it, handing each cell to the painter.
function shell(field,height,rear,front,angles,stations,domes,painter){
  const rows=[...domes.map(d=>[front,Math.PI/2*(1-d)]),...stations.map(t=>[mix(front,rear,t),0]),
    ...domes.toReversed().map(d=>[rear,-Math.PI/2*(1-d)])];
  const grid=rows.map(([s,tilt])=>angles.map(angle=>{
    const c=Math.cos(tilt);
    return reach(field,[0,height,s],[Math.cos(angle)*c,Math.sin(angle)*c,Math.sin(tilt)]);
  }));
  for(let i=0;i<rows.length-1;i++)for(let j=0;j<angles.length-1;j++)
    painter([grid[i][j],grid[i][j+1],grid[i+1][j+1],grid[i+1][j]]);
}

// A traced outline. Its radius is stored by angle around the middle, so an
// opening can be cut, bevelled and filled from the same points.
const mirrored=points=>[...points,...points.toReversed().filter(([x])=>x>.01).map(([x,y])=>[-x,y])];
function outline([cx,cy,w,h],points){
  const count=points.length,polar=[];
  for(let i=0;i<count;i++){
    const [p,a,b,q]=[-1,0,1,2].map(k=>points[(i+k+count)%count]);
    for(let k=0;k<6;k++){
      const t=k/6,[x,y]=[0,1].map(j=>a[j]+.5*t*(b[j]-p[j]+t*(2*p[j]-5*a[j]+4*b[j]-q[j]+t*(3*(a[j]-b[j])+q[j]-p[j]))));
      const u=(x-cx)/w,v=(y-cy)/h;
      polar.push([Math.atan2(v,u),Math.hypot(u,v)]);
    }
  }
  polar.sort((a,b)=>a[0]-b[0]);
  const size=polar.length,table=range(145,i=>{
    const angle=-Math.PI+i/144*Math.PI*2,j=polar.findIndex(p=>p[0]>angle);
    const [a,b]=j>0?[polar[j-1],polar[j]]:[polar[size-1],polar[0]];
    const gap=(b[0]-a[0]+Math.PI*2)%(Math.PI*2)||1;
    return mix(a[1],b[1],((angle-a[0]+Math.PI*2)%(Math.PI*2))/gap);
  });
  const radius=angle=>{
    const t=((angle/Math.PI/2+.5)%1+1)%1*144,i=Math.floor(t);
    return mix(table[i],table[Math.min(144,i+1)],t-i);
  };
  return {
    ratio([x,y]){const u=(x-cx)/w,v=(y-cy)/h;return Math.hypot(u,v)/radius(Math.atan2(v,u));},
    spot(r,angle){const k=r*radius(angle);return [cx+Math.cos(angle)*k*w,cy+Math.sin(angle)*k*h];},
  };
}
// Rings run from 1, the innermost outline, outward. Below 1 they shrink to
// the middle and between two whole numbers they blend.
const nest=(on,rings)=>(r,angle)=>{
  if(r<=1)return on(...rings[0].spot(r,angle));
  const i=Math.min(rings.length,Math.floor(r)),t=r-i;
  const a=rings[i-1].spot(i===rings.length?1+t:1,angle),b=(rings[i]??rings[i-1]).spot(i===rings.length?1+t:1,angle);
  return on(mix(a[0],b[0],t),mix(a[1],b[1],t));
};
const oval=(w,h,lean=0,cx=0,cy=0)=>({
  ratio([x,y]){const v=(y-cy)/h;return Math.hypot((x-cx-lean*(y-cy))/w,v);},
  spot(r,angle){const y=Math.sin(angle)*r*h;return [cx+Math.cos(angle)*r*w+lean*y,cy+y];},
});
const cutOut=(on,ring,scale=1)=>({inside:p=>{const q=on(p);return q?ring.ratio(q)/scale-1:1;}});

const grille=outline([0,.545,.55,.16],mirrored([[0,.716],[.155,.714],[.265,.709],[.370,.696],[.445,.672],[.493,.638],[.530,.597],[.556,.558],[.570,.520],[.568,.484],[.550,.449],[.516,.424],[.465,.407],[.389,.399],[.266,.394],[0,.392]]));
const mouth=outline([0,.545,.55,.16],mirrored([[0,.699],[.155,.698],[.265,.693],[.347,.683],[.407,.663],[.450,.629],[.485,.589],[.515,.551],[.529,.521],[.526,.491],[.510,.464],[.481,.440],[.437,.424],[.366,.415],[.265,.411],[0,.409]]));
const duct=outline([.396,.264,.10,.066],[[.300,.329],[.380,.331],[.462,.327],[.487,.305],[.492,.250],[.473,.207],[.405,.196],[.339,.195],[.307,.226]]);
const facing=p=>[p[0],p[1]];
const intake={inside:([x,y])=>Math.max(x-.315,Math.abs(y-.289)-.047)};

// Look at a spot square on. u runs to the viewer's right and v upward.
function square({p,n}){
  const u=unit(cross([0,1,0],n)).map(c=>-c),v=cross(u,n).map(c=>-c);
  const on=(a,b)=>reach(body,p.map((c,k)=>c+u[k]*a+v[k]*b-n[k]*.32),n);
  return {u,v,on,local:q=>{const d=q.map((c,k)=>c-p[k]),dot=e=>d[0]*e[0]+d[1]*e[1]+d[2]*e[2];return dot(n)<-.2?null:[dot(u),dot(v)];}};
}
const fogRing=oval(.074,.076),fogLens=oval(.055,.057);

// Both lamps are flat ovals in their own plane, with a domed cover.
const headRings=[oval(.091,.107,.39,0,.003),oval(.109,.130,.34),oval(.138,.160,.38),oval(.168,.186,.32,-.002,-.004)];
const tailRed=outline([.008,0,.09,.14],[[-.002,.151],[.056,.143],[.084,.123],[.093,.087],[.098,.018],[.103,-.052],[.103,-.101],[.092,-.126],[.065,-.140],[.030,-.141],[-.009,-.134],[-.042,-.120],[-.063,-.094],[-.077,-.047],[-.082,.005],[-.082,.057],[-.072,.102],[-.047,.136]]);
const tailRim=outline([.008,0,.09,.14],[[-.020,.171],[.043,.165],[.084,.148],[.102,.117],[.108,.061],[.111,-.008],[.115,-.078],[.114,-.120],[.102,-.149],[.076,-.165],[.031,-.167],[-.014,-.162],[-.051,-.149],[-.074,-.124],[-.090,-.084],[-.105,-.026],[-.112,.034],[-.110,.087],[-.099,.132],[-.069,.160]]);

const stripeIn=curve([[.90,.410],[1.39,.360],[1.646,.325],[1.806,.295],[1.90,.262]]);
const stripeOut=curve([[.86,.547],[1.496,.470],[1.67,.442],[1.805,.414],[1.89,.387]]);
const cladding=s=>s>1.3?.152:s<-1.5?.205:.318;

function addBody(pen){
  const angles=[-90,-60,-44,-36,-28,-20,-10,0,10,18,25,31,37,44,53,63,72,81,90].map(a=>a*Math.PI/180);
  const stations=range(27,i=>i/26);
  const holes=[cutOut(facing,grille,.985),intake,cutOut(facing,duct),cutOut(fog.local,fogRing,.97),cutOut(headlamp.local,headRings[3],.95),cutOut(tail.local,tailRim,.93)];
  // Split the cells an opening passes through. Their outer edges stay
  // straight, so they still meet the plain cells beside them.
  const refine=(cell,holes)=>{
    if(!holes.length)return [cell];
    const [a,b,c,d]=cell,blend=(key,u,v)=>a[key].map((_,k)=>mix(mix(a[key][k],b[key][k],u),mix(d[key][k],c[key][k],u),v));
    const probe=range(16,i=>blend('p',(i%4)/3,Math.floor(i/4)/3));
    if(!holes.some(hole=>{const inside=probe.filter(p=>hole.inside(p)<0).length;return inside>0&&inside<16;}))return [cell];
    const fine=probe.map((p,i)=>{
      const n=blend('n',(i%4)/3,Math.floor(i/4)/3);
      return [5,6,9,10].includes(i)?reach(body,p.map((e,k)=>e-n[k]*.12),n):{p,n};
    });
    return range(9,i=>{const k=i+Math.floor(i/3);return [fine[k],fine[k+1],fine[k+5],fine[k+4]];});
  };
  // The bumper ledge bends too tightly for the shell, so a finer sheet covers
  // the tail between the lamps.
  const sheet=p=>Math.max(p[0]-.685,.225-p[1],p[1]-.575);
  const paintCell=(whole,cut)=>{
    const s=whole[0].p[2],near=s>1.2?holes.slice(0,5):s<-1.4?holes.slice(5):[];
    for(const cell of refine(whole,near)){
      let left=cell;
      const drop=g=>{if(left)left=split(left,g)[1];};
      if(cut&&s<-1.4)drop(sheet);
      const take=(g,kind,color)=>{
        if(!left)return;
        const [part,rest]=split(left,g);
        left=rest;
        if(part)for(const side of [-1,1])pen.skin(kind,part,color,side);
      };
      for(const axle of axles)if(Math.abs(s-axle)<.6&&cell[0].p[0]>.35)drop(p=>Math.hypot(p[2]-axle,p[1]-tire)-arch);
      for(const hole of near)drop(p=>hole.inside(p));
      take(p=>p[1]-cladding(p[2]),'matte',trim);
      if(s>.7&&left){
        const [outer,rest]=split(left,p=>p[0]-stripeOut(p[2]));
        const [inner,band]=outer?split(outer,p=>p[0]-stripeIn(p[2])):[];
        for(const side of [-1,1]){
          for(const part of [inner,rest])if(part)pen.skin('body',part,paint,side);
          if(band)pen.skin(band.some(v=>v.p[1]>.6)?'gloss':'body',band,band.some(v=>v.p[1]>.6)?black:paint,side);
        }
      }else take(()=>-1,'body',paint);
    }
  };
  shell(body,.50,-1.45,1.35,angles,stations,[0,.11,.20,.27,.34,.42,.51,.60,.69,.78,.87,.94],cell=>paintCell(cell,true));
  const levels=[.215,.26,.31,.36,.41,.45,.468,.482,.496,.510,.524,.538,.552,.566,.582];
  const rows=levels.map(y=>range(15,i=>onRear(i*.0497,y)));
  for(let i=0;i<levels.length-1;i++)for(let j=0;j<14;j++)paintCell([rows[i][j],rows[i][j+1],rows[i+1][j+1],rows[i+1][j]],false);

  for(const side of [-1,1]){
    const flank=onSide(side);
    for(const axle of axles){
      const steps=26,front=axle>0;
      // The front cladding widens behind the wheel to meet the sill.
      const outer=a=>front?.455+.11*smooth(2.0,3.05,a):.436;
      const edge=(r,a)=>flank(axle+r*Math.cos(a),Math.max(.182,tire+r*Math.sin(a)));
      const profile=[[arch-.006,-.05],[arch-.003,.007],[arch+.010,.012],[-.012,.013],[0,-.002]];
      const section=i=>{
        const a=mix(-.47,Math.PI+.47,i/steps);
        return profile.map(([r,d],k)=>{const v=edge(k>2?outer(a)+r:r,a);return {p:lifted(v,d),n:v.n};});
      };
      for(let i=0;i<steps;i++){
        const a=section(i),b=section(i+1);
        for(let k=0;k<4;k++)pen.face('matte',[a[k].p,b[k].p,b[k+1].p,a[k+1].p],k===2?[a[2].n,b[2].n,b[3].n,a[3].n]:undefined,k?trim:dark);
        const deep=v=>[side*.50,v.p[1],v.p[2]];
        pen.face('matte',[a[0].p,b[0].p,deep(b[0]),deep(a[0])],undefined,dark);
        pen.face('matte',[deep(a[0]),deep(b[0]),[side*.50,.2,axle]],[[side,0,0],[side,0,0],[side,0,0]],dark);
      }
    }
    // Doors, bonnet and bumper joints.
    const seam=(points,width=.006)=>pen.ribbon(flank,points,width,.002,'matte',0x23231f);
    seam([[.537,.941],[.552,.878],[.589,.808],[.612,.700],[.611,.560],[.607,.310]]);
    seam([[-.405,.960],[-.440,.895],[-.426,.813],[-.422,.695],[-.427,.471],[-.422,.315]]);
    seam([[-1.149,.973],[-1.197,.909],[-1.205,.825],[-1.196,.708]]);
    seam([[.713,.927],[.784,.853],[.877,.784],[.955,.735]],.005);
    pen.ribbon(flank,[[-1.790,.688],[-1.640,.660]],.007,.005,'matte',0x23231f);
    // Slim chrome handles over a cup, and the framed side repeater.
    for(const [s,y] of [[-.266,.823],[-1.040,.845]]){
      pen.dish((r,a)=>flank(s-.012+.044*r*Math.cos(a),y+.030*r*Math.sin(a)),[[1,.0015,.75,.003,'body',tint(paint,.82)],[.75,.003,0,.003,'body',tint(paint,.62)]],16);
      const bow=(t,v)=>flank(s+.118*t,y+v*(1-t*t*.75));
      for(const [v,w,d,shade] of [[.007,.011,.024,silver],[-.001,.010,.027,0xeef0f0],[-.009,.010,.018,0x74797b]])
        pen.ribbon(bow,range(7,i=>[i/3-1,v]),w,d,'chrome',shade);
    }
    const repeater=[[.800,.803],[.655,.805],[.670,.778],[.718,.762],[.822,.764],[.824,.785]];
    const inset=k=>repeater.map(([s,y])=>[mix(.745,s,k),mix(.784,y,k)]);
    pen.patch(flank,repeater,.005,'chrome',silver);
    pen.patch(flank,inset(.74),.008,'chrome',0xb7bcbd);
    pen.patch(flank,inset(.5),.010,'glass',0xd9dedf);
    // White pinstripes edge both bonnet stripes, down to the grille.
    for(const edge of [stripeIn,stripeOut]){
      const fan=angle=>{
        const look=x=>reach(body,[x,.45,1.25],[0,Math.sin(angle),Math.cos(angle)]);
        return look(side*edge(look(side*.3).p[2]));
      };
      pen.ribbon(fan,range(20,i=>[mix(2.10,.37,i/19)]),.0065,.0025,'matte',0xe6e6df);
    }
    // The bonnet shut line runs from the grille under the lamps to the arch.
    pen.ribbon((angle,y)=>reach(body,[side*.3,y,1.2],[side*Math.sin(angle),0,Math.cos(angle)]),[[.335,.584],[.60,.583],[.80,.586],[1.01,.604]],.007,.002,'matte',0x23231f);
    pen.box([side*.231,onTop(.231,1.205).p[1]+.004,1.205],[.030,.010,.018],trim,'matte');
  }
  // The filler flap sits on the right rear wing.
  pen.dish((r,a)=>reach(body,[0,.833+.060*r*Math.sin(a),-1.342+.060*r*Math.cos(a)],[1,0,0]),[
    [1.05,.001,1,.004,'matte',0x23231f],[1,.004,.95,.010,'chrome',silver],[.95,.010,.78,.012,'chrome',0xf0f2f2],[.78,.012,.72,.009,'chrome',0x8a9092],[.72,.009,0,.013,'chrome',0xc6cbcc]],28);

  // The bonnet scoop: a raised blister with one narrow slot.
  const raised=outline([0,1.784,.24,.064],mirrored([[0,1.848],[.111,1.843],[.196,1.829],[.232,1.808],[.243,1.784],[.229,1.759],[.192,1.735],[.116,1.720],[0,1.717]]));
  const slot=outline([0,1.789,.20,.034],mirrored([[0,1.824],[.112,1.816],[.179,1.799],[.200,1.781],[.182,1.766],[.114,1.757],[0,1.754]]));
  pen.dish(nest(onTop,[slot,raised]),[[2.02,.002,1.97,.003,'matte',0x2b2b27],[1.97,.003,1.55,.016,'body',paint],[1.55,.016,1.06,.019,'body',paint],[1.06,.019,.96,.018,'gloss',trim],[.96,.018,.86,.006,'gloss',black],[.86,.006,0,.004,'matte',dark]],36);
}

function badge(pen,spot,size,lift=0){
  // The wings and roundel of the flat 2018 emblem.
  const {on}=square(spot),at=(u,v)=>on(u*size,v*size);
  for(const side of [-1,1])for(const [i,[from,to]] of [[.86,2.10],[.96,1.85],[.90,1.55]].entries()){
    const v=.42-.36*i;
    pen.ribbon(at,[[side*from,v],[side*to,v+.10]],size*.17,lift+.004,'chrome',0xc9cecf);
  }
  pen.dish((r,a)=>at(r*Math.cos(a),r*Math.sin(a)),[[1.06,lift+.001,.98,lift+.007,'chrome',silver],[.98,lift+.007,.86,lift+.007,'chrome',silver],[.86,lift+.007,0,lift+.007,'gloss',0x101318]],24);
  letters(pen,at,'MINI',-.60,-.21,.42,.30,size*.085,lift+.0085,'chrome',white);
}

const glyphs={
  M:[[0,0],[0,1],[.5,.35],[1,1],[1,0]],I:[[.5,0],[.5,1]],N:[[0,0],[0,1],[1,0],[1,1]],
};
function letters(pen,on,text,x,y,height,pitch,weight,lift,kind,color){
  for(const [i,letter] of [...text].entries())
    pen.ribbon((u,v)=>on(x+pitch*(i+(letter==='I'?.16:.10)+u*.66),y+v*height),glyphs[letter],weight,lift,kind,color);
}

// The Cooper S badge, traced from the car: a slanted S with square shoulders.
// Pairs run along its left and right edges from the top serif to the tail.
const cooperS=[[[.61,.49],[.52,.23]],[[0,.48],[.13,.23]],[[-.13,.41],[.08,.18]],[[-.19,.27],[.09,.12]],[[-.17,.12],[.17,.07]],
  [[.05,-.08],[.34,-.09]],[[.07,-.15],[.35,-.24]],[[.04,-.21],[.31,-.37]],[[-.04,-.24],[.18,-.50]],[[-.60,-.24],[-.42,-.51]]];
function addS(pen,on,x,y,height){
  // Seen from in front, right is −x.
  const at=(u,v)=>on(x-u*height,y+v*height);
  const edge=[...cooperS.map(([a])=>a),...cooperS.toReversed().map(([,b])=>b)];
  pen.ribbon(at,edge,height*.12,.006,'chrome',0xe8eaea,true);
  for(let i=0;i<cooperS.length-1;i++){
    const [a,b]=cooperS[i],[c,d]=cooperS[i+1];
    pen.patch(at,[a,b,d,c],.0085,'red',0xc4161f);
  }
}

function plate(pen,[x,y,s],tilt,facing){
  const at=(u,v,d)=>[x+facing*u,y+v,s+(tilt*v+d)*-facing];
  const card=(u,v,w,h,d,kind,color)=>pen.face(kind,[at(u-w,v-h,d),at(u+w,v-h,d),at(u+w,v+h,d),at(u-w,v+h,d)],range(4,()=>[0,0,-facing]),color);
  card(0,0,.270,.066,0,'matte',trim);
  for(const [u,v,w,h] of [[0,.064,.270,.007],[0,-.064,.270,.007],[.267,0,.007,.066],[-.267,0,.007,.066]])card(u,v,w,h,.004,'matte',trim);
  card(0,0,.260,.056,.003,'matte',0xf0f0ea);
  for(const v of [.0525,-.0525])card(0,v,.260,.0022,.005,'red',0xc4161f);
  card(-.240,0,.020,.056,.006,'gloss',0x1c4fa8);
  // A dealer plate carries the make instead of a registration.
  letters(pen,(u,v)=>({p:at(u,v,.007),n:[0,0,-facing]}),'MINI',-.125,-.034,.068,.080,.011,0,'matte',0x15171a);
}

// Wide flat hexagons. Each cell draws its top and right-hand edges.
function comb(pen,on,inside,[x0,x1],[y0,y1],[wide,tall],weight,lift,color){
  for(let col=0,x=x0;x<=x1;col++,x+=wide*.75)for(let y=y0+(col&1)*tall/2;y<=y1;y+=tall){
    const c=[[x-wide/4,y+tall/2],[x+wide/4,y+tall/2],[x+wide/2,y],[x+wide/4,y-tall/2]];
    for(let k=0;k<3;k++)if(inside(c[k])&&inside(c[k+1]))pen.ribbon(on,[c[k],c[k+1]],weight,lift,'gloss',color);
  }
}

function addFront(pen){
  for(const side of [-1,1]){
    const flip=v=>({p:[v.p[0]*side,v.p[1],v.p[2]],n:[v.n[0]*side,v.n[1],v.n[2]]});
    const lamp=(a,b)=>flip(headlamp.at(a,b));
    pen.shelter(.35,()=>{
      pen.dish(nest(lamp,headRings),[
        [4.045,-.004,4.02,.004,'matte',0x33332f],[4.02,.004,3.80,.014,'chrome',0xc3c8ca],[3.80,.014,3.25,.017,'chrome',0xe4e7e7],[3.25,.017,3.03,.010,'chrome',0x8d9395],
        [3.03,.010,2.90,.004,'gloss',dark],[2.90,.004,2.55,.006,'gloss',0x101214],[2.55,.006,2.14,.010,'gloss',0x23272a],
        [2.14,.010,2.05,.016,'chrome',0xaeb4b7],[2.05,.016,1.12,.016,'matte',white],[1.12,.016,1.0,.008,'chrome',silver],
        [1.0,.008,.93,-.030,'chrome',0x9da5aa],[.93,-.030,.70,-.052,'gloss',0x626a6f],[.70,-.052,0,-.056,'gloss',0x3d4449],
      ],40);
      // The projector looks straight ahead from inside the tilted bowl. A ribbed
      // shroud sits above it and two reflectors below.
      const centre=headlamp.at(.018,.016,-.022).p,ahead=unit([.16,.06,1]);
      const across=unit(cross([0,1,0],ahead)),up=cross(ahead,across);
      const eye=(a,b)=>flip({p:centre.map((c,k)=>c+across[k]*a+up[k]*b),n:ahead});
      const stadium=(w,h)=>({spot(r,t){const c=Math.cos(t);return [Math.sign(c)*(w-h)*Math.min(1,Math.abs(c)*3)*Math.min(1,r)+c*h*r,Math.sin(t)*h*r];}});
      pen.dish(nest(eye,[stadium(.060,.036)]),[[1.0,-.030,1.0,.004,'chrome',0x8d9599],[1.0,.004,.93,.009,'chrome',white],[.93,.009,.84,.004,'chrome',silver],[.84,.004,0,.001,'gloss',0x59636b]],28);
      pen.dish(nest(eye,[oval(.030,.030,0,-.004,0)]),[[1,.003,.90,.007,'chrome',0xc8ced1],[.90,.007,.60,.014,'glass',0x4d585f],[.60,.014,0,.018,'glass',0x79858c]],20);
      const on=(a,b)=>lamp(a,b);
      pen.patch(on,[[-.012,.060],[.068,.056],[.080,.086],[.008,.092]],-.010,'chrome',0xd5d9db);
      for(let i=0;i<6;i++)pen.ribbon(on,[[-.004+.013*i,.062-.0006*i],[.012+.012*i,.089-.0008*i]],.0028,-.0085,'chrome',0x8b9296);
      pen.patch(on,[[-.058,-.030],[-.006,-.038],[-.004,-.074],[-.040,-.080]],-.034,'chrome',0xb7bec3);
      pen.patch(on,[[.004,-.038],[.056,-.026],[.040,-.062],[.006,-.074]],-.034,'chrome',0x646c72);
      pen.patch(on,[[-.074,.020],[-.052,.022],[-.056,-.022],[-.082,-.030]],-.026,'chrome',0xaab1b5);
    });

    const light=(a,b)=>flip(fog.at(a,b));
    pen.dish(nest(light,[fogLens,fogRing]),[
      [2.10,.001,1.94,-.004,'body',tint(paint,.9)],[1.94,-.004,1.55,-.026,'body',tint(paint,.62)],[1.55,-.026,1.14,-.030,'gloss',black],
      [1.14,-.030,1.02,-.014,'chrome',0x9da3a5],[1.02,-.014,.93,-.010,'chrome',silver],[.93,-.010,.5,-.001,'glass',0xc9d0d3],[.5,-.001,0,.003,'glass',0xd9dfe1]],28);
    for(let i=-3;i<=3;i++){const h=.046*Math.sqrt(1-(i/4)**2);pen.ribbon(light,[[i*.012,-h],[i*.012,h]],.0026,.004,'glass',0x8d979d);}
    pen.ribbon(light,[[-.046,.010],[.046,.010]],.003,.005,'glass',0x8d979d);
    pen.dish(nest((x,y)=>flip(onFront(x,y)),[duct]),[[1.07,.001,1.02,.010,'gloss',trim],[1.02,.010,.93,.008,'gloss',trim],[.93,.008,.84,-.030,'gloss',black],[.84,-.030,0,-.050,'matte',dark]],32);
  }

  // The lower intake runs between the ducts behind the same comb.
  const slot=[[.338,.001],[.332,.003],[.326,-.034],[.250,-.034],[.244,.004],[.238,.001]];
  for(let i=0;i<14;i++)for(let k=0;k<5;k++){
    const at=(j,[y,d])=>lifted(onFront(mix(-.318,.318,j/14),y),d);
    pen.face('matte',[at(i,slot[k]),at(i+1,slot[k]),at(i+1,slot[k+1]),at(i,slot[k+1])],undefined,k===2?dark:trim);
  }
  comb(pen,onFront,([x,y])=>Math.abs(x)<.318&&y>.246&&y<.332,[-.34,.34],[.25,.33],[.066,.030],.0050,-.014,0x34373a);

  const bar=x=>.594+.002*Math.abs(x),rim=nest(onFront,[mouth,grille]);
  pen.dish(rim,[[2.025,-.002,2.0,.004,'gloss',dark],[2.0,.004,1.75,.020,'chrome',0xf0f2f2],[1.75,.020,1.25,.022,'chrome',silver],[1.25,.022,1.0,.006,'chrome',0x8f9597],[1.0,.006,.965,-.034,'gloss',black]],60);
  pen.shelter(.1,()=>{
    // A gloss panel carries the plate below the bar. The mesh is set back above.
    pen.dish(rim,[[.97,-.036,.70,-.036,'matte',dark],[.70,-.036,.40,-.036,'matte',dark],[.40,-.036,0,-.036,'matte',dark]],60,(polygon,kind,color)=>{
      const [below,above]=split(polygon,p=>p[1]-bar(p[0]));
      if(above)pen.face(kind,above.map(v=>v.p),above.map(v=>v.n),color);
      if(below)pen.face('gloss',below.map(v=>lifted(v,.030)),below.map(v=>v.n),0x0d0e10);
    });
    const chord=.474,along=d=>range(17,i=>{const x=mix(-chord,chord,i/16);return [x,bar(x)+d];});
    pen.ribbon(onFront,along(.004),.014,.007,'chrome',0xf0f2f2);
    pen.ribbon(onFront,along(-.007),.010,.003,'chrome',0x8c9294);
    comb(pen,onFront,p=>p[1]>bar(p[0])+.010&&mouth.ratio(p)<.955,[-.52,.52],[.60,.70],[.066,.0255],.0050,-.016,0x3d4043);
    addS(pen,onFront,-.338,.632,.056);
  });
  badge(pen,reach(body,[0,.5,1.60],unit([0,.96,1])),.036);
  plate(pen,[0,.483,onFront(0,.483).p[2]+.012],0,-1);
}

function addRear(pen){
  for(const side of [-1,1]){
    const flip=v=>({p:[v.p[0]*side,v.p[1],v.p[2]],n:[v.n[0]*side,v.n[1],v.n[2]]});
    // A red dome stands proud of its chrome surround.
    const cover=(a,b)=>flip(tail.at(a,b,.026*(1-Math.min(1,tailRed.ratio([a,b]))**2)));
    pen.dish(nest((a,b)=>flip(tail.at(a,b)),[tailRed,tailRim]),[[2.05,-.006,2.02,.003,'matte',0x23231f],[2.02,.003,1.80,.014,'chrome',0xf0f2f2],[1.80,.014,1.30,.016,'chrome',silver],[1.30,.016,1.04,.008,'chrome',0x9aa0a2],[1.04,.008,.98,.008,'matte',dark]],36);
    pen.dish(nest(cover,[tailRed]),[[1,.006,.88,.012,'red',0x6c0910],[.88,.012,.62,.012,'red',0x980d16],[.62,.012,.32,.012,'red',0xa8101a],[.32,.012,0,.012,'red',0xb2131d]],36);
    // Half a Union Jack on each side: dark wedges between the red bands.
    const wedge=0x2c0508;
    for(const shape of [[[.044,.118],[-.011,.121],[.043,.086]],[[-.027,.113],[-.042,.107],[.026,.067],[.041,.065]],[[-.050,.092],[-.057,.073],[-.020,.070]],
      [[.016,-.008],[-.003,-.006],[-.056,-.047],[-.051,-.064]],[[-.028,-.005],[-.062,.000],[-.061,-.033]],[[.047,-.020],[.011,-.048],[-.002,-.084],[.050,-.083]]])pen.patch(cover,shape,.0145,'red',wedge);
    for(const line of [[[.062,.041],[-.068,.045]],[[.064,.005],[-.068,.006]],[[.050,.128],[.060,.040],[.070,-.092]]])pen.ribbon(cover,line,.0028,.0145,'red',0x5a070d);
    pen.patch(cover,[[.068,-.115],[.062,-.109],[-.018,-.102],[-.026,-.109],[-.014,-.118],[.062,-.123]],.0150,'chrome',0xcfd4d5);
    // The tailgate opens along a line round the inside of the lamps.
    const seam=(on,points,width=.007)=>pen.ribbon(on,points,width,.0018,'matte',0x23231f);
    seam(onRear,[[side*.600,.612],[side*.597,.558],[side*.572,.541],[side*.480,.534],[side*.352,.532],[0,.532]],.009);
    seam((x,s)=>onTop(side*x,s),[[.603,-1.640],[.622,-1.690],[.628,-1.742]]);
    // Fog lamps in black pods close each end of the lower insert.
    const pod=outline([.522,.282,.10,.045],[[.395,.322],[.470,.327],[.560,.324],[.600,.312],[.610,.288],[.590,.262],[.545,.243],[.470,.237],[.405,.238],[.385,.262],[.383,.300]]);
    pen.dish(nest((x,y)=>flip(onRear(x,y)),[pod]),[[1.02,.004,.96,.020,'gloss',trim],[.96,.020,.86,.020,'gloss',trim],[.86,.020,.78,.008,'matte',black],[.78,.008,0,.008,'matte',black]],28);
    const lens=[[.400,.292],[.412,.303],[.497,.313],[.541,.309],[.549,.297],[.535,.272],[.486,.259],[.410,.258]];
    pen.patch((x,y)=>flip(onRear(x,y)),lens,.013,'red',0x8f0d16);
    pen.patch((x,y)=>flip(onRear(x,y)),lens.map(([x,y])=>[mix(.478,x,.8),mix(.285,y,.7)]),.015,'red',0xa8141d);
    const x=side*.054;
    pen.tube([x,.220,-1.80],[x,.220,-1.992],.034,.036,silver,20,'chrome',false);
    pen.tube([x,.220,-1.992],[x,.220,-1.986],.036,.029,0xf0f2f2,20,'chrome',false);
    pen.tube([x,.220,-1.986],[x,.220,-1.89],.029,.029,0x1b1c1d,20,'matte',false);
    pen.tube([x,.220,-1.91],[x,.220,-1.911],.029,.029,dark,20,'matte');
  }
  // The honeycomb insert arches over the exhausts, and so does the lip.
  const top=curve([[0,.346],[.227,.343],[.363,.338],[.502,.331],[.587,.317],[.618,.290]]);
  const foot=curve([[0,.313],[.088,.307],[.122,.297],[.150,.272],[.172,.243],[.205,.219],[.260,.216],[.433,.226],[.568,.250],[.618,.284]]);
  const strip=(from,to,lift,kind,color,ends=.616)=>{
    const xs=range(49,i=>mix(-ends,ends,i/48));
    for(let i=0;i<48;i++){
      for(const k of [0,.5]){
        const at=[[xs[i],k],[xs[i+1],k],[xs[i+1],k+.5],[xs[i],k+.5]].map(([x,t])=>onRear(x,mix(from(Math.abs(x)),to(Math.abs(x)),t)));
        pen.face(kind,at.map(v=>lifted(v,lift)),at.map(v=>v.n),color);
      }
    }
  };
  strip(foot,top,.003,'matte',0x111213);
  pen.ribbon(onRear,range(49,i=>{const x=mix(-.616,.616,i/48);return [x,foot(Math.abs(x))+.004];}),.010,.007,'gloss',trim);
  comb(pen,onRear,([x,y])=>Math.abs(x)<.375&&y>foot(Math.abs(x))+.010&&y<top(Math.abs(x))-.004,[-.40,.40],[.22,.35],[.050,.0185],.0036,.006,0x33363a);
  // Below the arch the lip is cut away for the pipes.
  strip(x=>.205,x=>Math.max(.205,foot(x)-.024),.0025,'matte',dark,.150);

  // A gloss panel spans the tailgate above the plate, with the badge on it.
  const panel=outline([0,.868,.34,.04],mirrored([[0,.910],[.120,.907],[.220,.901],[.290,.894],[.322,.882],[.341,.858],[.348,.831],[.230,.829],[.115,.829],[0,.829]]));
  pen.dish(nest(onRear,[panel]),[[1.01,.001,.985,.012,'gloss',dark],[.985,.012,.60,.012,'gloss',0x0d0e10],[.60,.012,0,.012,'gloss',0x0d0e10]],48);
  pen.ribbon(onRear,[[-.349,.825],[-.354,.758],[-.348,.706],[-.328,.669],[-.295,.638],[-.244,.619],[-.135,.609],[0,.606],[.135,.609],[.244,.619],[.295,.638],[.328,.669],[.348,.706],[.354,.758],[.349,.825]],.009,.003,'body',tint(paint,.62));
  badge(pen,onRear(0,.870),.031,.013);
  plate(pen,[0,.733,onRear(0,.733).p[2]-.014],-.12,1);
}

function addCabin(pen){
  const angles=[-90,-66,-45,-30,-18,-8,0,8,16,23,30,36,42,49,57,66,74,82,90].map(a=>a*Math.PI/180);
  const lean=(a,b)=>p=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[2]-a[0]);
  // Windows are convex outlines seen from the side, listed anticlockwise.
  const outlines=[
    [[-.407,.966],[.576,.962],[.225,1.262],[.150,1.302],[-.429,1.306]],
    [[-1.139,.976],[-.544,.969],[-.547,1.307],[-.900,1.296],[-1.054,1.280]],
    [[-1.646,.995],[-1.215,.980],[-1.135,1.276],[-1.300,1.272],[-1.425,1.255]],
  ];
  const panes=outlines.map(points=>points.map((a,i)=>lean(points[(i+1)%points.length],a)));
  const screens=[
    {front:true,edges:[p=>-.10-screen(...p),p=>.945-.028*(p[0]/.7)**2-p[1],p=>p[1]-1.352+.030*(p[0]/.6)**2,p=>p[0]-.655+.30*(p[1]-.95)]},
    {front:false,edges:[p=>-.10-backlight(...p),p=>.990-p[1],p=>p[1]-1.270,p=>p[0]-.600+.33*(p[1]-1)]},
  ];
  const shade=base=>p=>tint(base,mix(.6,1.3,clamp((p[1]-.95)/.42,0,1)));
  shell(cabin,1.06,-1.25,.35,angles,range(15,i=>i/14),[0,.18,.34,.44,.51,.57,.63,.69,.75,.81,.87,.94],cell=>{
    let rest=[split(cell,p=>p[1]-.86)[1]].filter(Boolean);
    const window=(edges,colour,field)=>{
      const next=[];
      for(const polygon of rest){
        let inside=polygon;
        for(const edge of edges){
          if(!inside)break;
          const [a,b]=split(inside,edge);
          if(b)next.push(b);
          inside=a;
        }
        // Glass keeps the clean sweep of its own pane at the rounded pillars.
        if(inside&&field)inside=inside.map(({p})=>skin(field,p));
        if(inside)for(const side of [-1,1])pen.skin('glass',inside,colour,side,shade(colour));
      }
      rest=next;
    };
    const n=cell.reduce((sum,v)=>sum.map((c,k)=>c+v.n[k]/4),[0,0,0]);
    if(n[2]>.1&&n[1]<.93)window(screens[0].edges,0x2c3639,screen);
    if(n[2]<-.1&&n[1]<.93)window(screens[1].edges,0x15191b,backlight);
    if(n[0]>.1)for(const [i,pane] of panes.entries())window(pane,i?0x171b1d:0x252d30);
    for(const polygon of rest){
      const exact=polygon.length===4&&rest.length===1?polygon:polygon.map(({p})=>skin(cabin,p));
      for(const side of [-1,1])pen.skin('gloss',exact,black,side);
    }
  });
  // Matte seals frame each side window against the gloss pillars.
  for(const side of [-1,1])for(const points of outlines)pen.ribbon(onGlass(side),points,.012,.003,'matte',0x24272a,true);

  // Bright strip where the glasshouse meets the body, right round the car.
  const known=new Map(),belt=a=>{
    if(known.has(a))return known.get(a);
    let v,y=.95;
    for(let k=0;k<2;k++){
      v=reach(cabin,[0,y,-.4],[Math.cos(a),0,Math.sin(a)]);
      y=onTop(v.p[0],v.p[2]).p[1]+.012;
    }
    known.set(a,v);
    return v;
  };
  const around=range(97,i=>[i/96*Math.PI*2]);
  pen.ribbon(belt,around,.020,.008,'chrome',silver);
  // The panel edge below it hides the coarser grid of the shell.
  pen.ribbon(a=>{const {p,n}=belt(a),out=Math.hypot(n[0],n[2]);return onTop(p[0]+n[0]/out*.022,p[2]+n[2]/out*.022);},around,.044,.003,'body',paint);

  // Wipers rest along the foot of the screen, and one on the tailgate.
  for(const [pivot,tip] of [[[.42,.985],[-.12,1.012]],[[-.10,.990],[-.58,1.000]]]){
    const path=range(6,i=>[mix(pivot[0],tip[0],i/5),mix(pivot[1],tip[1],i/5)]);
    pen.ribbon(onScreen,path,.014,.018,'matte',trim);
    pen.ribbon(onScreen,path.map(([x,y])=>[x,y-.010]),.008,.006,'matte',dark);
  }
  pen.ribbon(onBacklight,range(5,i=>[mix(.01,-.31,i/4),mix(1.022,1.036,i/4)]),.018,.016,'matte',trim);
  pen.dish((r,a)=>onBacklight(.012+.020*r*Math.cos(a),1.018+.020*r*Math.sin(a)),[[1,0,.8,.022,'matte',trim],[.8,.022,0,.024,'matte',trim]],14);

  // The spoiler carries the roof past the rear glass.
  const lip=t=>{
    const x=.505*t,sweep=.055*t*t,join=onRoof(x,-1.33),tip=[x,1.345-.022*t*t,-1.610+sweep];
    return [lifted(join,.001),[x,mix(join.p[1],tip[1],.5)+.006,-1.475+sweep/2],tip,[x,tip[1]-.028,-1.600+sweep],[x,1.262-.02*t*t,-1.44]];
  };
  for(let i=0;i<16;i++){
    const a=lip(i/8-1),b=lip((i+1)/8-1);
    for(let k=0;k<4;k++){
      const normal=k<2?unit([0,1,k?-.18:-.10]):undefined;
      pen.face('gloss',[a[k],b[k],b[k+1],a[k+1]],normal&&range(4,()=>normal),black);
    }
  }
  for(const t of [-1,1]){const e=lip(t);pen.face('gloss',e,range(5,()=>[t,0,0]),black);}
  pen.box([0,1.331,-1.608],[.24,.011,.006],0x4a1013,'red');
  const mast=onRoof(0,-1.13).p,fin=[[-1.065,.002,.018],[-1.10,.016,.024],[-1.15,.024,.022],[-1.20,.022,.014],[-1.215,.002,.010]];
  for(let i=0;i<4;i++)for(const side of [-1,1]){
    const [a,b]=[fin[i],fin[i+1]],foot=([s,,w])=>[side*w,mast[1]-.012,s],crest=([s,h])=>[0,mast[1]+h,s];
    pen.face('gloss',[foot(a),foot(b),crest(b),crest(a)],range(4,k=>k<2?[side,.3,0]:unit([side*.2,1,0])),trim);
  }
  pen.tube([0,mast[1]+.020,-1.185],[0,mast[1]+.108,-1.205],.0055,.0045,trim,8,'matte');

  for(const side of [-1,1]){
    // Rounded mirror caps on a short foot that stands on the door.
    const centre=[side*.880,1.012,.165],foot=onSide(side)(.290,.888).p;
    pen.tube([foot[0]-side*.01,foot[1]-.006,foot[2]],[side*.862,.905,.285],.052,.040,black,14,'gloss');
    pen.tube([side*.860,.900,.285],[side*.872,.965,.262],.034,.036,black,12,'gloss',false);
    const bulge=(i,j)=>{
      const a=i/20*Math.PI*2,b=j/8*Math.PI/2,r=Math.cos(b)**.72;
      const round=t=>Math.sign(t)*Math.abs(t)**.84;
      const d=[round(Math.cos(a))*r*.098,round(Math.sin(a))*r*.083,Math.sin(b)*.190];
      return {p:[centre[0]+side*d[0],centre[1]+d[1]+.05*d[0]-.06*d[2],centre[2]+d[2]-Math.max(0,d[0])*.18],
        n:unit([side*d[0]/.098**2,d[1]/.083**2,d[2]/.190**2+1e-3])};
    };
    for(let i=0;i<20;i++)for(let j=0;j<8;j++){
      const cell=[bulge(i,j),bulge(i+1,j),bulge(i+1,j+1),bulge(i,j+1)];
      pen.face('gloss',cell.map(v=>v.p),cell.map(v=>v.n),black);
    }
    const back=(r,d)=>range(20,i=>{const p=bulge(i,0).p;return [mix(centre[0],p[0],r),mix(centre[1],p[1],r),p[2]-d];});
    const rim=back(1,0),shelf=back(.9,.006),glass=back(.88,.001);
    for(let i=0;i<20;i++){const j=(i+1)%20;pen.face('matte',[rim[i],rim[j],shelf[j],shelf[i]],range(4,()=>[0,0,-1]),trim);}
    pen.face('chrome',glass.map(([x,y,s])=>[x,y,s-.006]),glass.map(()=>[0,0,-1]),0x8e9da4);
  }
}

function addWheels(pen){
  for(const side of [-1,1])for(const axle of axles){
    const rim=(x,r,a)=>[side*(.745+x),tire+r*Math.sin(a),axle+r*Math.cos(a)];
    const turn=(profile,kind,color,sides=28)=>{
      for(let k=0;k<profile.length-1;k++){
        const [x0,r0]=profile[k],[x1,r1]=profile[k+1];
        const slope=unit([r0-r1,x1-x0,0]),out=slope[1]<0||(slope[1]===0&&slope[0]<0)?-1:1;
        const n=a=>[side*slope[0]*out,slope[1]*out*Math.sin(a),slope[1]*out*Math.cos(a)];
        for(let i=0;i<sides;i++){
          const a=i/sides*Math.PI*2,b=(i+1)/sides*Math.PI*2;
          pen.face(kind,[rim(x0,r0,a),rim(x0,r0,b),rim(x1,r1,b),rim(x1,r1,a)],[n(a),n(b),n(b),n(a)],color);
        }
      }
    };
    turn([[-.095,.225],[-.100,.285],[-.080,tire],[.045,tire],[.074,.299],[.092,.270],[.094,.222]],'matte',rubber);
    for(const x of [-.050,-.018,.015])turn([[x-.004,tire+.0008],[x+.004,tire+.0008]],'matte',dark,18);
    // Polished lip, dark barrel, brake disc and caliper behind the spokes.
    turn([[.095,.222],[.092,.216],[.086,.211]],'gloss',0x1a1c1e);
    turn([[.086,.211],[.030,.196]],'gloss',0x17191b);
    turn([[.020,.200],[.020,.145]],'matte',dark);
    turn([[.026,.142],[.026,.070]],'chrome',0x4e5354);
    turn([[.030,.076],[.062,.074],[.066,.066],[.066,0]],'gloss',0x101214,20);
    pen.face('matte',[.6,1,1.4].flatMap(a=>[rim(.034,.150,a)]).concat([1.4,1,.6].map(a=>rim(.034,.095,a))),range(6,()=>[side,0,0]),0x34383a);
    // Five polished loops. Two arms spread from a round end at the hub and a
    // thin arc along the rim joins them. Dark gaps part the loops.
    const half=[[.2075,0,.0045,.089],[.203,.043,.0050,.089],[.190,.083,.0085,.089],[.172,.086,.0125,.088],[.135,.066,.0135,.086],[.104,.047,.0125,.083],[.084,.029,.0110,.080],[.077,.011,.0100,.079]];
    const path=[...half,...half.slice(1).toReversed().map(([r,t,w,x])=>[r,-t,w,x])],size=path.length;
    for(let i=0;i<5;i++){
      const a=i/5*Math.PI*2+Math.PI/2;
      const spot=(r,t,x)=>[side*(.745+x),tire+r*Math.sin(a)+t*Math.cos(a),axle+r*Math.cos(a)-t*Math.sin(a)];
      const section=k=>{
        const [r,t,w,x]=path[k%size],p=path[(k+size-1)%size],q=path[(k+1)%size];
        const l=Math.hypot(q[0]-p[0],q[1]-p[1]),nr=(q[1]-p[1])/l,nt=-(q[0]-p[0])/l;
        return [[-1,-.034],[-1,0],[1,0],[1,-.034]].map(([m,d])=>spot(r+nr*w*m,t+nt*w*m,x+d));
      };
      for(let k=0;k<size;k++){
        const p=section(k),q=section(k+1);
        for(let m=0;m<3;m++)pen.face('gloss',[p[m],p[m+1],q[m+1],q[m]],m===1?range(4,()=>[side,0,0]):undefined,m===1?0xc3c7c6:black);
      }
      pen.tube(rim(.060,.052,a+Math.PI/5),rim(.072,.052,a+Math.PI/5),.009,.008,0x3b3f41,6,'chrome');
    }
    turn([[.066,.032],[.080,.030],[.082,.026]],'chrome',0x9da3a5,20);
    turn([[.082,.026],[.083,0]],'gloss',0x14181d,20);
    letters(pen,(u,v)=>({p:[side*(.745+.085),tire+v,axle-side*u],n:[side,0,0]}),'MINI',-.018,-.006,.012,.009,.0022,0,'chrome',silver);
  }
}

export function createParkedMini(){
  const root=new T.Group();
  root.name='Parked MINI Cooper S';
  const materials={
    body:surface(null,{roughness:.30,metalness:.34}),
    gloss:surface(null,{roughness:.17,metalness:.25}),
    glass:surface(null,{roughness:.08,metalness:.37}),
    matte:surface(null,{roughness:.77,metalness:.035}),
    chrome:surface(null,{roughness:.16,metalness:.86}),
    red:surface(null,{roughness:.20,metalness:.10}),
  };
  // Preserve the model's authored colors through the fleet's paint pipeline.
  for(const material of Object.values(materials))material.name='Parked detail atlas';
  const batch=new Batch(root,materials,Infinity),pen=new Pen(batch);
  addBody(pen);
  addCabin(pen);
  addFront(pen);
  addRear(pen);
  addWheels(pen);
  batch.flush();
  return root;
}
