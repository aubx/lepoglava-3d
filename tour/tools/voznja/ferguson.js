import * as T from 'three';
import {axle} from './suspension.js';
import {Coachwork,border,ends,lerp,paintCanvas,profile} from './coachwork.js';

const {sin,cos,PI}=Math;
// The tractor stands on the Fićo's wheel stations, so the spring model, the
// tyre tracks and the mud thrown by the rear wheels all carry over.
const half=axle/2,track=.58,rear=.62,front=.36;
const part=(color,roughness=.55,metalness=.02,extras={})=>new T.MeshStandardMaterial({
  color,roughness,metalness,side:T.DoubleSide,...extras
});
const samples=(count,point)=>Array.from({length:count+1},(_,i)=>point(i/count));
const upright=[PI/2,0,0],across=[0,PI/2,0];
const clamp=v=>Math.min(1,Math.max(0,v));
// Half the bonnet's width, and where the nose starts to roll and the dash stands.
const wide=.245,noseZ=-1.085,dashZ=.03;
const top=z=>lerp(1.29,1.325,(z-noseZ)/(dashZ-noseZ));

// Exhaust outlet and the top of the engine, in the tractor's own frame.
export const stack=[.14,2.03,-.78],engineTop=[0,1.2,-.55];

// One strip of rubber tones serves tread, lugs and sidewalls: clean black at
// the foot, road dust at the top. The wheels pick a tone through v.
function tyreMap(){
  const map=paintCanvas(128,64,(c,w,h)=>{
    const image=c.createImageData(w,h);
    let seed=5391;
    const random=()=>(seed=seed*16807%2147483647)/2147483647;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const t=1-y/(h-1),grain=.96+.05*random()+.06*sin(x/w*4*PI+y*.21);
      const at=4*(y*w+x);
      for(const [i,dark,dust] of [[0,33,112],[1,34,107],[2,35,98]])image.data[at+i]=lerp(dark,dust,t)*grain;
      image.data[at+3]=255;
    }
    c.putImageData(image,0,0);
  });
  map.wrapS=T.RepeatWrapping;
  return map;
}

// The factory red, the grey of the first Fergusons, a blue and a green.
export const coats={crvena:0xb5140c,siva:0x8d9293,plava:0x1b4f9c,zelena:0x2b6b36};

function finishes(shared){
  return {
    tyre:part(0xffffff,.9,0,{map:tyreMap()}),
    paint:new T.MeshPhysicalMaterial({
      color:coats.crvena,side:T.DoubleSide,roughness:.46,metalness:.04,clearcoat:.28,clearcoatRoughness:.36
    }),
    cast:part(0x73787a,.62,.3),soot:part(0x2a2623,.82,.25),iron:part(0x3f566b,.66,.32),
    steel:shared.steel,chrome:shared.chrome,dark:shared.dark,black:shared.black,
    head:shared.head,
    // The broad lens needs a purer, dimmer red than the Fićo's to stay red.
    brake:new T.MeshStandardMaterial({color:0x8f0a08,roughness:.28,emissive:0xff0000,emissiveIntensity:0}),blink:shared.blink
  };
}

// A flat forged bar: `wide` across the tractor, `deep` in the plane it runs in.
function bar(b,m,from,to,wide,deep){
  const a=new T.Vector3(...from),c=new T.Vector3(...to);
  const g=new T.BoxGeometry(wide,deep,a.distanceTo(c));
  g.applyMatrix4(new T.Matrix4().lookAt(c,a,new T.Vector3(0,1,0)));
  b.add(m,g,lerp3(from,to,.5));
}
const lerp3=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t));

// Engine, gearbox and rear axle are one stressed casting from the radiator
// to the lift arms. There is no separate frame under a Ferguson.
function castings(b,m){
  const {iron:cast,steel,dark,black,soot,paint}=m;
  b.rod(cast,[0,.67,-.02],[0,.67,.62],.185,.185,b.compact?12:18);
  rearAxle(b,m);
  b.box(cast,[0,.72,-.52],[.3,.44,.72],.04);
  // Bell housing, and the battery tray under the fuel tank.
  b.rod(cast,[0,.69,-.27],[0,.69,.0],.245,.19,b.compact?14:20);
  b.disc(cast,[0,.69,-.27],.25,.03,null,b.compact?14:20);
  b.box(black,[0,1.0,-.14],[.36,.16,.2],.02);
  b.box(cast,[0,.47,-.52],[.24,.1,.6],.04);
  b.box(cast,[0,.99,-.52],[.24,.1,.66],.035);
  // Rocker cover, core plugs down either side of the block, and the top hose.
  b.box(cast,[0,1.065,-.52],[.15,.06,.6],.028);
  for(const s of ends)for(let i=0;i<3;i++)b.disc(steel,[s*.151,.8,-.74+i*.2],.022,.006,across,10);
  b.tube(black,[[0,1.03,-.85],[0,1.09,-.92],[0,1.08,-1.0]],.024,false,6,6);
  b.box(cast,[0,.52,-.97],[.28,.2,.18],.04);
  b.box(black,[0,.88,-1.06],[.4,.56,.06]);
  // Fan and belt behind the radiator.
  b.disc(dark,[0,.86,-.95],.17,.02,null,18);
  b.disc(steel,[0,.62,-.9],.075,.03,null,16);
  // Swept front axle on its centre pivot, with radius rods back to the gearbox.
  b.tube(cast,[[-.53,.37,-half],[-.3,.43,-half],[0,.46,-half],[.3,.43,-half],[.53,.37,-half]],.04,false,12,8);
  for(const s of ends){
    b.rod(cast,[s*.53,.27,-half],[s*.53,.5,-half],.032);
    b.rod(cast,[s*.46,.38,-half],[s*.15,.52,-.08],.02);
  }
  b.rod(steel,[-.19,.62,-.12],[-.5,.45,-.93],.012);
  // Starter, dynamo, injection pump with its three pipes, and the filters.
  b.rod(dark,[-.2,.62,-.34],[-.2,.62,-.08],.052,.052,12);
  b.rod(dark,[.2,.93,-.84],[.2,.93,-.6],.046,.046,12);
  b.disc(steel,[.2,.93,-.87],.06,.02,null,14);
  b.box(cast,[.2,.72,-.45],[.1,.14,.26],.02);
  for(let i=0;i<3;i++){
    b.tube(steel,[[.22,.8,-.36-i*.08],[.2,.96,-.42-i*.1],[.1,1.04,-.34-i*.19]],.006,false,6,4);
  }
  b.disc(steel,[-.2,.94,-.3],.04,.12,upright,12);
  // The exhaust manifold runs along the head to the foot of the stack.
  b.rod(soot,[.165,1.0,-.24],[.165,1.0,-.8],.03,.03,10);
  b.rod(soot,[.165,1.0,-.78],[.14,1.17,-.78],.026);
  b.disc(cast,[-.2,.6,-.64],.046,.16,upright,12);
  linkage(b,m);
  // The upright exhaust and the oil-bath air cleaner both come up through
  // the bonnet.
  const [x,,z]=stack;
  b.rod(soot,[x,1.16,z],[x,1.44,z],.023);
  b.rod(soot,[x,1.42,z],[x,1.47,z],.023,.052,12);
  b.rod(soot,[x,1.47,z],[x,1.8,z],.052,.052,12);
  b.rod(soot,[x,1.8,z],[x,1.85,z],.052,.021,12);
  b.rod(soot,[x,1.84,z],[x,2.01,z],.021);
  b.rod(black,[-.1,1.26,-.16],[-.1,1.5,-.16],.031,.031,12);
  for(const y of [1.345,1.47])b.disc(steel,[-.1,y,-.16],.034,.012,upright,12);
  // The pre-cleaner is a flared bowl with a folded lip.
  const bowl=[[.03,1.49],[.08,1.492],[.088,1.5],[.086,1.512],[.07,1.566],[.062,1.59],[.05,1.6],[0,1.603]];
  b.add(paint,new T.LatheGeometry(bowl.map(p=>new T.Vector2(...p)),b.compact?16:26),[-.1,0,-.16]);
}

// The centre housing swells out of the gearbox to a flat machined face, with
// a trumpet and a brake drum on either side.
function rearAxle(b,m){
  const {iron:cast,steel,dark,black}=m;
  const face=half+.205;
  const shape=[[.52,.185,.67,.185,2],[.7,.2,.655,.21,2.4],[half-.12,.215,.64,.235,2.8],[half+.1,.21,.64,.232,3],
    [face-.022,.19,.64,.212,3.2],[face,.172,.64,.194,3.2]];
  const around=b.compact?24:36,along=b.compact?9:16;
  const ring=(z,u,shrink=1)=>{
    const [w,y,h,n]=profile(shape,z),a=u*2*PI,p=2/n,c=cos(a),s=sin(a);
    return [shrink*w*Math.sign(c)*Math.abs(c)**p,y+shrink*h*Math.sign(s)*Math.abs(s)**p,z];
  };
  b.strip(cast,around,along,(u,v)=>ring(lerp(.52,face,1-(1-v)**1.6),u));
  b.strip(cast,around,1,(u,v)=>ring(face,u,1-v));
  // Bolted rear cover, with the filler and drain plugs.
  b.box(cast,[0,.71,face+.008],[.25,.2,.024],.008);
  for(let i=0;i<10;i++){
    const a=(i+.5)/10*2*PI,c=cos(a),s=sin(a);
    b.disc(steel,[.145*Math.sign(c)*Math.abs(c)**.7,.64+.168*Math.sign(s)*Math.abs(s)**.7,face+.006],.0095,.014,null,6);
  }
  b.disc(steel,[.075,.75,face+.024],.017,.014,null,6);
  b.disc(steel,[0,.41,half+.02],.02,.02,upright,6);
  // Power take-off: a flanged bearing housing, the splined shaft and its shield.
  const pto=.535;
  b.disc(cast,[0,pto,face+.012],.068,.03,null,20);
  for(let i=0;i<4;i++)b.disc(steel,[.052*cos(PI*(i+.5)/2),pto+.052*sin(PI*(i+.5)/2),face+.03],.008,.01,null,6);
  b.rod(steel,[0,pto,face],[0,pto,face+.115],.017,.017,10);
  for(let i=0;i<6;i++){
    const a=i*PI/3;
    b.box(steel,[.0175*cos(a),pto+.0175*sin(a),face+.075],[.006,.006,.08],0,[0,0,a]);
  }
  b.strip(black,b.compact?8:12,1,(u,v)=>{
    const a=lerp(-.25,PI+.25,u);
    return [.078*cos(a),pto+.078*sin(a),face+.02+.115*v];
  });
  for(const s of ends){
    b.rod(cast,[s*.17,rear,half],[s*.33,rear,half],.135,.082,b.compact?14:22);
    b.disc(cast,[s*.215,rear,half],.142,.022,across,b.compact?16:24);
    for(let i=0;i<8;i++){
      const a=(i+.5)*PI/4;
      b.disc(steel,[s*.229,rear+.124*sin(a),half+.124*cos(a)],.0095,.012,across,6);
    }
    // Brake backplate and drum. The mudguard's plate bolts on just outside.
    b.disc(cast,[s*.345,rear,half],.165,.03,across,b.compact?20:30);
    b.disc(cast,[s*.385,rear,half],.18,.055,across,b.compact?20:30);
    b.disc(cast,[s*.425,rear,half],.12,.05,across,18);
    b.rod(steel,[s*.33,rear-.1,half-.1],[s*.33,rear-.2,half-.16],.009);
    b.rod(steel,[s*.33,rear-.2,half-.16],[s*.27,.5,.4],.006);
  }
  // Hydraulic lift cover with its cross shaft, dipstick and pressure pipe.
  b.box(cast,[0,.895,.86],[.31,.09,.48],.025);
  b.box(cast,[0,.945,.98],[.25,.05,.2],.02);
  for(const s of ends)for(let i=0;i<4;i++)b.disc(steel,[s*.135,.942,.68+i*.115],.009,.012,upright,6);
  b.rod(cast,[-.215,.925,half+.055],[.215,.925,half+.055],.056,.056,14);
  b.rod(steel,[-.1,.93,.7],[-.1,1.0,.7],.007);
  b.oval(dark,[-.1,1.005,.7],[.014,.01,.014]);
  b.tube(steel,[[.13,.9,.66],[.17,.93,.6],[.19,.88,.45],[.19,.78,.3]],.008,false,8,5);
}

// Three-point linkage, check chains and the swinging drawbar.
function linkage(b,m){
  const {iron:cast,steel,dark,black}=m;
  const eye=(p,r=.034)=>{
    b.ring(steel,p,r,.0125,across,b.compact?14:20);
    b.oval(steel,p,[.022,r*.82,r*.82]);
  };
  // Rocker for the top link, held by a pin through its two ears.
  b.box(cast,[0,.86,half+.21],[.13,.15,.05],.012);
  for(const s of ends)bar(b,cast,[s*.04,.87,half+.2],[s*.04,.9,half+.31],.016,.075);
  b.rod(steel,[-.075,.9,half+.28],[.075,.9,half+.28],.011);
  b.ring(steel,[.085,.885,half+.28],.02,.003,across,10);
  for(const s of ends){
    const lift=[s*.262,.985,half+.36],hang=[s*.318,.425,half+.38];
    b.disc(cast,[s*.24,.925,half+.055],.066,.05,across,16);
    bar(b,cast,[s*.245,.925,half+.05],lift,.03,.056);
    b.disc(cast,lift,.032,.036,across,12);
    // The right-hand rod carries the levelling box and its crank.
    const joint=lerp3(lift,hang,.52),foot=lerp3(lift,hang,.9);
    b.rod(steel,lift,joint,.0125);
    b.rod(cast,joint,foot,.021,.021,10);
    b.rod(steel,foot,hang,.0125);
    if(s>0){
      const box=lerp3(lift,hang,.17),[x,y,z]=box;
      b.box(cast,box,[.055,.085,.06],.012);
      b.rod(steel,[x,y+.03,z],[x+.01,y+.17,z+.02],.008);
      b.rod(steel,[x+.01,y+.17,z+.02],[x+.01,y+.18,z+.1],.007);
      b.rod(dark,[x+.01,y+.18,z+.1],[x+.01,y+.255,z+.095],.011);
    }
    b.box(cast,hang,[.05,.075,.036],.006);
    b.disc(steel,[hang[0]+s*.03,hang[1],hang[2]],.013,.02,across,6);
    // Flat lower links end in ball eyes.
    const pivot=[s*.225,.455,half+.02],ball=[s*.36,.4,half+.66];
    b.rod(steel,[s*.16,.455,half+.02],[s*.26,.455,half+.02],.018);
    bar(b,cast,pivot,lerp3(pivot,ball,.96),.02,.062);
    eye(ball,.036);
    // Slack check chain from the axle housing to the link.
    const links=b.compact?12:14,start=[s*.17,.5,half+.17],end=lerp3(pivot,ball,.66);
    for(let i=0;i<links;i++){
      const t=(i+.5)/links,p=lerp3(start,end,t);
      p[1]-=.05*4*t*(1-t);
      const g=new T.TorusGeometry(.021,.005,b.compact?3:4,b.compact?6:10).scale(1.15,.62,1);
      if(i%2)g.rotateX(PI/2);
      b.add(steel,g,p,[0,Math.atan2(-(end[2]-start[2]),end[0]-start[0]),0]);
    }
  }
  // Drawbar in its hanger, with a clevis and a drop pin at the end.
  const y=.345;
  for(const s of ends){
    b.box(cast,[s*.13,.4,half+.1],[.016,.15,.06]);
    b.box(cast,[s*.13,.4,.68],[.016,.17,.05]);
  }
  b.box(cast,[0,y-.028,half+.1],[.28,.018,.06]);
  b.box(cast,[0,y+.028,half+.1],[.28,.014,.06]);
  b.box(cast,[0,y,.68],[.28,.03,.05]);
  bar(b,steel,[0,y,.62],[0,y,half+.46],.062,.026);
  for(const s of ends)b.box(cast,[0,y+s*.036,half+.44],[.075,.014,.15],.004);
  b.rod(steel,[0,y-.075,half+.47],[0,y+.075,half+.47],.0135);
  b.ring(steel,[0,y+.105,half+.47],.03,.0055,null,b.compact?12:18);
}

function tinwork(b,m){
  const {paint,chrome,steel,dark,black,head,brake,blink}=m;
  // Bonnet and nose share one section, as on the IMT 539: a nearly flat top
  // over round shoulders and flat sides. The cowl carries it down to the
  // front axle.
  const crown=top(noseZ),round=.1,shoulder=crown-.036-round,skirt=crown-.205,low=.45,mid=(crown+low)/2,corner=.06;
  const flat=wide-round;
  const side=[[0,low],[.09,low]],bend=b.compact?3:5,roof=b.compact?3:5;
  for(let k=0;k<=bend;k++){
    const a=-PI/2+k/bend*PI/2;
    side.push([wide-corner+corner*cos(a),low+corner+corner*sin(a)]);
  }
  for(const t of b.compact?[.4,.8]:[.25,.5,.75,.9])side.push([wide,lerp(low+corner,skirt,t)]);
  const lower=side.length;
  side.push([wide,skirt],[wide,shoulder]);
  for(let k=1;k<=bend+3;k++){
    const a=k/(bend+3)*PI/2;
    side.push([flat+round*cos(a),shoulder+round*sin(a)]);
  }
  for(let k=1;k<=roof;k++){
    const x=flat*(1-k/roof);
    side.push([x,crown-.018*(1+cos(PI*(1-x/flat)))]);
  }
  const outline=[...side,...side.slice(1,-1).reverse().map(([x,y])=>[-x,y])],count=outline.length;
  const upper=outline.slice(lower,count-lower+1),last=upper.length-1,join=-.99;
  b.strip(paint,last,2,(u,v)=>{
    const [x,y]=upper[Math.round(u*last)],z=lerp(join,dashZ,v);
    return [x,y+top(z)-crown,z];
  });
  dashboard(b,m,{crown,flat,round,shoulder});
  // The skirt ends on a rolled lip.
  for(const s of ends)b.rod(paint,[s*wide,skirt+top(join)-crown,join],[s*wide,skirt+top(dashZ)-crown,dashZ],.009,.009,6);
  // The grille face stands well ahead of the axle and leans back towards its
  // foot. The bonnet rolls down into it on a wide radius and the cheeks come
  // round on a tighter one.
  const front=-1.3;
  // The whole face is one plane leaning back at ten degrees from the top
  // corner to the foot. In plan it is a prow: the middle stands forward and
  // both halves of the grille sweep back to the cheeks.
  const face=(x,y)=>front+.075*(x/.2)**2+.176*(crown-y);
  // Its top is a crowned dome: the roll falls away faster towards the cheeks.
  const high=y=>clamp((y-shoulder+.05)/.05),depth=y=>lerp(.045,.17,clamp((y-shoulder+.1)/.14));
  const inset=(x,y,i)=>[
    x*(1-i*lerp(.045,.07,high(y))/wide),
    mid+(y-mid)*(1-i*(y>mid?.125:.035)/(crown-mid))-i*.02*high(y)*(x/wide)**2
  ];
  const rolled=(x,y,a)=>{
    const [ex,ey]=inset(x,y,1),[px,py]=inset(x,y,1-cos(a));
    return [px,py,face(ex,ey)+depth(y)*(1-sin(a))];
  };
  const turns=b.compact?6:10,dome=b.compact?4:8,rings=1+turns+dome;
  b.strip(paint,count,rings,(u,v)=>{
    const [x,y]=outline[Math.round(u*count)%count],k=Math.round(v*rings);
    if(!k){
      // Below the bonnet the cheek is cut back in a sweep to the foot.
      const t=clamp((y-low)/(skirt-.13-low));
      return [x,y+(top(join)-crown)*clamp((y-low)/(skirt-low)),lerp(face(.2,low)+.1,join,sin(t*PI/2))];
    }
    if(k<=turns+1)return rolled(x,y,(k-1)/turns*PI/2);
    const q=1-(k-1-turns)/dome,[ex,ey]=inset(x,y,1),px=ex*q,py=mid+(ey-mid)*q;
    return [px,py,face(px,py)];
  });
  // The dark grille is one pressing: a rounded frame, a centre bar and two
  // columns of louvres.
  const gx=.185,g0=.69,g1=1.122,gr=.05,bar=.02,rim=.016;
  const sweep=y=>{
    const d=Math.max(0,g0+gr-y,y-(g1-gr));
    return gx-gr+Math.sqrt(Math.max(0,gr*gr-d*d));
  };
  const span=b.compact?4:6;
  b.strip(black,span*2,b.compact?8:14,(u,v)=>{
    const y=lerp(g0,g1,v),x=lerp(-1,1,u)*sweep(y);
    return [x,y,face(x,y)-.006];
  });
  const slats=b.compact?12:16,pitch=(g1-g0-2*rim)/slats;
  for(const s of ends)for(let i=0;i<slats;i++){
    const at=g0+rim+(i+.5)*pitch;
    b.strip(dark,span,1,(u,v)=>{
      const y=at+(v-.5)*pitch*.58,x=s*lerp(bar,sweep(y)-rim,u);
      return [x,y,face(x,y)-(v?.008:.017)];
    });
  }
  b.strip(dark,1,b.compact?4:8,(u,v)=>{
    const y=lerp(g0,g1,v),x=(u-.5)*2*bar;
    return [x,y,face(x,y)-.02];
  });
  const frame=border(-gx+rim/2,gx-rim/2,g0+rim/2,g1-rim/2,gr,gr,b.compact).map(([x,y])=>[x,y,face(x,y)-.011]);
  b.tube(dark,frame,rim*.62,true,b.compact?32:56,6);
  const [,by,bz]=rolled(0,crown,PI/3);
  b.oval(chrome,[0,by,bz-.005],[.052,.058,.011],[.87,0,0]);
  // A big lamp stands out from either cheek under the bonnet's skirt, with an
  // amber indicator and a side lamp on the bracket under it.
  const bowl=[[0,0],[.034,.006],[.06,.026],[.078,.058],[.087,.095],[.089,.118]].map(point=>new T.Vector2(...point));
  for(const [i,s] of ends.entries()){
    const x=s*.34,y=crown-.24,z=face(.2,crown-.24)+.15;
    b.rod(black,[s*.2,y,z+.07],[x,y,z+.07],.022);
    b.add(black,new T.LatheGeometry(bowl,b.compact?14:22).rotateX(-PI/2),[x,y,z+.12]);
    b.ring(dark,[x,y,z+.002],.085,.008,null,b.compact?20:28);
    b.disc(head,[x,y,z],.082,.012,null,24);
    b.rod(black,[x,y-.08,z+.06],[x,y-.25,z+.06],.01);
    b.disc(dark,[x,y-.15,z+.035],.04,.05,null,14);
    b.disc(blink[i],[x,y-.15,z+.008],.036,.012,null,14);
    b.box(black,[x,y-.24,z+.04],[.07,.075,.04],.008);
    b.box(head,[x,y-.24,z+.018],[.058,.062,.008],.004);
  }
  b.disc(paint,[0,top(-.27)+.012,-.27],.042,.03,upright,14);
  // Raised lid over the filler.
  b.box(paint,[0,top(-.27)+.001,-.27],[.23,.016,.3],.006);
  // Shell mudguards: the flat inner plate rolls over on a wide radius into a
  // crown that covers the inner half of the tyre and ends on a wired edge.
  const reach=.755,first=-.42,final=2.2;
  const section=[[.4,.24],[.4,.4],[.4,.62],[.403,.68],[.414,.715],[.436,.742],[.466,.754],[.53,.757],[.6,.752],[.66,.74],[.678,.728]];
  const guard=(s,a,k)=>{
    // The crown tapers into the plate at the front and is cut round behind.
    const [x,r]=section[k],t=clamp((a-first)/.75),wide=t*t*(3-2*t),round=1-.3*clamp((a-final+.22)/.22)**2;
    return [s*(.4+(x-.4)*lerp(.16,1,wide)*round),rear+r*sin(a),half-r*cos(a)];
  };
  const steps=b.compact?18:30,edge=section.length-1;
  for(const [i,s] of ends.entries()){
    b.strip(paint,steps,edge,(u,v)=>guard(s,lerp(first,final,u),Math.round(v*edge)));
    const wire=[];
    for(let k=2;k<edge;k++)wire.push(guard(s,first,k));
    for(let k=0;k<=steps;k++)wire.push(guard(s,lerp(first,final,k/steps),edge));
    for(let k=edge-1;k>=2;k--)wire.push(guard(s,final,k));
    b.tube(paint,wire,.0095,false,wire.length-1,5,false);
    // A pressed stiffener follows the curve of the plate.
    b.tube(paint,samples(b.compact?12:20,t=>{
      const a=lerp(-.2,2.05,t);
      return [s*(.398+.016*(2*t-1)**12),rear+.6*sin(a),half-.6*cos(a)];
    }),.011);
    // Grab rail beside the seat.
    const rail=(a,r,x)=>[s*x,rear+r*sin(a),half-r*cos(a)];
    b.tube(black,[rail(1.05,.70,.4),rail(1.07,.76,.37),rail(1.2,.8,.365),rail(1.5,.8,.365),rail(1.63,.76,.37),rail(1.65,.70,.4)],.011,false,b.compact?14:24,6);
    // Two stays tie the plate to the axle.
    for(const z of [-.16,.16])b.rod(black,[s*.25,rear+.055,half+z*.35],[s*.396,rear+.27,half+z],.015);
    for(let k=0;k<5;k++){
      const a=.3+k*.55;
      b.disc(m.steel,[s*.394,rear+.285*sin(a),half-.285*cos(a)],.011,.012,across,6);
    }
    // Tail lamp: a black box on a bracket, red inboard and amber outboard.
    const lx=s*.555,ly=rear+.8,lz=half+.2;
    b.box(black,[lx,ly-.075,lz-.01],[.05,.09,.012]);
    b.box(black,[lx,ly,lz],[.158,.084,.056],.012);
    b.box(brake,[lx-s*.024,ly,lz+.03],[.092,.066,.014],.005);
    b.box(blink[i],[lx+s*.05,ly,lz+.03],[.044,.066,.014],.005);
    // Footboard and its two hangers.
    b.box(black,[s*.33,.5,.26],[.26,.02,.44]);
    for(let k=0;k<7;k++)b.box(black,[s*.33,.513,.09+k*.057],[.23,.008,.012]);
    for(const z of [.1,.42])b.rod(black,[s*.14,.56,z],[s*.3,.5,z],.014);
  }
  pedals(b,m);
  // Pan seat on its leaf spring.
  b.box(steel,[0,.94,.72],[.07,.012,.36],0,[-.3,0,0]);
  seat(b,m);
  // Gear lever and the hydraulic quadrant by the seat.
  b.rod(steel,[0,.84,.36],[.02,1.13,.44],.012);
  b.oval(dark,[.02,1.15,.445],[.03,.03,.03]);
  b.rod(steel,[.2,.9,.8],[.26,1.1,.72],.01);
  b.oval(dark,[.26,1.11,.715],[.022,.022,.022]);
  // Steering column through its rubber boot.
  b.rod(steel,[0,1.23,.078],[0,1.415,.241],.017,.017,10);
  b.rod(black,[0,1.245,.092],[0,1.31,.149],.036,.024,12);
}

// The dash carries the bonnet's section back to a sloping instrument face
// over an upright switch panel.
function dashboard(b,m,{crown,flat,round,shoulder}){
  const {paint,chrome,dark,black}=m,lift=top(dashZ)-crown,peak=crown+lift,foot=.975;
  const halfWidth=y=>{
    const h=y-lift;
    if(h<=shoulder)return wide;
    if(h<=shoulder+round)return flat+round*Math.sqrt(Math.max(0,1-((h-shoulder)/round)**2));
    return flat*(1-Math.acos(Math.max(-1,Math.min(1,(crown-h)/.018-1)))/PI);
  };
  const rows=[foot,1.06,1.13,1.158,1.172,1.186,shoulder+lift,1.225,1.25,1.27,1.282,1.29,1.3,1.312,peak].sort((p,q)=>p-q);
  const slopeZ=y=>profile([[foot,.168],[1.1,.184],[1.158,.186],[1.18,.174],[1.25,.111],[peak,.046]],y)[0];
  const n=rows.length-1,edge=(s,y)=>[s*halfWidth(y),y,slopeZ(y)];
  b.strip(paint,b.compact?6:10,n,(u,v)=>{
    const y=rows[Math.round(v*n)];
    return [lerp(-1,1,u)*halfWidth(y),y,slopeZ(y)];
  });
  for(const s of ends)b.strip(paint,1,n,(u,v)=>{
    const [x,y,z]=edge(s,rows[Math.round(v*n)]);
    return [x,y,lerp(dashZ-.03,z,u)];
  });
  b.tube(paint,[...rows.map(y=>edge(-1,y)),...rows.slice(0,-1).reverse().map(y=>edge(1,y))],.007,false,b.compact?28:44,5,false);
  b.box(black,[0,foot,.08],[.47,.012,.18]);
  const tilt=-.73;
  for(const [x,y,r] of dials)b.ring(chrome,[x,y,slopeZ(y)+.006],r,.0045,[tilt,0,0],b.compact?18:28);
  // Key switch, light switch and starter button on the upright panel.
  b.disc(chrome,[-.055,1.07,.186],.017,.016,null,12);
  b.box(chrome,[-.055,1.07,.203],[.005,.026,.022]);
  b.disc(black,[.055,1.095,.188],.02,.02,null,12);
  b.disc(chrome,[.06,1.03,.182],.015,.014,null,12);
  b.rod(chrome,[-.17,1.02,.17],[-.17,1.02,.215],.005);
  b.oval(dark,[-.17,1.02,.22],[.014,.014,.01]);
}
const dials=[[-.155,1.215,.036],[-.068,1.268,.03],[.07,1.262,.036],[.155,1.215,.036]];

// Clutch on the left, the two independent brakes on the right.
function pedals(b,m){
  const {iron:cast,black}=m;
  for(const x of [-.29,.25,.36]){
    b.tube(cast,[[x*.75,.6,.34],[x,.63,.28],[x,.68,.16],[x,.7,.09]],.013,false,8,6);
    b.box(black,[x,.705,.08],[.085,.075,.016],.005,[-.5,0,0]);
  }
  b.rod(cast,[-.24,.6,.34],[.3,.6,.34],.016);
}

// A deep pan with a padded lining. It dips under the thighs and climbs
// round the driver's back.
function seat(b,m){
  const {paint,dark,steel}=m,cy=1.0,cz=.9,around=b.compact?24:36;
  const pan=(u,r,drop)=>{
    const a=u*2*PI,c=cos(a),s=sin(a),back=clamp(.5+.62*s);
    const x=(.225-.02*clamp(-s))*r*c,z=(s>0?.18:.205)*r*s;
    const rise=.035*r**3+.2*back**2*r**5-.035*clamp(-s)**2*r**4;
    return [x,cy+rise-drop,cz+z+.06*back*r**5];
  };
  const lining=[[0,0],[.35,0],[.62,0],[.8,0],[.92,-.002],[.985,.006],[1,.018],[.985,.03]],n=lining.length-1;
  b.strip(dark,around,n,(u,v)=>{
    const [r,d]=lining[Math.round(v*n)];
    return pan(u,r,d-.012);
  });
  const shell=[[.985,.02],[1.03,.026],[1.0,.034],[.8,.034],[.5,.034],[0,.034]],q=shell.length-1;
  b.strip(paint,around,q,(u,v)=>{
    const [r,d]=shell[Math.round(v*q)];
    return pan(u,r,d-.004);
  });
  // Piped seams across the lining.
  for(const r of [.45,.72])b.tube(dark,samples(b.compact?16:26,t=>{
    const p=pan(t,r,-.013);
    return p;
  }).slice(0,-1),.004,true,b.compact?18:30,4);
  b.disc(steel,[0,cy-.045,cz-.02],.03,.05,upright,10);
}

// The bonnet script, the instruments and the maker's plate share one sheet.
function lettering(b){
  const dial=(c,x,y,r,needle,marks,danger)=>{
    c.save();c.translate(x,y);
    c.fillStyle='#15181a';c.beginPath();c.arc(0,0,r,0,2*PI);c.fill();
    c.strokeStyle='#e9e6da';c.lineWidth=r*.06;
    for(let i=0;i<=marks;i++){
      const a=lerp(.75*PI,2.25*PI,i/marks),q=i%2?.8:.7;
      if(danger&&i>marks-3)c.strokeStyle='#d2402c';
      c.beginPath();c.moveTo(q*r*cos(a),q*r*sin(a));c.lineTo(.9*r*cos(a),.9*r*sin(a));c.stroke();
    }
    c.strokeStyle='#f3f0e4';c.lineWidth=r*.09;
    c.beginPath();c.moveTo(-.16*r*cos(needle),-.16*r*sin(needle));c.lineTo(.66*r*cos(needle),.66*r*sin(needle));c.stroke();
    c.fillStyle='#b9b7ad';c.beginPath();c.arc(0,0,r*.12,0,2*PI);c.fill();
    c.restore();
  };
  const map=paintCanvas(512,256,(c,w,h)=>{
    c.clearRect(0,0,w,h);
    c.fillStyle='#e6e4dc';c.textAlign='center';
    c.font='700 100px Arial';
    c.fillText('IMT 539',256,101,490);
    for(const [i,needle,marks,danger] of [[0,1.3*PI,10,true],[1,1.62*PI,6,false],[2,1.05*PI,14,false]])dial(c,64+128*i,192,61,needle,marks,danger);
    c.fillStyle='#17191b';c.fillRect(388,132,120,120);
    c.strokeStyle='#c9c6ba';c.lineWidth=4;c.strokeRect(395,139,106,106);
    c.fillStyle='#d8d5c9';c.font='700 34px Arial';c.fillText('IMT',448,180);
    c.font='600 17px Arial';c.fillText('BEOGRAD',448,205);
    c.fillRect(408,216,80,5);c.fillRect(408,228,56,5);
  });
  const paint=part(0xffffff,.5,.05,{map,alphaTest:.45});
  const decal=([x,y,w,h],size,at,rotation)=>{
    const g=new T.PlaneGeometry(...size),uv=g.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setXY(i,(x+w*uv.getX(i))/512,1-(y+h*(1-uv.getY(i)))/256);
    b.add(paint,g,at,rotation);
  };
  for(const s of ends)decal([0,0,512,124],[.28,.068],[s*(wide+.0025),top(-.55)-.16,-.55],[0,s*PI/2,0]);
  for(const [i,[x,y,r]] of dials.entries()){
    decal([128*[1,2,0,1][i],128,128,128],[2.08*r,2.08*r],[x,y+.003,.111+(1.25-y)*.9+.008],[-.73,0,0]);
  }
  for(const s of ends)decal([384,128,128,128],[.075,.06],[s*.16,1.085,.1885],[0,0,0]);
}

// Tread lugs, each a curved bar that starts just past the centre line and
// sweeps back over the shoulder. The inner ends lead, so the chevrons point
// the way the tractor drives. Columns: x and radius of the lug's face, x and
// radius of its foot, how far it trails, and half its width.
const lug=[[-.017,.6205,-.017,.58,0,.0155],[.03,.6205,.03,.58,.045,.017],[.075,.6165,.075,.572,.086,.0185],
  [.114,.605,.112,.555,.115,.0205],[.142,.582,.136,.525,.132,.022],[.1505,.535,.143,.495,.139,.017]];
function lugs(count){
  const p=[],uv=[],index=[];
  for(const side of ends)for(let i=0;i<count;i++){
    const start=(i+(side>0?.5:0))/count*2*PI;
    const at=(k,foot,edge)=>{
      const [x,r,fx,fr,trail,w]=lug[k],a=start+(trail+edge*(w+(foot?.011:0)))/.6,q=foot?fr:r;
      return [side*(foot?fx:x),q*cos(a),q*sin(a)];
    };
    const face=(rows,tone)=>{
      const base=p.length/3;
      for(const [n,row] of rows.entries())for(const [e,point] of row.entries()){
        p.push(...point);uv.push(start+n*.11,tone[e]);
      }
      for(let n=0;n<rows.length-1;n++){
        const a=base+2*n;
        index.push(a,a+1,a+2,a+1,a+3,a+2);
      }
    };
    const run=lug.map((_,k)=>k);
    face(run.map(k=>[at(k,true,-1),at(k,false,-1)]),[.04,.12]);
    face(run.map(k=>[at(k,false,-1),at(k,false,1)]),[.62,.62]);
    face(run.map(k=>[at(k,false,1),at(k,true,1)]),[.12,.04]);
    for(const k of [0,lug.length-1])face([[at(k,true,-1),at(k,false,-1)],[at(k,true,1),at(k,false,1)]],[.4,.14]);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

function wheels(parent,m,compact){
  const {tyre,cast:grey}=m;
  const lathe=(points,segments)=>new T.LatheGeometry(points.map(p=>new T.Vector2(p[0],p[1])),segments).rotateZ(-PI/2);
  // A tyre's points also carry the tone of the rubber.
  const casing=(points,segments)=>{
    const g=lathe(points,segments),uv=g.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*4,points[i%points.length][2]);
    return g;
  };
  const mirrored=points=>[...points.slice().reverse().map(([r,x,tone])=>[r,-x,tone]),...points.slice(points[0][1]?0:1)];
  const make=build=>{
    const group=new T.Group(),b=new Coachwork(group,compact);
    build(b);b.finish();
    return group;
  };
  // The outer face of each wheel points down the local +X axis.
  const rearWheel=make(b=>{
    const around=compact?36:56;
    b.add(tyre,casing(mirrored([[.587,0,.16],[.584,.05,.16],[.572,.095,.14],[.552,.124,.12],[.52,.14,.14],[.48,.146,.2],
      [.445,.1445,.3],[.436,.147,.3],[.427,.1425,.24],[.395,.13,.16],[.372,.12,.1]]),around));
    b.add(tyre,lugs(20));
    // Drop-centre rim, open all round the pressed disc that is clamped to it.
    b.add(grey,lathe(mirrored([[.318,0],[.32,.05],[.342,.066],[.352,.096],[.361,.112],[.372,.128],[.384,.135],[.39,.129],[.386,.121]]),around));
    b.add(grey,lathe([[.284,-.012],[.286,-.002],[.276,.004],[.262,.03],[.236,.066],[.2,.093],[.162,.108],[.14,.113],[.132,.111],
      [.126,.101],[.1,.1],[.064,.1],[.058,.112],[.048,.118],[0,.119]],compact?30:44));
    for(let i=0;i<8;i++){
      const a=(i+.5)*PI/4;
      b.disc(grey,[.108,.092*sin(a),.092*cos(a)],.0135,.022,across,6);
      b.disc(grey,[.121,.092*sin(a),.092*cos(a)],.007,.012,across,6);
    }
    for(let i=0;i<6;i++){
      const a=i*PI/3;
      const bracket=new T.BoxGeometry(.032,.058,.062).translate(.0,.302,0).rotateX(a);
      b.add(grey,bracket);
      b.disc(grey,[.027,.302*cos(a),.302*sin(a)],.0135,.026,across,6);
    }
  });
  const frontWheel=make(b=>{
    const around=compact?28:44;
    // Three ribs keep the steering wheels tracking in soft ground.
    b.add(tyre,casing(mirrored([[.361,0,.42],[.361,.0095,.42],[.35,.0125,.2],[.35,.0235,.2],[.36,.0265,.42],[.359,.048,.42],[.351,.06,.4],
      [.334,.073,.3],[.305,.081,.2],[.275,.082,.18],[.262,.0835,.28],[.254,.08,.22],[.232,.072,.14],[.215,.066,.1]]),around));
    b.add(grey,lathe(mirrored([[.176,0],[.18,.028],[.197,.04],[.206,.062],[.217,.075],[.227,.074],[.225,.067]]),around));
    b.add(grey,lathe([[.178,-.004],[.166,.006],[.148,.03],[.128,.04],[.112,.036],[.072,.034],[.066,.044],[.052,.078],[.046,.088],[.03,.094],[0,.095]],compact?22:34));
    for(let i=0;i<6;i++){
      const a=i*PI/3;
      b.disc(grey,[.041,.09*sin(a),.09*cos(a)],.0115,.018,across,6);
    }
  });
  const list=[];
  for(const s of ends)for(const steers of [true,false]){
    const rack=new T.Group(),hub=new T.Group(),radius=steers?front:rear;
    rack.position.set(s*track,radius,(steers?-1:1)*half);
    const wheel=(steers?frontWheel:rearWheel).clone();
    // Independent coats share the rubber texture, geometry and shader.
    const rubber=wheel.children.find(mesh=>mesh.material===tyre);
    rubber.material=tyre.clone();
    const mud=new T.Vector3(0,radius,list.length*.217);
    rubber.material.userData.tyreMud=mud;
    wheel.scale.x=s;
    hub.add(wheel);rack.add(hub);parent.add(rack);
    list.push({rack,hub,steers,radius,mud});
  }
  return (steer,distance,travel,tyreMud)=>{
    for(const [i,{rack,hub,steers,radius,mud}] of list.entries()){
      mud.x=tyreMud?.[i]??0;
      rack.position.y=radius+(travel?.[i]||0);
      hub.rotation.x=-distance/radius;
      if(steers)rack.rotation.y=-steer;
    }
  };
}

// An IMT 539, the Ferguson 35 built under licence in Belgrade, as it stood
// in Zagorje yards: blue-grey castings, grey wheels, shell mudguards, an
// upright exhaust and no cab.
export function createFerguson(compact,shared){
  const root=new T.Group(),frame=new T.Group();
  root.name='IMT 539';
  root.add(frame);
  const m=finishes(shared),b=new Coachwork(frame,compact);
  castings(b,m);
  tinwork(b,m);
  lettering(b);
  b.finish();
  const mount=new T.Group(),wheel=new T.Group();
  mount.position.set(0,1.425,.25);mount.rotation.x=-.85;
  frame.add(mount);mount.add(wheel);
  const rim=new Coachwork(wheel,compact);
  rim.ring(m.dark,[0,0,0],.2,.014,null,compact?28:40);
  for(let i=0;i<3;i++){
    const a=PI/2+i*2*PI/3;
    rim.rod(m.dark,[.02*cos(a),.02*sin(a),-.03],[.196*cos(a),.196*sin(a),0],.013,.009);
  }
  rim.disc(m.dark,[0,0,-.025],.034,.045,null,14);
  rim.oval(m.chrome,[0,0,0],[.017,.017,.013]);
  rim.finish();
  // The rain flap on the exhaust lifts with the gas and chatters at idle.
  const [x,y,z]=stack;
  const flap=new T.Group();
  flap.position.set(x,y-.015,z+.03);
  frame.add(flap);
  const lid=new Coachwork(flap,compact);
  lid.disc(m.soot,[0,0,-.03],.03,.006,upright,12);
  lid.finish();
  const roll=wheels(root,m,compact);
  function update({steer=0,distance=0,time=0,wheels:travel,tyreMud,load=0,running=true,brake=false,lights=false}){
    m.brake.emissiveIntensity=brake?1.15:lights?.4:0;
    roll(steer,distance,travel,tyreMud);
    wheel.rotation.z=-steer*6;
    // A slow three-cylinder idle rocks the whole tractor on its tyres.
    const shake=running?1/(1+2.4*load):0;
    frame.position.y=.0026*shake*sin(time*58.4);
    frame.rotation.z=.0042*shake*sin(time*38.3+.7);
    flap.rotation.x=running?.2+.95*load+.13*sin(time*71)*(1-.5*load):0;
  }
  return {root,eye:new T.Vector3(0,1.86,.88),update,materials:m};
}
