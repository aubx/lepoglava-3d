// Leskovara 123–126, Dobrava 040–049 and Spar-Tifon 010–015, 024–037.
// Pole centre, road tangent, height, head type, light and brace footprint.
// Local negative u points towards the kerb.
import {frame} from './mesh.js';
import {elevation} from './site.js';

const sites=[
  [662,1400.45,.79,8.35,'pin',false],
  [683.75,1422.38,.69,7.77,'pin',true,[-1.51,.49]],
  [698.04,1445.33,.54,8.33,'bar',false,[0,1.94]],
  [706.9,1461.8,.4,8.54,'bar',true],
  [715.45,1486.7,.32,8.48,'end',false],
  [727.41,1519.65,.25,8.72,'concrete',true],
  [743.1,1577.1,.26,8.4,'pin',true],
  [749.04,1608.8,.37,8.42,'pin',false,[1.35,.25]],
  [773.04,1652.02,.57,8.86,'concrete',true],
  [788.2,1677.2,.61,8.55,'bar',false],
  [808.25,1702.26,.68,8.14,'pin',true,[1.75,.65]],
  [831,1730.68,.68,8.5,'pin',true],
  [851.91,1756.44,.68,8.52,'pin',true],
  [896.76,1810.38,.75,8.49,'pin',false]
];

const steel=0x474945,insulator=0x34362f;

export function span(b,a,c,drop,r=.007){
  const n=Math.max(5,Math.ceil(Math.hypot(c[0]-a[0],c[2]-a[2])/4.6));
  let p=a;
  for(let i=1;i<=n;i++){
    const t=i/n,q=a.map((v,k)=>v+(c[k]-v)*t);
    q[1]-=4*t*(1-t)*drop;
    b.tube(p,q,r,r,0x48494a,3,'solid',false);
    p=q;
  }
}

function light(b,f,h){
  const y=h-1.91;
  b.tube(f(0,y,0),f(-1.63,y+.35,0),.044,.034,0x777e79,6);
  b.box(f(-.09,y,0),[.11,.31,.126],steel,f.yaw);
  // Shallow grey hood with a smaller, pale diffuser beneath.
  b.tube(f(-1.49,y+.33,0),f(-1.9,y+.38,0),.092,.147,0xbec1b9,8);
  b.tube(f(-1.9,y+.38,0),f(-2.22,y+.4,0),.147,.044,0xbec1b9,8);
  b.box(f(-1.91,y+.266,0),[.43,.059,.19],0xefe9d4,f.yaw);
  b.streetLight(f(-1.91,y+.266,0));
}

function support(b,[x,z,yaw,h,style,lamp,brace],i){
  const f=frame(x,elevation(x,z),z,yaw),cement=style==='concrete';
  const tone=cement?0xb5b3a9:i%2?0x635b4c:0x716b60;
  const [du,dw]=brace||[0,0];
  const leg=(side)=>f(side*du/2,-.32,side*dw/2);
  b.tube(leg(-1),f(0,h,0),cement?.158:.137,.088,tone,8);
  if(brace){
    b.tube(leg(1),f(du*.046,h-.48,dw*.046),.131,.089,0x625e54,7);
    for(const y of [h-.57,h-.31])b.box(f(0,y,0),[.32,.068,.32],steel,yaw);
  }
  if(lamp)light(b,f,h);
  const bar=style==='bar'||cement||style==='end';
  if(bar)b.box(f(0,h-.3,0),[1.23,.084,.093],steel,yaw);
  const taps=[];
  for(let j=0;j<4;j++){
    const side=j%2?1:-1,u=bar?(j-1.5)*.352:.21*side;
    const y=h-(bar?.14:.18+j*.39);
    if(!bar)b.box(f(u/2,y-.086,0),[.24,.043,.048],steel,yaw);
    b.tube(f(u,y-(bar?.16:.105),0),f(u,y+.061,0),.044,.038,insulator,5);
    b.tube(f(u,y-.032,0),f(u,y+.012,0),.071,.058,0x5f625b,5);
    taps.push(f(u,y,0));
  }
  if(i===1||i===5){
    // Coiled slack suspended beside the lamp bracket.
    for(const w of [-.145,-.079]){
      const loop=t=>f(.17+.224*Math.cos(t),h-1.5+.59*Math.sin(t),w);
      for(let j=0;j<12;j++)b.tube(loop(j*Math.PI/6),loop((j+1)*Math.PI/6),.021,.021,insulator,4,'solid',false);
    }
  }
  return {f,h,taps};
}

export function buildLeskovaraWire(b){
  const poles=sites.map((site,i)=>support(b,site,i));
  // The braced mast at the field entrance already belongs to that plot.
  const fork=frame(871.7,elevation(871.7,1783.6),1783.6,-.887);
  poles.splice(13,0,{f:fork,taps:[8.03,7.65,7.28,7.28].map((h,i)=>fork(0,h,i%2?.2:-.2))});
  for(let i=1;i<poles.length;i++){
    const a=poles[i-1],c=poles[i];
    if(i===4||i===5){
      for(const d of [0,.38])span(b,a.f(0,a.h-.23-d,0),c.f(0,c.h-.23-d,0),i===4?.74:1.04,.019);
    }else{
      const length=Math.hypot(c.f(0,0,0)[0]-a.f(0,0,0)[0],c.f(0,0,0)[2]-a.f(0,0,0)[2]);
      for(let j=0;j<4;j++)span(b,a.taps[j],c.taps[j],length*(.019+j*.0009));
    }
  }
  // Branch across the carriageway to the timber post by the billboard, strapped
  // to its concrete foot, and on to the white house (Spar-Tifon 030, Dobrava 050).
  const west=frame(720.1,elevation(723.2,1554.1),1554.1,.25);
  b.tube(west(0,-.9,0),west(0,8.55,0),.125,.09,0x7b6f64,7);
  b.box(west(-.06,.08,.23),[.21,1.85,.24],0xb1afa5,west.yaw);
  span(b,poles[5].f(0,7.91,0),west(0,8.05,0),.71,.016);
  span(b,west(0,8,0),[709.69,elevation(711.5,1571.35)+5.05,1568.24],.5,.014);
  // Lateral house service visible above the garden mesh gate.
  const timber=frame(720.87,elevation(720.87,1443.21)+.08,1443.21,-.918);
  span(b,poles[3].f(0,7.35,0),timber(1.46,8.36,1.36),.71,.016);
  // Separate low service line between the green house and Color.
  span(b,poles[0].f(0,7.44,0),poles[1].f(0,6.42,0),.93,.019);
}
