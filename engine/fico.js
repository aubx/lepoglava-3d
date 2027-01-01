import * as T from 'three';
import {axle,tyreRadius as tyre} from './suspension.js';
import {Coachwork, blend, border, borderSegments, ends, lerp, paintCanvas, piece, profile} from './coachwork.js';
import {textureScale} from './lean.js';
import {broken,wheelPlay} from './wear.js';

const {sin,cos,PI,abs,sqrt,max,min}=Math;
const {smoothstep}=T.MathUtils;
const half=axle/2;
const part=(color,roughness=.54,metalness=.02,extras={})=>new T.MeshStandardMaterial({
  color,roughness,metalness,side:T.DoubleSide,...extras
});
const samples=(count,point)=>Array.from({length:count+1},(_,i)=>point(i/count));

export const colours={zelena:0x228357,vanilija:0xf0dfbb,koralj:0xc9332b,more:0x82bdcc};

function finishes(){
  const paint=new T.MeshPhysicalMaterial({
    color:colours.zelena,side:T.DoubleSide,roughness:.237,metalness:.16,
    clearcoat:.84,clearcoatRoughness:.162
  });
  const lamp=(base,light)=>part(base,.19,.16,{emissive:light,emissiveIntensity:0});
  return {
    paint,chrome:part(0xece9e5,.158,.965),steel:part(0x9d9f99,.344,.66),
    dark:part(0x151718,.74),liner:part(0x241d19,.91),rubber:part(0x292a29,.78),
    dash:part(0x2b2c2d,.62),headlining:part(0xc3c3b6,.85),vinyl:part(0x899ca1,.52),
    glass:part(0x8db7bd,.092,.29,{transparent:true,opacity:.236,depthWrite:false,forceSinglePass:true}),
    brake:lamp(0x73100a,0xff1a06),tail:part(0xcc1510,.23,.27),
    head:lamp(0xecf1e8,0xffebb5),blink:ends.map(()=>lamp(0xff7705,0xffa31b)),
    interiorGlass:part(0x718387,.218,.76),black:part(0x0b0b0a,.9)
  };
}

// Stations (metres): distance along body, half-width at the waist rail,
// bonnet/deck height, crown of the wing, tangent at the top of the body side.
// The 750 LE drawing gives 3.238 m over the bumpers, 1.38 across the wings
// and 1.35 to the roof. Keep the two vehicles' shared wheel stations.
const stations=[
  [-1.433,.443,.632,.627,.556],[-1.409,.52,.695,.692,.60],
  [-1.367,.582,.74,.74,.641],[-1.304,.615,.78,.778,.676],
  [-1.206,.63,.817,.804,.704],[-1.005,.64,.854,.827,.742],
  [-.73,.64,.881,.839,.781],[-.555,.64,.879,.843,.799],
  [-.3,.64,.854,.845,.80],[.25,.64,.854,.845,.80],
  [.64,.633,.864,.845,.796],[.86,.632,.879,.845,.791],
  [1,.632,.894,.845,.781],[1.2,.624,.909,.845,.762],
  [1.3,.619,.914,.837,.733],[1.405,.606,.859,.781,.686],
  [1.47,.59,.805,.73,.652],[1.535,.57,.747,.678,.619],
  [1.588,.539,.694,.632,.586],[1.628,.483,.637,.585,.543],
  [1.658,.426,.571,.528,.49],[1.676,.383,.50,.466,.437],
  [1.686,.35,.437,.412,.393]
];
const front=stations[0][0],back=stations.at(-1)[0];
// Rows of the skin are spaced evenly along the crown line, which keeps them
// close where the nose and the tail turn down to the bumpers.
const along=(()=>{
  const n=1600,z=i=>lerp(front,back,i/n),run=[0];
  const crown=i=>profile(stations,z(i))[1];
  for(let i=1;i<=n;i++)run.push(run[i-1]+Math.hypot(z(i)-z(i-1),crown(i)-crown(i-1)));
  return t=>{
    const at=t*run[n];
    let a=0,b=n;
    while(b-a>1){
      const i=(a+b)>>1;
      if(run[i]<at)a=i;else b=i;
    }
    return lerp(z(a),z(b),(at-run[a])/(run[b]-run[a]));
  };
})();
function top(z,x) {
  const [w,crown,wing,edge]=profile(stations,z);
  const a=abs(x)/w;
  const height=a<.78?lerp(crown,wing,a*a*1.64365):lerp(wing,edge,1-sqrt(max(0,1-((a-.78)/.22)**2)));
  // Shallow ridge pressed into the bonnet, fading before each shut line.
  const ridge=z<-.74?.0065*Math.exp(-((x/.026)**2))*smoothstep(z,front,front+.075)*smoothstep(-z,.74,.82):0;
  return [x,height+ridge,z];
}
// The sills sit just below the hubs. Keep room for the spring travel.
const sill=.25,archR=.32;
const arch=z=>abs(abs(z)-half);
function hem(z){
  const a=arch(z);
  if(a<archR)return sill+sqrt(archR*archR-a*a);
  return sill+.07*(max(0,abs(z)-1.32)/.3)**1.5;
}
function side(z,y,s){
  const [w,,,edge]=profile(stations,z);
  const flare=Math.exp(-((arch(z)/.41)**4));
  const lip=Math.exp(-(((Math.hypot(arch(z),max(0,y-sill))-archR-.011)/.032)**2));
  const swage=Math.exp(-(((y-.607)/.042)**2))*flare;
  // The rear wing rises out of the side just behind the door, then falls
  // away into the tail lamp. Form the crease in the skin itself.
  const line=.366+.28*smoothstep(z,.398,.598)-.068*max(0,(z-.968)/.67)**3;
  const cheek=.024*smoothstep(line-y,-.06,.038)+.0023*Math.exp(-(((y-line)/.026)**2));
  const wing=cheek*smoothstep(z,.378,.558)*smoothstep(-z,-1.59,-1.405)
    *smoothstep(y,sill,sill+.1)*smoothstep(edge-y,0,.08);
  const d=min(1,max(0,(edge-y)/(edge-sill+.005)));
  // Barrelled flank: fullest above the arches, tucked under at the sill.
  return [s*(w+.017*sin(d*PI)-.03*d**3+.003*swage+.009*lip+wing),y,z];
}
const normal=(a,b)=>{
  const n=[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],length=Math.hypot(...n);
  return n.map(v=>v/length);
};

// The engine lid runs from under the rear glass down to the valance over the
// bumper. Fittings are placed by their offset from the centre line and the
// distance down it from the top seam. Level lines follow the crown of the
// deck at that seam and flatten towards the foot, as the pressed louvres do.
const lid=(()=>{
  const seam=1.365,foot=.445,wide=[.431,.426],n=120;
  let a=seam,b=back;
  for(let i=0;i<24;i++){
    const z=(a+b)/2;
    if(top(z,0)[1]>foot)a=z;else b=z;
  }
  const line=samples(n,t=>top(lerp(seam,a,t),0)),run=[0];
  for(let i=1;i<=n;i++)run.push(run[i-1]+Math.hypot(line[i][1]-line[i-1][1],line[i][2]-line[i-1][2]));
  const length=run[n];
  // Slide from the centre line down, and lower on the lid forwards, until
  // the deck or the flank that closes in on it is met.
  function hit(x,down){
    const at=min(length,max(0,down)),i=max(1,run.findIndex(r=>r>=at));
    const [,cy,cz]=blend(line[i-1],line[i],(at-run[i-1])/(run[i]-run[i-1]));
    const turn=at/length*PI/2;
    let lo=0,hi=.5;
    for(let k=0;k<16;k++){
      const t=(lo+hi)/2,y=cy-t*cos(turn),z=cz-t*sin(turn);
      if(top(z,x)[1]>=y&&side(z,y,1)[0]>=abs(x))hi=t;else lo=t;
    }
    return [x,cy-hi*cos(turn),cz-hi*sin(turn)];
  }
  // The same point raised off the skin, with the direction it faces.
  function at(x,down,off=0){
    const p=hit(x,down),step=down<length/2?.012:-.012;
    const lower=hit(x,down+step).map((v,i)=>(v-p[i])*Math.sign(step));
    const n=normal(lower,hit(x+.004,down).map((v,i)=>v-p[i]));
    const point=p.map((v,i)=>v+off*n[i]);
    point.n=n;
    return point;
  }
  return {length,wide,hit,at};
})();

function shell(b,m) {
  const {paint,dark,chrome,black}=m;
  // Concentrate columns beside the bonnet ridge instead of increasing
  // the resolution of the whole shell for a crease only a few cm wide.
  const columns=b.compact?32:52;
  const across=u=>{
    const step=2*u-1;
    return sin(step*PI/2)*(1-.8*Math.exp(-((step/.18)**2)));
  };
  const wing=(u,v)=>{
    const z=along(v),[w]=profile(stations,z);
    return top(z,w*across(u));
  };
  // Leave the dash and seats below the window sills visible from outside.
  b.strip(paint,columns,b.compact?76:132,wing,true,(u,v)=>{
    const [x,,z]=wing(u,v);
    return z<-.63||z>1.24||abs(x)>waist(z)-.05;
  });
  b.box(black,[0,.255,.125],[.987,.07,2.79],.032);
  for(const s of ends){
    b.strip(paint,b.compact?140:232,b.compact?12:24,(u,v)=>{
      const z=along(u);
      return side(z,lerp(hem(z),profile(stations,z)[3],sin(v*PI*.5)),s);
    },s>0);
    for(const zc of [-half,half]){
      const arc=(t,r=archR)=>[zc+r*cos(t*PI),sill+r*sin(t*PI)];
      const contour=(t,r)=>{
        const [z,y]=arc(t,r);
        return side(z,y,s);
      };
      b.strip(black,b.compact?24:36,b.compact?1:2,(u,v)=>{
        const [z,y]=arc(u,b.compact?archR+.004:archR);
        // Keep the liner behind the painted lip through the coarser arch.
        return [s*lerp(.39,abs(side(z,y,s)[0])-.012,v),y,z];
      });
      // Follow each arch rather than filling the luggage well with a box
      // whose front edge can show through the short nose after a collision.
      b.strip(black,b.compact?24:36,1,(u,v)=>{
        const [z,y]=arc(u,v*(archR+.012));
        return [s*.41,y,z];
      });
      b.strip(paint,b.compact?28:40,b.compact?2:4,(u,v)=>{
        const [x,y,z]=contour(u,archR);
        return [x-s*.049*v,y+.004*sin(v*PI),z];
      });
      b.tube(paint,samples(34,u=>contour(u,archR+.008)),.009);
      b.tube(dark,samples(32,u=>contour(u,archR-.001)),.004);
    }
    const edge=(z,y,depth=.002)=>{
      const v=side(z,y,s);v[0]+=s*depth;return v;
    };
    b.tube(paint,samples(22,t=>edge(lerp(-.683,.683,t),sill+.017)),.015);
    // The door opens close behind the front arch and well ahead of the rear one.
    const seam=[[doorFront,.764],[doorFront-.003,.60],[doorFront+.004,.43],[-.642,.349],[-.608,.309],
      [-.55,.291],[-.4,.287],[.14,.287],[.255,.295],[.303,.319],[.328,.374],[doorRear,.50],[doorRear,.764]];
    // Retain the rounded corners of the long door seam in close views.
    b.tube(dark,seam.map(([z,y])=>edge(z,y)),.0026,false,b.compact?20:0,6,!b.compact);
    for(const z of [doorFront,doorRear]) {
      const [w,,,edgeY]=profile(stations,z);
      b.tube(dark,samples(9,t=>{
        const pt=top(z,s*lerp(w*.9999,waist(z),t*t));
        return [pt[0]+s*.002,pt[1]+.002,pt[2]];
      }),.0034);
      b.rod(dark,side(z,edgeY,s),edge(z,.76),.0029);
    }
    const hz=doorRear-.145,hx=edge(hz,.762)[0];
    b.oval(dark,[hx,.762,hz],[.003,.023,.091],null,b.compact?14:22);
    b.tube(chrome,[[hx,.767,hz-.097],[hx+s*.027,.775,hz-.062],[hx+s*.03,.776,hz+.031],[hx+s*.004,.774,hz+.06]],.011);
    b.disc(chrome,[hx+s*.012,.767,hz+.069],.017,.02,[0,PI/2,0]);
    b.disc(dark,[hx+s*.024,.767,hz+.069],.007,.003,[0,PI/2,0]);
  }
  for(const s of ends) {
    const z=s===1?back:front;
    const [w,,,height]=profile(stations,z);
    // The nose panel bows forwards. Only a low valance is left under the lid.
    const bow=s<0?.029:.006;
    // Share the columns of the deck, so the two panels meet without slivers.
    b.strip(paint,columns,s<0?(b.compact?18:32):(b.compact?7:14),(u,v)=>{
      const x=w*across(u);
      const y=lerp(hem(z),top(z,x)[1],v);
      // The LE's lower pressing steps down at the centre, above the bumper.
      const step=.39+.052*smoothstep(abs(x),.147,.22);
      const stamp=s<0?.013*smoothstep(step-y,-.011,.01)*smoothstep(y,.353,.391)*smoothstep(w-abs(x),0,.035):0;
      return [x,y,z+s*bow*(1-across(u)**2)*sin(v*PI)-stamp];
    },s<0);
    for(const dir of ends){
      b.strip(paint,b.compact?6:12,b.compact?5:8,(u,v)=>{
        const y=lerp(hem(z),height,v);
        return blend(side(z,y,dir),[dir*w,y,z],u);
      });
    }
  }
  const lip=front+.023,cowl=-.746;
  const hood=(z,f)=>{
    const [x,y]=top(z,f*(.387+.176*(z-lip)));
    return [x,y+.003,z];
  };
  for(const s of ends)b.tube(dark,samples(31,t=>hood(lerp(lip,cowl,t),s)),.0023);
  for(const z of [lip,cowl])b.tube(dark,samples(24,t=>hood(z,2*t-1)),.0025);
  for(const s of ends)b.oval(dark,top(-.733,s*.163),[.007,.009,.006],null,10);
}

// A single four-sided shell shares all twelve seams. The long roof rolls into
// a short rear glass, the windscreen bows forward, and the pillars toe in.
const cabin=[-.655,1.295],doorFront=-.66,doorRear=.335;
function cab(s,u,t){
  const mid=1-s*s,crown=1-s**4;
  const z0=cabin[0]+.265*t-mid*(.06+.017*sin(PI*t));
  const z1=cabin[1]-.15*t-.17*t*t+mid*.045;
  const taper=(1-u)**3,tail=u**4;
  const w=lerp(.603-.051*taper-.061*tail,.523-.035*taper-.06*tail,t)+.019*sin(t*PI);
  const y=lerp(.83+.01*(2*u-1)**2,1.227-.075*u,t)
    +(.03+.03*u*(1-t)+.032*t)*crown
    +.095*sin(PI*u)**.76*t;
  return [w*s,y,lerp(z0,z1,u)];
}
// Half-width of the cabin where it meets the body.
const waist=z=>cab(1,min(1,max(0,(z-cabin[0])/(cabin[1]-cabin[0]))),0)[0];

// Glazed part of the windscreen face, shared with the inner seal.
const screen=[.05,.95,.099,.875,.14,.264];
function greenhouse(b,outer,m) {
  const {paint,glass,dark,chrome,steel}=m;
  const rim=border(0,1,0,1,0,0,b.compact);
  // The plain rubber gasket follows the curved glass right into the corners.
  function window(map,uv,offset,flip=false,thickness=.011) {
    const n=rim.length;
    const p=(u,v,d=0)=>map(u,v).map((x,i)=>x+d*offset[i]);
    const inner=border(...uv,b.compact);
    const frame=(u,t)=>{
      const i=Math.round(u*n)%n,[x,y]=blend(rim[i],inner[i],t);
      return p(x,y);
    };
    b.strip(paint,n,b.compact?3:6,frame,flip);
    b.tube(dark,inner.map(([x,y])=>p(x,y,.002)),thickness,true,n,8,false);
    // Fan originates inside the curved face. Intermediate rings preserve the
    // compound curvature and keep the glass out of the paint and gasket.
    outer.strip(glass,n,b.compact?4:9,(u,t)=>{
      const [x,y]=blend([.5,.5],inner[Math.round(u*n)%n],t);
      return p(x,y);
    },!flip);
  }
  window((u,v)=>cab(u*2-1,0,v),screen,[0,0,-1],true,.014);
  window((u,v)=>cab(u*2-1,1,v),[.107,.893,.121,.857,.125,.24],[0,0,1],false,.013);
  const frameSegments=borderSegments(b.compact);
  b.strip(paint,4*frameSegments,b.compact?18:32,(u,v)=>{
    const point=cab(2*u-1,v,1);
    // Match the straight segments of each window frame at the shared edge.
    const blendAtEnd=Math.max(0,1-10*Math.min(v,1-v));
    if(blendAtEnd===0)return point;
    const edge=v<.5?0:1;
    const station=u*frameSegments, segment=Math.min(frameSegments-1,Math.floor(station));
    const a=2*segment/frameSegments-1;
    const chord=blend(cab(a,edge,1),cab(a+2/frameSegments,edge,1),station-segment);
    const curve=cab(2*u-1,edge,1);
    return point.map((value,i)=>value+(chord[i]-curve[i])*blendAtEnd);
  },true);
  for(const s of ends) {
    const at=(u,v)=>cab(s,u,v);
    const pillar=v=>(doorRear-at(0,v)[2])/(at(1,v)[2]-at(0,v)[2]);
    const door=(u,v)=>at(u*pillar(v),v);
    // Clip the lower corner of the rear quarterlight, keeping the outer
    // edge of its painted frame on the C-pillar.
    const rear=(u,v)=>{
      const cut=.275*max(0,1-v/.453)*u**3*min(1,(1-u)/.15);
      return at(lerp(pillar(v),1,u-cut),v);
    };
    window(door,[.062,.951,.117,.891,.081,.19],[s,0,0],s>0);
    window(rear,[.055,.857,.125,.869,.114,.21],[s,0,0],s>0);
    b.tube(dark,samples(18,t=>at(pillar(t),t)),.0027);
    for(const [delta,material,r] of [[0,dark,.009],[s*.009,chrome,.005]]){
      b.tube(material,samples(10,t=>{
        const v=lerp(.121,.88,t);
        const p=at((-.268-at(0,v)[2])/(at(1,v)[2]-at(0,v)[2]),v);
        p[0]+=delta;
        return p;
      }),r);
    }
    const gutter=samples(18,t=>at(0,t*.894)).concat(samples(33,t=>at(lerp(.014,.95,t),.978-.075*(1-t)**8)),
      samples(12,t=>at(.95+t*.04,.965-.703*t)));
    b.tube(paint,gutter,.009);
    b.tube(paint,samples(42,t=>at(t,.061)),.007);
    // Join the engine lid to the rising flanks of the C-pillar.
    b.strip(paint,b.compact?28:44,b.compact?3:6,(u,v)=>{
      const point=at(u,0);
      return blend(point,top(point[2],point[0]),v);
    });
  }
  for(const u of [0,1]) {
    b.strip(paint,b.compact?26:40,b.compact?3:5,(t,v)=>{
      const p=cab(2*t-1,u,0);
      return blend(p,top(p[2],p[0]),v);
    });
  }
  for(const base of [-.046,.64]){
    const place=(s,t)=>{
      const p=cab(s,0,t);
      p[2]-=.008;
      return p;
    };
    const pivot=place(base-.39,.085);
    pivot[2]-=.011;
    b.rod(chrome,pivot,place(base-.174,.212),.0062);
    b.rod(dark,place(base-.174,.212),place(base-.06,.207),.0058);
    b.tube(dark,samples(8,t=>place(lerp(base-.456,base+.206,t),.214-.021*t)),.006);
    b.disc(steel,pivot,.014,.025);
  }
}

export const registration='LP-1399AD';
export const floorLift=.04;

// Draw every mip level again from the artwork. Halving a finished bitmap
// greys the strokes until the plate cannot be read from the chase camera.
function plateTexture(width,height,[w,h],paint){
  // Starting at the phone's texture limit keeps the chain intact, because a
  // base level resized afterwards no longer matches the levels below it.
  const fit=textureScale(width,height),levels=[];
  for(let cw=Math.round(width*fit),ch=Math.round(height*fit);;cw=max(1,cw>>1),ch=max(1,ch>>1)){
    const canvas=document.createElement('canvas');
    canvas.width=cw;canvas.height=ch;
    const ctx=canvas.getContext('2d');
    ctx.scale(cw/w,ch/h);
    paint(ctx,cw/w);
    levels.push(canvas);
    if(cw===1&&ch===1)break;
  }
  const texture=new T.CanvasTexture(levels[0]);
  texture.mipmaps=levels;
  texture.generateMipmaps=false;
  texture.colorSpace=T.SRGBColorSpace;
  texture.anisotropy=16;
  return texture;
}

// Croatian plates at their real size: 520 x 110 mm in front and the
// narrow two-line 280 x 200 mm plate on the tail.
const plateSize={front:[.52,.11],rear:[.28,.2]};
function identification(rear) {
  const [district,number]=registration.split('-');
  const serial=number.replace(/^(\d+)/,'$1-');
  const [w,h]=rear?[560,400]:[1040,220];
  const map=plateTexture(rear?448:1024,rear?320:216,[w,h],(ctx,scale)=>{
    ctx.fillStyle='#fbfaf5';ctx.fillRect(0,0,w,h);
    ctx.strokeStyle='#101214';ctx.lineWidth=10;ctx.strokeRect(6,6,w-12,h-12);
    ctx.fillStyle='#1b3f8f';ctx.fillRect(11,11,70,h-22);
    if(scale>.2){
      const cy=rear?74:62;
      ctx.fillStyle='#ffd94a';
      for(let i=0;i<12;i++){
        const a=i/6*PI;
        ctx.beginPath();ctx.arc(46+21*cos(a),cy+21*sin(a),3.4,0,PI*2);ctx.fill();
      }
      ctx.fillStyle='#fff';ctx.font='bold 38px Arial';ctx.textAlign='center';
      ctx.fillText('HR',46,h-26);
    }
    ctx.textAlign='left';
    // Thicken the strokes where a letter is only a few pixels tall.
    ctx.fillStyle=ctx.strokeStyle='#08090b';
    const bold=scale<.5?min(13,1/scale):0;
    ctx.lineJoin='round';
    const write=(text,x,y,width)=>{
      if(bold){ctx.lineWidth=bold;ctx.strokeText(text,x,y,width);}
      ctx.fillText(text,x,y,width);
    };
    const size=rear?205:170;
    ctx.font='bold '+size+'px Arial';
    const [x,y,d]=rear?[410,50,19]:[352,58,17];
    for(let u=0;u<5;u++)for(let v=0;v<5;v++){
      ctx.fillStyle=(v+u)%2?'#ffffff':'#d0181c';
      ctx.fillRect(x+u*d,y+v*d,d,d);
    }
    ctx.fillStyle='#2671b2';ctx.fillRect(x,y-d*.78,5*d,d*.78);
    ctx.fillStyle='#08090b';
    if(rear){
      write(district,134,178,250);
      write(serial,98,374,448);
    }else{
      write(district,108,174,222);
      write(serial,462,174,556);
    }
  });
  return part(0xffffff,.45,.04,{map,emissiveMap:map,emissive:0xfff6df,emissiveIntensity:rear?.13:.045});
}

// The three badges share one finish and draw, but have separate rigid mounts
// so the two ends of the engine lid can move independently in a collision.
function badges(b){
  const rows=['frontBadge','rearBadge','modelBadge'];
  const map=paintCanvas(512,384,c=>{
    const ink='#111412',metal='#eeeee9';
    c.fillStyle=ink;c.fillRect(0,0,512,384);
    c.translate(16,14);
    c.textAlign='center';c.textBaseline='middle';
    c.font='900 85px Arial';
    c.fillStyle=c.strokeStyle=metal;
    for(const row of rows){
      if(row!=='frontBadge'){
        c.lineWidth=6;c.strokeRect(7,7,466,86);
      }
      if(row==='modelBadge'){
        // Squared, leaning numerals and reversed LE on the silver field.
        c.transform(1,0,-.10,1,5,0);
        c.fillRect(292,8,178,84);
        c.beginPath();
        c.moveTo(23,19);c.lineTo(106,19);c.lineTo(106,29);c.lineTo(67,81);
        c.lineTo(26,81);c.lineTo(69,31);c.lineTo(23,31);c.fill();
        c.fillRect(116,19,78,12);c.fillRect(116,28,32,28);
        c.fillRect(116,44,78,12);c.fillRect(162,52,32,26);c.fillRect(116,69,78,12);
        c.fillRect(205,19,77,62);
        c.fillStyle=ink;c.fillRect(237,30,13,40);
        c.fillRect(311,19,32,62);c.fillRect(341,68,35,13);
        c.fillRect(387,19,32,62);
        for(const y of [19,44,68])c.fillRect(417,y,39,13);
      }else{
        c.lineWidth=3;c.fillText('ZASTAVA',240,54,422);c.strokeText('ZASTAVA',240,54,422);
      }
      c.translate(0,128);
    }
  });
  const material=part(0xffffff,.305,.19,{map});
  return (name,at,w,h,rotation)=>{
    const face=new T.PlaneGeometry(w,h),uv=face.attributes.uv;
    const y=rows.indexOf(name)*128+14;
    for(let i=0;i<uv.count;i++)uv.setXY(i,(16+480*uv.getX(i))/512,1-(y+100*(1-uv.getY(i)))/384);
    b.damagePart=name;
    b.add(material,face,at,rotation);
  };
}

function headlampGlass() {
  // Draw the pressed optic: horizontal steps split the plate into groups of
  // fine vertical prisms, with the reflector visible through the smooth centre.
  return paintCanvas(192,192,(ctx,w,h)=>{
    const image=ctx.createImageData(w,h);
    const rows=[-1,-.66,-.3,-.094,.12,.43,.72,1];
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
      const x=2*i/(w-1)-1,y=2*j/(h-1)-1,dist=Math.hypot(x,y);
      const row=rows.findIndex(edge=>y<edge);
      const seam=rows.some(edge=>abs(y-edge)<.009);
      const prism=cos(x*(row%2?54:69)+row*.47);
      const smooth=1-.81*Math.exp(-((x/.27)**2+(y/.21)**2));
      const well=Math.exp(-((x/.26)**2+(y/.22)**2));
      const shade=Math.round(165+17*prism*smooth-(seam?17:0)-29*well+54*y
        +24*sin(6.7*y+1.4*x)-13*cos(4*x-1.6)*cos(y*4)+44*Math.exp(-((y+.74)**2)/.058)
        -33*Math.exp(-(((dist-.9)/.09)**2))+16*cos((x-.22)*11+y*3));
      const k=(j*w+i)*4;
      image.data[k]=shade;
      image.data[k+1]=shade+8;
      image.data[k+2]=shade+12;
      image.data[k+3]=255;
    }
    ctx.putImageData(image,0,0);
  });
}

function roundLens(b,material,x,y,z,radius,depth) {
  const size=b.compact?28:40, rings=b.compact?4:6;
  const vertices=[0,0,-depth],uv=[.5,.5],faces=[];
  for(let ring=1;ring<=rings;ring++){
    const r=ring/rings;
    for(let i=0;i<size;i++){
      const angle=2*PI*i/size, u=r*cos(angle),v=r*sin(angle);
      vertices.push(radius*u,radius*v,-depth*(1-r*r));
      uv.push(.5-.5*u,.5+.5*v);
      const start=1+(ring-1)*size, at=start+i, next=start+(i+1)%size;
      if(ring===1)faces.push(0,next,at);
      else faces.push(at-size,next-size,at,at,next-size,next);
    }
  }
  const lens=new T.BufferGeometry();
  lens.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  lens.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  lens.setIndex(faces);
  lens.computeVertexNormals();
  b.add(material,lens,[x,y,z]);
}

function fittings(b,m) {
  const {paint,chrome,steel,black,head,tail,brake,blink,dark,rubber}=m;
  const plaque=badges(b);
  head.map=headlampGlass();
  head.emissiveMap=head.map;
  for(const s of ends){
    b.damagePart=s===-1?'frontBumper':'rearBumper';
    // The tail overhangs the axle further than the nose does.
    const y=bumperY,[reach,bow,wrap,wide]=s===-1?[1.491,.035,.15,.633]:[1.713,.055,.2,.625];
    const bumper=u=>[wide*sin(u*1.52),y+.016*u**6,s*(reach-bow*u*u-wrap*abs(u)**6.4)];
    const segments=b.compact?16:20;
    const section=(x,v)=>{
      const [a,y,z]=bumper(x);
      const angle=Math.atan2(2*bow*x+6.4*wrap*Math.sign(x)*abs(x)**5.4,1.52*wide*cos(x*1.52));
      const u1=cos(v*PI*2),v1=sin(v*PI*2);
      const d=(.015+.002*cos(v*PI*4))*Math.sign(u1)*abs(u1)**.45;
      return [a+d*sin(angle),y+.036*Math.sign(v1)*abs(v1)**.63,z+s*d*cos(angle)];
    };
    b.strip(chrome,b.compact?32:84,segments,(u,v)=>section(u*2-1,v));
    for(const dir of ends){
      b.strip(chrome,segments,1,(u,v)=>v?bumper(dir):section(dir,u));
      b.rod(black,[dir*.347,y,s*(reach-.19)],[dir*.347,y,s*(reach-.005)],.024);
      b.disc(chrome,[dir*.31,y+.003,s*(reach+.012)],.009,.008);
    }
  }
  for(const [i,s] of ends.entries()){
    // Lamps ride high on the wings, above the arches.
    const [hx,y,z]=headlamp,x=s*hx;
    b.damagePart=i===0?'leftHead':'rightHead';
    // Fair the headlight into the wing behind its chrome bezel.
    b.strip(paint,b.compact?28:40,b.compact?4:8,(u,v)=>{
      const a=2*PI*u,up=sin(a),r=.101+.0105*sin(min(1,v*1.6)*PI*.5)+.004*v;
      return [x+r*cos(a),y+r*up-.015*v*v,z+.024+v*(.135+.037*up)];
    });
    b.disc(steel,[x,y,z+.026],.098,.041);
    b.disc(chrome,[x,y,z+.017],.10,.023);
    b.ring(dark,[x,y,z+.014],.099,.0036);
    b.ring(chrome,[x,y,z+.004],.095,.0068);
    b.ring(steel,[x,y,z],.088,.0021);
    roundLens(b,head,x,y,z,.087,.013);
    b.disc(steel,[x+.085*s,y-.046,z+.003],.0024,.002);
    const ix=s*.513,iy=.484,iz=-1.435;
    b.disc(paint,[ix,iy,iz+.05],.047,.075);
    b.disc(dark,[ix,iy,iz+.011],.046,.014);
    b.disc(steel,[ix,iy,iz+.024],.042,.044);
    b.ring(chrome,[ix,iy,iz+.003],.036,.0032);
    roundLens(b,blink[i],ix,iy,iz,.035,.017);
    for(const offset of [-.018,-.009,0,.009,.018]){
      const span=sqrt(.031**2-offset**2)*.92;
      b.tube(blink[i],samples(4,t=>{
        const u=(2*t-1)*span;
        return [ix+u,iy+offset,iz-.017*(1-(u*u+offset*offset)/.035**2)];
      }),.0009,false,4,4);
    }

    // A slim alloy shield carries the one-piece lens round the corner of the
    // wing: amber over red, with a square reflector at the foot.
    b.damagePart=i===0?'leftTail':'rightTail';
    const rotation=[-.2,s*.42,0],attitude=new T.Euler(...rotation);
    const anchor=new T.Vector3(s*tailLamp[0],tailLamp[1],tailLamp[2]);
    const lamp=(x,y,z)=>new T.Vector3(x,y,z).applyEuler(attitude).add(anchor).toArray();
    b.box(paint,lamp(0,.004,-.049),[.094,.204,.118],.029,rotation);
    // The shield has an arched head and comes to a point at its fixing screw.
    const shield=(material,grow,from,to)=>{
      const w=.042+grow,head=.105+grow,r=.037+grow;
      const arc=(x,turn)=>samples(b.compact?3:5,t=>[x+r*cos(turn+t*PI/2),head-r+r*sin(turn+t*PI/2)]);
      const outline=[[w,-.074],...arc(w-r,0),...arc(r-w,PI/2),[-w,-.074],[-.012,-.094-grow],[0,-.097-grow],[.012,-.094-grow]];
      b.strip(material,outline.length,2,(u,v)=>{
        const [x,y]=outline[Math.round(u*outline.length)%outline.length];
        return v===1?lamp(0,0,to):lamp(x,y,v?to:from);
      });
    };
    shield(dark,.004,.006,.02);
    shield(steel,0,.016,.021);
    b.disc(dark,lamp(0,-.086,.0215),.004,.004,rotation);
    // The lens rises off the shield on rounded shoulders, under an arched
    // top. Heights run from -1 at its foot to 1 at the crown of the arch.
    const wide=.034,high=.084,deep=.034,centre=.012,spring=1-wide/high,split=.2;
    const lens=(material,heights)=>b.strip(material,b.compact?8:14,heights.length-1,(u,v)=>{
      const t=heights[Math.round(v*(heights.length-1))];
      const outline=sqrt(max(0,1-(max(0,t-spring)/(1-spring))**2-(max(0,-.92-t)/.08)**2));
      const shoulder=x=>Math.sign(x)*abs(x)**.56;
      return lamp(wide*outline*shoulder(cos(u*PI)),centre+high*t,.018+deep*sqrt(outline)*shoulder(sin(u*PI)));
    });
    lens(brake,b.compact?[-1,-.97,-.92,split]:[-1,-.985,-.955,-.92,-.4,split]);
    lens(blink[i],b.compact?[split,spring,.8,.93,1]:[split,spring,.75,.85,.93,.975,1]);
    b.box(steel,lamp(0,centre-high+.033,.05),[.050,.055,.008],.004,rotation);
    b.box(tail,lamp(0,centre-high+.033,.054),[.046,.051,.007],.004,rotation);
  }
  // Slim later 750 nose badge with painted centre and raised lettering.
  b.damagePart='frontBadge';
  const [,by,bz]=frontBadge;
  b.disc(paint,[0,by,bz+.021],.060,.038);
  b.ring(dark,[0,by,bz+.002],.061,.005);
  b.ring(steel,[0,by,bz-.002],.061,.0009);
  plaque('frontBadge',[0,by,bz-.004],.118,.025,[0,PI,0]);
  b.damagePart='frontPlate';
  b.box(dark,[0,frontPlate[1]-.001,frontPlate[2]+.008],[plateSize.front[0]+.014,plateSize.front[1]+.014,.014],.006);
  b.add(identification(false),new T.PlaneGeometry(...plateSize.front),frontPlate,[0,PI,0]);

  b.damagePart='panel';
  const facing=n=>[-Math.atan2(n[1],n[2]),Math.asin(n[0]),0];
  // Move a point on the lid up its slope and out from the skin.
  const slide=(p,up,out=0)=>{
    const [,ny,nz]=p.n,l=Math.hypot(ny,nz);
    return [p[0],p[1]+(up*nz+out*ny)/l,p[2]+(out*nz-up*ny)/l];
  };
  // The shut line runs right round the lid, down to the valance.
  const rim=border(0,1,0,1,.045,.07,b.compact);
  b.tube(dark,rim.map(([u,v])=>lid.at((2*u-1)*lerp(lid.wide[1],lid.wide[0],v),(1-v)*lid.length,b.compact?.0012:.0004)),
    .003,true,rim.length,b.compact?4:6,false);
  // The plate hangs under a domed lamp hood, whose foot rests on its frame.
  const [plateWide,plateHigh]=plateSize.rear,hoodFoot=plateDrop-plateHigh/2-.012,hood=[.10,.057,.055];
  for(const s of ends) {
    // Each strap hinge reaches over the seam from the panel under the glass.
    const strap=lid.at(s*.2,.02,.005),[pitch]=facing(strap.n),pin=slide(strap,.04,.004);
    b.box(paint,strap,[.024,.09,.014],.006,[pitch,0,0]);
    b.rod(steel,[pin[0]-.015,pin[1],pin[2]],[pin[0]+.015,pin[1],pin[2]],.006);
    // Eighteen fine louvres a side are pressed out of the lid and open
    // downwards. The top one is a short slot inboard of the hinge. Lower
    // down the banks step outwards round the lamp hood and then the plate.
    for(let j=0;j<18;j++){
      const down=.042+j*.022,reach=.020,above=hoodFoot-down-reach,nu=b.compact?8:12;
      const inner=above<.003?plateWide/2+.022:max(.04,hood[0]*sqrt(max(0,1-(above/hood[1])**2))+.022);
      const outer=j?.355-.04*j/17:.167;
      const [brow,edge,foot]=[0,.0135,reach].map(drop=>samples(nu,u=>lid.hit(s*lerp(inner,outer,u),down+drop)));
      const out=edge.map((p,i)=>{
        const k=min(i,nu-1);
        return normal(p.map((v,c)=>v-brow[i][c]),edge[k+1].map((v,c)=>s*(v-edge[k][c])));
      });
      const lift=(row,i,h=.001)=>row[i].map((v,c)=>v+h*out[i][c]);
      // The pressing fades out at both ends of the slot.
      const lip=edge.map((p,i)=>lift(edge,i,.001+.008*sqrt(min(1,i/nu*9,(1-i/nu)*9))));
      const column=u=>Math.round(u*nu);
      b.strip(paint,nu,1,(u,v)=>v?lip[column(u)]:lift(brow,column(u)));
      b.strip(black,nu,1,(u,v)=>v?lift(foot,column(u)):lip[column(u)]);
    }
  }
  b.damagePart='rearPlate';
  // The plate hangs flat on the lid between the lower louvres.
  const [upper,lower]=ends.map(s=>lid.hit(0,plateDrop+s*plateHigh/2));
  const tilt=Math.atan2(upper[2]-lower[2],upper[1]-lower[1]);
  const proud=d=>[0,rearPlate[1]-sin(tilt)*d,rearPlate[2]+cos(tilt)*d];
  b.box(dark,proud(.004),[plateWide+.016,plateHigh+.018,.03],.011,[tilt,0,0]);
  b.add(identification(true),new T.PlaneGeometry(plateWide,plateHigh),proud(.0205),[tilt,0,0]);
  // Its lamp shines down from under the hood.
  const plateLamp=lid.at(0,hoodFoot),[lampPitch]=facing(plateLamp.n);
  const dome=new T.SphereGeometry(1,b.compact?14:22,b.compact?4:7,0,2*PI,0,PI/2).scale(...hood);
  b.add(chrome,dome,slide(plateLamp,0,.006),[lampPitch,0,0]);
  b.box(biscuitWhite,slide(plateLamp,-.001,.022),[.15,.008,.034],.003,[lampPitch,0,0]);
  b.damagePart='panel';
  // A short turn handle under the plate releases the lid.
  const latch=lid.at(0,lid.length-.05),[latchPitch]=facing(latch.n);
  b.box(dark,slide(latch,0,.002),[.022,.034,.012],.005,[latchPitch,0,0]);
  b.tube(chrome,[slide(latch,.008,.012),slide(latch,-.012,.022),slide(latch,-.038,.018)],.006,false,8,7);
  b.disc(steel,slide(latch,.009,.013),.006,.004,[latchPitch,0,0]);
  b.box(black,slide(latch,.009,.016),[.007,.0015,.002],0,[latchPitch,0,0]);
  for(const s of ends){
    b.strip(rubber,7,5,(u,v)=>{
      const x=s*(.50+.148*u);
      return [x,.175+.125*v+.013*(2*u-1)**2,1.358+.037*(1-v)**2+.027*u];
    },s<0);
  }
  for(const [name,w] of [['rearBadge',.161],['modelBadge',.146]]){
    const at=fittingAnchors[name];
    plaque(name,at,w,.032,facing(at.n));
  }
  b.damagePart=null;
  b.rod(steel,[-.367,.27,1.4],[-.348,.285,1.665],.024,.022,14);
  b.disc(black,[-.348,.285,1.666],.018,.004);
}
const biscuitWhite=part(0xece2d2,.34,.25);
// Positions shared with the damage model, which pivots these fittings.
const bumperY=.359,headlamp=[.491,.658,-1.449],tailLamp=[.495,.529,1.603];
// Distances down the engine lid from its top seam.
const plateDrop=.345,badgeDrop=lid.length-.061;
const frontBadge=[0,.576,-1.469],frontPlate=[0,.299,-1.517],rearPlate=lid.hit(0,plateDrop);
export const fittingAnchors={bumperY,headlamp,tailLamp,frontBadge,frontPlate,rearPlate,
  rearBadge:lid.at(-.273,badgeDrop,.005),modelBadge:lid.at(.273,badgeDrop,.005)};

function wheels(parent,m,compact) {
  const wheels=[];
  const base=new T.Group();
  const b=new Coachwork(base,compact);
  const {rubber,dark,steel,black}=m;
  // A revolved cross section with a flat tread, rounded shoulders and the
  // correct small steel rim. The outer face points down the local +X axis.
  const contour=[
    [.158,-.062],[.211,-.074],[.246,-.065],[.263,-.05],[tyre,-.039],
    [tyre,.039],[.263,.05],[.246,.065],[.211,.074],[.158,.062],[.158,-.062]
  ].map(p=>new T.Vector2(...p));
  const tyreSegments=compact?36:48, rot=[0,PI/2,0];
  b.add(rubber,new T.LatheGeometry(contour,tyreSegments).rotateZ(-PI/2));
  for(let i=-2;i<=2;i++){
    const at=[i*.019,0,0];
    if(compact){
      // Only the crown of the tread rib rises above the tyre. Align the
      // angular segments with the tyre so the cut edges stay inside it.
      b.add(dark,new T.TorusGeometry(tyre-.0017,.0025,2,tyreSegments,2*PI,-PI/3,2*PI/3),at,rot);
    }else{
      b.ring(dark,at,tyre-.0017,.0025,rot);
    }
  }
  for(const r of [.184,.198,.229,.236])b.ring(rubber,[.07,0,0],r,.002,rot,compact?32:40);
  b.disc(black,[0,0,0],.163,.073,rot,compact?18:32);
  // Pressed steel dish with a rolled edge, four exposed bolts and a dust cap.
  const dish=[
    [.161,.057],[.159,.068],[.153,.070],[.150,.061],[.146,.053],[.125,.039],
    [.114,.042],[.101,.054],[.086,.066],[.075,.069],[.069,.070],[.064,.065],
    [.060,.058],[.035,.059],[.032,.070],[.018,.073],[0,.073]
  ].map(p=>new T.Vector2(...p));
  b.add(steel,new T.LatheGeometry(dish,tyreSegments).rotateZ(-PI/2));
  b.ring(steel,[.065,0,0],.156,.006,rot);
  if(!compact)b.ring(steel,[.057,0,0],.142,.002,rot);
  b.disc(dark,[.073,0,0],.034,.010,rot);
  b.disc(steel,[.077,0,0],.030,.016,rot);
  b.oval(steel,[.084,0,0],[.008,.026,.026],null,16);
  for(let i=0;i<4;i++){
    const a=PI*.5*(i+.5),y=.049*sin(a),z=.049*cos(a);
    b.disc(dark,[.065,y,z],.0125,.009,rot,14);
    b.disc(steel,[.071,y,z],.0097,.011,rot,6);
    b.disc(dark,[.066,.070*sin(a+PI/4),.070*cos(a+PI/4)],.006,.010,rot,12);
  }
  b.disc(black,[.063,.128,0],.005,.028,rot,8);
  b.finish();
  for(const s of ends)for(const front of [true,false]){
    const rack=new T.Group(),hub=new T.Group();
    rack.position.set(s*.58,tyre,(front?-1:1)*half);
    const mesh=base.clone();
    if(s<0)mesh.rotation.y=PI;
    hub.add(mesh);rack.add(hub);parent.add(rack);
    wheels.push({rack,hub,front,side:s});
  }
  // The driven rear wheels can spin faster than the car moves.
  return (steer,distance,travel,spin=0,play=0,broken=false)=>{
    for(const [i,{rack,hub,front,side}] of wheels.entries()){
      rack.position.y=tyre+(travel?.[i]||0);
      if(front)rack.rotation.y=-steer;
      const roll=-(distance+(front?0:spin))/tyre;
      let toe=0,camber=0,outboard=0;
      if(play){
        // The wheel slips out along the axle and wobbles once per turn.
        // The sprung rack still carries the wheel through steering and bumps.
        const phase=roll+i*1.7,wobble=play*(front?.105:.075);
        toe=-side*play*(front?.075:.03)+wobble*cos(phase);
        camber=side*(play*(front?.115:.075)+(broken?.13:0))+wobble*sin(phase);
        outboard=side*(play*((front?.12:.10)+.012*cos(phase))+(broken?.095:0));
      }
      hub.position.x=outboard;
      hub.rotation.set(roll,toe,camber,'YZX');
    }
  };
}


function cushion(b,vinyl,cloth,piping,point,width,length,thickness,backrest=false) {
  function surface(u,v,depth) {
    const x=2*u-1, y=2*v-1;
    const taper=backrest?1-.13*Math.max(0,y)**2:1-.06*y;
    const across=x*width/2*taper*sqrt(1-.48*y*y);
    const along=y*length/2*sqrt(1-.48*x*x);
    return point(across,along,depth);
  }
  const crown=(u,v)=>thickness+.024*(1-abs(2*u-1)**3)*(1-abs(2*v-1)**3);
  const edge=border(0,1,0,1,0,0,b.compact);
  b.strip(cloth,b.compact?14:22,b.compact?12:19,(u,v)=>surface(u,v,crown(u,v)));
  b.strip(vinyl,edge.length,b.compact?3:5,(u,v)=>{
    const [x,y]=edge[Math.round(u*edge.length)%edge.length];
    const inset=1-.072*sin(v*PI*.5)**4;
    return surface(.5+(x-.5)*inset,.5+(y-.5)*inset,thickness*(1-v));
  });
  b.strip(vinyl,b.compact?9:13,b.compact?8:11,(u,v)=>surface(.036+u*.928,.036+v*.928,0),true);
  b.tube(piping,edge.map(([u,v])=>surface(u,v,thickness-.005)),.0045,true,edge.length,5,false);
}

function upholstery(b,m) {
  const {vinyl,chrome,dash,dark,liner}=m;
  const weave=paintCanvas(192,192,(c,w,h)=>{
    c.fillStyle='#484a47';c.fillRect(0,0,w,h);
    for(let i=0;i<24;i++)for(let j=0;j<24;j++){
      const x=i*8,y=j*8;
      c.fillStyle=(i+j)%2?'#84847a':'#454743';
      c.fillRect(x+1,y+1,6,6);
      c.fillStyle='#9f9986';c.fillRect(x,y,1,8);
      c.fillStyle='#b9af95';c.fillRect(x+3,y+1,1,6);
      c.fillStyle='#c2b9a3';c.fillRect(x,y,8,1);
      c.fillStyle='#73736b';c.fillRect(x+1,y+4,6,1);
      c.fillStyle=(i+j)%2?'#c2bbab':'#575855';c.fillRect(x+5,y+5,2,2);
    }
  });
  weave.wrapS=weave.wrapT=T.RepeatWrapping;
  weave.repeat.set(2.55,2.7);
  const cloth=part(0xece9df,.94,0,{map:weave});
  const piping=part(0xa6acaa,.67);
  b.box(liner,[0,.224,.022],[1.17,.068,2.24],.032);
  b.strip(liner,12,5,(u,v)=>{
    const x=2*u-1;
    return [x*lerp(.553,.588,v),lerp(.248,.581,v),lerp(-.819,-.560,v)-.015*x*x];
  });
  for(const s of ends){
    b.strip(liner,6,6,(u,v)=>[s*lerp(.553,.584,v),lerp(.253,.593,v),lerp(-.820,-.391,u)]);
  }
  b.box(dash,[0,.29,-.006],[.174,.154,1.278],.043);
  for(const s of ends){
    const x=s*.291;
    for(const z of [-.025,.235])for(const offset of ends){
      b.rod(steelTrim,[x+offset*.184,.236,z],[x+offset*.184,.355,z],.017);
    }
    for(const offset of ends){
      b.box(dash,[x+offset*.185,.269,.054],[.023,.022,.549],.004);
    }
    cushion(b,vinyl,cloth,piping,(u,v,d)=>[x+u,.345+d-.052*v,.062+v],.471,.483,.097);
    cushion(b,vinyl,cloth,piping,(u,v,d)=>[x+u,.669+v,.271+v*.216-d],.461,.467,.071,true);
    b.box(dark,[x,.255,-.403],[.438,.026,.478],.014);
    for(let i=0;i<13;i++){
      b.box(dash,[x-.181+i*.030,.269,-.412],[.007,.004,.408],.002);
    }
    // The impact liner turns up over the wheel well. Keep both pieces on
    // the same mount so they give way together on a side hit.
    b.damagePart=s===-1?'leftLiner':'rightLiner';
    b.box(dash,[s*.588,.498,.02],[.059,.519,1.31],.021);
    b.box(dash,[s*.588,.679,.864],[.059,.156,.39],.021);
    b.damagePart=null;
    b.box(vinyl,[s*.558,.515,-.1],[.030,.397,.85],.013);
    b.box(vinyl,[s*.551,.664,-.1],[.036,.123,.846],.015);
    b.box(vinyl,[s*.566,.645,.65],[.041,.132,.6],.016);
    for(let i=0;i<12;i++){
      b.rod(piping,[s*.53,.621,i*.066-.455],[s*.533,.710,i*.066-.455],.0032);
    }
    b.rod(piping,[s*.533,.609,-.494],[s*.533,.609,.31],.0045);
    b.box(dark,[s*.542,.756,.102],[.096,.059,1.383],.018);
    b.tube(chrome,[[s*.542,.709,-.186],[s*.519,.670,-.153],[s*.516,.663,-.084],[s*.54,.704,-.042]],.0062);
    b.disc(dark,[s*.535,.577,-.267],.023,.016,[0,s*PI/2,0]);
    b.rod(dark,[s*.52,.578,-.267],[s*.509,.532,-.310],.0082);
    b.oval(dark,[s*.507,.532,-.315],[.012,.013,.012]);
    b.disc(dark,[s*.537,.461,-.146],.022,.016,[0,s*PI/2,0]);
    b.rod(dark,[s*.521,.463,-.146],[s*.511,.438,-.085],.0093);
    b.oval(dark,[s*.509,.437,-.081],[.012,.014,.014]);
    b.box(steelTrim,[s*.556,.274,.007],[.041,.011,1.011],.004);
  }
  cushion(b,vinyl,cloth,piping,(u,v,d)=>[u,.407+d,.689+v],1.061,.464,.080);
  cushion(b,vinyl,cloth,piping,(u,v,d)=>[u,.713+v,.940+v*.18-d],1.040,.421,.061,true);
  b.box(dashboardBlack,[0,.775,1.1],[1.02,.083,.33],.016);

  for(const [x,y,z,wide] of [[-.413,.349,-.569,.050],[-.340,.335,-.604,.049],[-.243,.332,-.636,.039]]){
    b.rod(steelTrim,[x,y+.020,z-.081],[x,y,z],.007);
    b.box(dark,[x,y,z],[wide,.039,.025],.006,[-.30,0,0]);
  }
  b.box(dash,[0,.354,-.258],[.127,.043,.109],.011);
  b.box(dark,[0,.379,-.252],[.083,.040,.072],.008);
  b.rod(steelTrim,[0,.391,-.251],[0,.581,-.210],.0072);
  b.oval(dark,[0,.592,-.207],[.021,.021,.022]);
  for(let i=0;i<4;i++) b.box(dark,[0,.371+i*.007,-.254+i*.002],[.078-i*.012,.008,.064-i*.010],.003);
  b.rod(dark,[.058,.362,.078],[.053,.453,.245],.015,.010);
  b.rod(steelTrim,[.052,.444,.222],[.052,.459,.258],.008);
}
const steelTrim=part(0x736f65,.38,.72);
const dashboardBlack=part(0x242526,.67);

function dial() {
  const map=paintCanvas(768,392,(c,w,h)=>{
    c.fillStyle='#161818';c.fillRect(0,0,w,h);
    c.textAlign='center';c.textBaseline='middle';
    const at=(a,r)=>[384-r*cos(a),315-r*sin(a)];
    for(let i=0;i<=24;i++) {
      const a=.135+i/24*(PI-.270);
      const major=i%4===0;
      c.beginPath();c.moveTo(...at(a,269));c.lineTo(...at(a,major?233:251));
      c.strokeStyle='#e7e5d7';c.lineWidth=major?7:4;c.stroke();
      if(major){
        c.fillStyle='#f0eee3';c.font='bold 43px Arial';
        c.fillText(String(i*5),...at(a,198));
      }
    }
    c.fillStyle='#d5d5c9';c.font='22px Arial';c.fillText('km/h',384,169);
    for(const [s,label,low,high,tint] of [[-1,'GORIVO','0','1','#d5d0ba'],[1,'VODA','50','110','#cfcfbe']]){
      const x=384+s*323;
      c.fillStyle='#dfddd1';c.font='bold 17px Arial';c.fillText(label,x,124);
      c.lineWidth=12;c.strokeStyle='#e4e0ce';c.beginPath();
      c.moveTo(x+s*9,155);c.quadraticCurveTo(x+s*27,207,x+s*11,265);c.stroke();
      c.lineWidth=4;c.strokeStyle=tint;c.beginPath();c.moveTo(x-16,227);c.lineTo(x+20,205);c.stroke();
      c.fillStyle='#e4e0d1';c.font='16px Arial';c.fillText(high,x-s*12,154);c.fillText(low,x-s*12,267);
    }
    c.fillStyle='#0c100f';c.fillRect(298,334,172,46);
    c.fillStyle='#d3cfc0';c.font='bold 33px monospace';c.fillText('047650',384,359);
    for(const [x,colour] of [[196,'#65382d'],[223,'#704e28'],[545,'#2d4c38'],[571,'#263f65']]){
      c.fillStyle=colour;c.beginPath();c.arc(x,350,7,0,PI*2);c.fill();
    }
  });
  return new T.MeshBasicMaterial({map,color:0xdbdcd7});
}

function driver(root,b,inner,outer,m) {
  const {chrome,dark,dash,steel,headlining}=m;
  const cx=-.29;
  // The rolled black fascia and bright seam are visible on the late 750.
  const contour=[
    [0,.560,-.566],[.13,.572,-.528],[.25,.601,-.499],[.40,.653,-.492],
    [.57,.716,-.505],[.71,.769,-.536],[.84,.801,-.578],[1,.805,-.677]
  ];
  const fascia=(u,v)=>{
    const x=u*2-1;
    const [y,z]=profile(contour,v);
    return [x*.591,y-.023*x**4,z-.020*x*x];
  };
  const width=b.compact?24:40;
  b.strip(dash,width,b.compact?11:18,fascia,true);
  // Bridge the flat dashboard to the curved scuttle. The bonnet is hidden
  // from the driver's seat, so the fascia must meet the windscreen itself.
  inner.strip(dark,width,1,(u,v)=>{
    if(!v){
      const [x,y,z]=fascia(u,1);
      return [x,y+b.lift,z];
    }
    const [x,y,z]=cab(2*u-1,0,.015);
    return [x,y,z-.003];
  },true);
  b.box(dashboardBlack,[0,.565,-.596],[1.193,.061,.17],.015);
  b.tube(steel, samples(22,t=>{
    const x=2*t-1;
    return [x*.593,.616-.023*x**4,-.491-.017*x*x];
  }),.0045);
  for(const s of ends){
    b.box(dark,[s*.320,.804,-.633],[.294,.010,.030],.012);
    for(let i=0;i<7;i++){
      b.box(dashboardBlack,[s*.320-.111+i*.037,.808,-.632],[.012,.004,.013],.001);
    }
  }
  b.box(dark,[.333,.687,-.487],[.427,.111,.023],.007,[-.22,0,0]);
  b.box(dash,[.333,.686,-.474],[.414,.102,.017],.009,[-.22,0,0]);
  b.box(steel,[.333,.715,-.464],[.063,.014,.008],.004);
  b.box(dark,[cx,.792,-.513],[.298,.162,.109],.034,[-.31,0,0]);
  b.box(steelTrim,[cx,.799,-.457],[.275,.141,.024],.015,[-.31,0,0]);
  const cluster=new T.Group();
  cluster.position.set(cx,.803+b.lift,-.441);
  cluster.rotation.x=-.31;
  root.add(cluster);
  piece(cluster,new T.PlaneGeometry(.257,.131),dial(),0,0,0);
  const needle=new T.Group();
  needle.position.set(0,-.041,.002);
  cluster.add(needle);
  piece(needle,new T.BoxGeometry(.089,.003,.0015),new T.MeshBasicMaterial({color:0xe9a298}),-.039,0,.001);
  piece(needle,new T.CylinderGeometry(.006,.006,.003,14).rotateX(PI/2),steelTrim,0,0,.004);

  b.box(dark,[.012,.713,-.487],[.147,.058,.020],.008,[-.23,0,0]);
  for(let i=0;i<3;i++){
    const x=-.032+i*.038;
    b.box(steelTrim,[x,.711,-.474],[.031,.037,.008],.002,[-.23,0,0]);
    b.box(dark,[x,.712,-.465],[.023,.029,.012],.004,[-.14,0,0]);
    b.box(headlining,[x,.716,-.457],[.010,.006,.003],.001);
  }
  const icons=[part(0x24526a,.23,.05),part(0x426b4c,.23,.05)];
  for(const [i,x] of [-.544,-.490].entries()){
    b.disc(steel,[x,.691,-.490],.015,.011);
    b.oval(icons[i],[x,.691,-.482],[.0105,.0105,.004]);
  }
  b.disc(steel,[-.087,.640,-.489],.013,.011);
  b.rod(dash,[-.087,.640,-.483],[-.084,.636,-.454],.007,.01);
  b.rod(dash,[cx,.653,-.573],[cx,.745,-.315],.039,.028,18);
  b.rod(steel,[cx,.728,-.365],[-.461,.759,-.336],.0047);
  b.rod(dark,[-.453,.757,-.337],[-.492,.763,-.333],.0085,.010);
  b.rod(dark,[cx,.710,-.370],[-.402,.697,-.325],.0055);

  const mount=new T.Group(),wheel=new T.Group();
  mount.position.set(cx,.744+b.lift,-.320);mount.rotation.x=-.438;
  root.add(mount);mount.add(wheel);
  const rim=new Coachwork(wheel,b.compact);
  rim.ring(dash,[0,0,0],.184,.0108,null,b.compact?48:64);
  for(const a of [.18*PI,.82*PI,1.5*PI]){
    const x=cos(a),y=sin(a);
    rim.strip(dark,6,7,(u,v)=>{
      const r=.031+.151*v, w=(2*u-1)*(.032-.021*v);
      return [x*r-y*w,y*r+x*w,.035*(1-v)+.003];
    });
    rim.rod(steelTrim,[x*.043+y*.022,y*.043-x*.022,.033],
      [x*.167+y*.010,y*.167-x*.010,.008],.0018);
  }
  rim.disc(dash,[0,0,.020],.043,.056);
  rim.ring(steelTrim,[0,0,.050],.035,.0018);
  rim.oval(dark,[0,0,.049],[.032,.032,.006]);
  const badge=paintCanvas(96,96,(ctx,w,h)=>{
    ctx.clearRect(0,0,w,h);ctx.strokeStyle='#81837d';ctx.lineWidth=5;
    ctx.beginPath();ctx.moveTo(29,31);ctx.lineTo(66,31);ctx.lineTo(36,65);ctx.lineTo(69,65);ctx.stroke();
  });
  rim.add(new T.MeshBasicMaterial({map:badge,transparent:true,depthWrite:false}),new T.PlaneGeometry(.034,.034),[0,0,.056]);
  rim.finish();

  inner.strip(headlining,b.compact?18:23,b.compact?10:14,(u,v)=>{
    const p=cab(2*u-1,v,1);p[1]-=.018;return p;
  });
  const seal=border(...screen,b.compact);
  inner.tube(dark,seal.map(([u,v])=>{
    const p=cab(u*2-1,0,v);
    p[2]+=.012;
    return p;
  }),.009,true,seal.length,5,false);
  // The mirrors hang from the header rail and the doors, not from the floor.
  b.lift=0;
  b.rod(dark,[0,1.252,-.465],[0,1.194,-.481],.012);
  b.box(dash,[0,1.187,-.474],[.212,.065,.028],.014,[0,-.25,0]);
  // Only the cockpit renders the rear camera. From outside, the three
  // mirrors reflect the sky together instead of sampling an empty target.
  const glass=(geo,at,rotation)=>{
    outer.add(m.interiorGlass,geo.clone(),at,rotation);
    return piece(inner.parent,geo,new T.MeshBasicMaterial({color:0x798986}),...at,rotation);
  };
  const mirrorGlass=glass(new T.PlaneGeometry(.193,.051),[-.005,1.187,-.455],[0,-.25,0]);
  const sideMirrorGlass=[];
  for(const s of ends){
    // Keep the driver's view of the mirror ahead of the quarterlight bar.
    const foot=top(-.605,s*.633);
    const y=.953,z=-.64;
    b.oval(chrome,foot,[.019,.011,.036],null,14);
    b.rod(chrome,foot,[s*.725,.916,z],.009,.007);
    b.oval(chrome,[s*.725,y,z],[.069,.069,.026],[0,-s*.566,0]);
    b.ring(dark,[s*.716,y,z+.016],.058,.005,[0,-s*.566,0]);
    sideMirrorGlass.push(glass(new T.CircleGeometry(.058,32),[s*.710,y,z+.024],[0,-s*.566,0]));
  }
  return {mirrorGlass,sideMirrorGlass,update:(speed,steer)=>{
    wheel.rotation.z=-steer*7.7;
    needle.rotation.z=-.135-min(1,abs(speed)*3.6/120)*(PI-.270);
  }};
}

export function createFico(compact=false) {
  const root=new T.Group(),exterior=new T.Group(),interior=new T.Group();
  root.name='Zastava 750 LE · Fićo';
  root.add(exterior,interior);
  const m=finishes(),body=new Coachwork(root,compact),inner=new Coachwork(interior,compact),outer=new Coachwork(exterior,compact);
  outer.damagePart='panel';
  shell(outer,m);
  outer.damagePart=null;
  greenhouse(body,outer,m);
  fittings(outer,m);
  // The floor, seats and dash sit above the raised sills.
  body.lift=floorLift;
  upholstery(body,m);
  const dash=driver(root,body,inner,outer,m);
  body.finish();outer.finish();inner.finish();
  const roll=wheels(exterior,m,compact);
  const eye=new T.Vector3(-.287,1.11,.082);
  function update(p,time=0,wheels){
    const {steer=0,distance=0,speed=0,brake,lights,indicator,spin}=p;
    roll(steer,distance,wheels,spin,wheelPlay(p),broken(p));
    dash.update(speed,steer);
    m.brake.emissiveIntensity=brake?3.8:lights?.86:0;
    m.head.emissiveIntensity=lights?3.6:0;
    for(const [i,s] of ends.entries())m.blink[i].emissiveIntensity=indicator===s&&time%1<.52?3.7:0;
  }
  return {root,exterior,interior,eye,update,mirrorGlass:dash.mirrorGlass,
    sideMirrorGlass:dash.sideMirrorGlass,finish:m.paint,materials:m};
}
