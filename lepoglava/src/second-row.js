import { frame, rgb, tint } from '../../tour/tools/voznja/mesh.js';
import { block, pitched, rainPipe } from '../../tour/tools/voznja/frontage.js';
import { footprint } from './obstacles.js';

// Western slope, behind the cottage and the twin gables. Projected OSM ways
// (© OpenStreetMap contributors, ODbL). The origin is the centre of the
// long eave, with the ridge along u. The October 2025 yard and hedge views
// show the local finishes. Uses, heights and obscured elevations are inferred.
const houses = [
  { way:1498761180, x:-67.535, z:-105.343, yaw:-.131, width:9.59, depth:10.23,
    eave:3.37, rise:3.58, wall:0xeee8da, tile:0xa2553c, wood:0x665342,
    bays:[-3.1,-.38,2.77], entry:1, stacks:[-1.97], end:true, shutters:0x5e6b59 },
  { way:1498761224, x:-87.518, z:-121.007, yaw:1.3848, width:14.03, depth:9.81,
    eave:6.11, rise:2.79, hip:3.58, wall:0xe9e5d8, tile:0xaf5c3c, wood:0xeeeae0,
    bays:[-5.18,-1.74,1.74,5.18], entry:1, stacks:[-3.83,4.38], balcony:true },
  { way:1498761225, x:-80.501, z:-144.451, yaw:1.3845, width:18.54, depth:11.16,
    eave:3.72, rise:3.39, wall:0xe1bb9e, tile:0x844938, glaze:0xb5a398, wood:0xf2ebe0,
    bays:[-7.03,-4.32,-1.04,2.32,6.41], entry:2, stacks:[-4.2,5.57], skylights:true },
  { way:1498761230, x:-57.281, z:-144.68, yaw:-.163, width:22.64, depth:14.29,
    eave:6.83, rise:3.81, hip:5.76, wall:0xd9cfb8, tile:0x904d36, glaze:0xd4c0af, wood:0x5c5044,
    bays:[-9.17,-5.62,-1.98,1.98,5.62,9.17], entry:2, stacks:[-6.24,.92,6.73], end:true },
  { way:1498761229, x:-80.843, z:-175.98, yaw:-.106, width:11.61, depth:8.42,
    eave:3.16, rise:2.62, wall:0xe6d4ab, tile:0xa65a3f, wood:0x526054,
    bays:[-3.61,.71,3.98], entry:1, stacks:[2.78], end:true, leanTo:true },
];

const stone=0x938a7d, zinc=0x514b44, oak=0x684937;
const turn=(f,x,z,angle)=>frame(...f(x,0,z),f.yaw+angle);
const level=(ground,f,u,w)=>{
  const [x,,z]=f(u,0,w);
  return ground(x,z).height;
};

function opening(b,f,s,u,low,high,w,door,blind) {
  const x0=u-w/2, x1=u+w/2, h=high-low, y=(low+high)/2, d=-.17;
  const wood=door?oak:s.wood;
  // Real returns on the elevations visible between the street buildings.
  for(const x of [x0,x1]) b.quad('solid',f(x,low,0),f(x,low,d),f(x,high,d),f(x,high,0),
    tint(s.wall,x===x0?.61:.79));
  for(const v of [low,high]) b.quad('solid',f(x0,v,0),f(x1,v,0),f(x1,v,d),f(x0,v,d),
    v===low?stone:tint(s.wall,.41));
  const dark=rgb(0x293133), sky=rgb(0x76848a);
  b.quad('solid',f(x0,low,d),f(x1,low,d),f(x1,high,d),f(x0,high,d),
    dark,undefined,undefined,[dark,dark,sky,sky]);
  for(const sign of [-1,1]) {
    b.panel('trim',f,u+sign*(w-.087)/2,y,d+.02,.087,h,wood);
    b.panel('trim',f,u,y+sign*(h-.086)/2,d+.021,w-.174,.086,wood);
  }
  b.panel('trim',f,u,y,d+.035,.064,h-.12,wood);
  if(door) {
    b.panel('solid',f,u,low+.48,d+.047,w-.11,.88,oak);
    b.panel('solid',f,u,low+.48,d+.063,w-.32,.64,0x523b2e);
    b.panel('trim',f,u,high-.37,d+.05,w,.094,oak);
  } else {
    if(s.shutters) for(const side of [-1,1]) {
      const centre=u+side*(w/2+.39);
      b.panel('trim',f,centre,y,.061,.67,h,s.shutters);
      if(!b.compact) for(const dy of [-.48,.48])
        b.panel('trim',f,centre,y+dy,.077,.63,.084,tint(s.shutters,.63));
    }
    if(blind) b.panel('solid',f,u,high-blind/2,d+.049,w,blind,0xcac1aa);
    if(b.compact) b.panel('trim',f,u,low-.04,.044,w+.18,.09,stone);
    else {
      block(b,f)(u,low-.043,-.004,w+.18,.086,.36,stone,'solid',false);
      b.panel('trim',f,u,y+.27,d+.04,w-.12,.056,wood);
    }
  }
}

function elevation(b,f,s,width,bays,entry,detail) {
  const half=width/2, two=s.eave>5;
  function plaster(a,c,low,high,ink=s.wall) {
    b.panel('plaster',f,(a+c)/2,(low+high)/2,0,c-a,high-low,ink,
      [a,low,c,low,c,high,a,high]);
  }
  plaster(-half,half,s.bottom,0,stone);
  if(!detail) plaster(-half,half,0,s.eave);
  let edge=-half;
  for(const [i,u] of bays.entries()) {
    const w=i===entry?1.32:s.balcony?1.86:s.hip?1.29:1.54;
    const left=u-w/2, right=u+w/2;
    const grade=level(s.ground,f,u,0)-s.floor;
    if(detail && grade < -1.02 && i!==entry) {
      b.panel('solid',f,u,-.57,.037,.89,.44,0x514c45);
      b.panel('solid',f,u,-.57,.061,.73,.31,0x292f30);
    }
    if(detail) plaster(edge,left,0,s.eave);
    let base=0;
    for(let j=0;j<(two?2:1);j++) {
      const door=i===entry&&(j===0||s.balcony);
      const high=j?s.eave-.69:2.27, low=door?(j?3:0):high-(s.hip?1.48:1.32);
      if(!door && grade>low-.2) continue;
      if(detail) {
        if(low>base) plaster(left,right,base,low);
        opening(b,f,s,u,low,high,w,door,(i+2*j)%5===0?.53:0);
        base=high;
      } else {
        const y=(high+low)/2;
        b.panel('solid',f,u,y,.027,w,high-low,s.wood);
        b.panel('solid',f,u,y,.051,w-.15,high-low-.16,0x404c50);
        b.panel('trim',f,u,y,.074,.072,high-low-.1,s.wood);
      }
    }
    if(detail) plaster(left,right,base,s.eave);
    edge=right;
  }
  if(detail) plaster(edge,half,0,s.eave);
  b.panel('trim',f,0,s.eave-.113,.022,width,.222,tint(s.wall,.7));
  if(two) b.panel('trim',f,0,2.95,.046,width,.126,s.balcony?0xf5ebd8:0xaa7051);
}

function house(b,ground,s) {
  const {x,z,yaw,width,depth,eave,rise,wall,tile,bays,entry,hip=0}=s;
  const a=width/2, d=depth/2, u=bays[entry];
  const plan=frame(x,0,z,yaw);
  // A single level threshold, with the stone base buried below the lowest
  // sampled edge. The downhill end can be over two metres below the garden.
  const floor=level(ground,plan,u,0)+.46;
  let bottom=0;
  for(const i of [-a,0,a]) for(const j of [0,-d,-depth])
    bottom=Math.min(bottom,level(ground,plan,i,j)-floor-1.25);
  const f=frame(x,floor,z,yaw), p=block(b,f);
  const site={...s,floor,bottom,ground};
  if(b.contact) footprint(b.contact,f,0,-d,width,depth);
  elevation(b,f,site,width,bays,entry,true);
  const rear=s.leanTo?bays.slice(0,-1):bays;
  elevation(b,turn(f,0,-depth,Math.PI),site,width,rear,-1,false);
  for(const sign of [-1,1]) {
    const end=turn(f,sign*a,-d,sign*Math.PI/2);
    elevation(b,end,site,depth,depth>12?[-4.32,0,4.32]:[-d*.48,d*.48],-1,sign>0&&s.end);
    if(!hip) for(const offset of [-.47,.47]) {
      b.panel('solid',end,offset,eave+.94,.034,.64,.97,s.wood);
      b.panel('solid',end,offset,eave+.94,.059,.49,.79,0x394244);
    }
  }

  const glaze=b.materials.tiles.map?(s.glaze??0xfff2ea):tile;
  pitched(b,f,width,depth,eave,rise,wall,glaze,{
    wall:'plaster',roofMaterial:'tiles',verge:.32,overhang:.4,hip,gutter:zinc,ridge:tint(tile,.8),
  });
  for(const k of s.stacks) {
    const cap=eave+rise+.68;
    p(k,cap-.93,-d+.71,.57,1.86,.51,0xb39c82,'plaster');
    p(k,cap+.071,-d+.71,.73,.142,.66,0x624f42);
    if(!b.compact) p(k,cap+.25,-d+.71,.34,.22,.33,0x854d38);
  }
  if(!b.compact) {
    const pipe=a-.24, foot=level(ground,f,pipe,.11)-floor-.12;
    rainPipe(b,f,pipe,eave,zinc,.4);
    if(foot<-.19) b.tube(f(pipe,-.19,.11),f(pipe,foot,.11),.064,.064,zinc,7,'trim',false);
  }
  if(s.skylights) for(const k of [-6.31,-1.07,3.15]) {
    const at=(du,t,lift)=>f(k+du,eave+rise*t+lift,.4-(d+.4)*t);
    for(const [w,t,h,lift,ink] of [[.62,.24,.52,.049,zinc],[.52,.26,.50,.078,0x70818a]])
      b.quad('solid',at(-w,t,lift),at(w,t,lift),at(w,h,lift),at(-w,h,lift),ink);
  }

  // Set the landing and stair into the bank, even on the downhill corner.
  const drop=Math.max(.16,floor-level(ground,f,u,1.32));
  for(let i=0;i<3;i++) {
    const top=-i*drop/3;
    p(u,(top+bottom)/2,i===0?.34:.68+(i-.5)*.315,1.78,top-bottom,i===0?.68:.315,0xb5aca0);
  }
  if(b.contact) footprint(b.contact,f,u,.655,1.78,1.31,false);
  if(s.balcony) {
    p(u,2.92,.68,4.48,.16,1.42,0xd3cabc,'solid',false);
    p(u,3.93,1.34,4.43,.082,.08,zinc);
    for(let i=-8;i<=8;i++) b.panel('trim',f,u+i*.271,3.46,1.34,.046,.928,zinc);
    for(const side of [-1,1]) p(u+side*2.17,3.46,.67,.071,.93,1.34,0x9b8a73);
  } else {
    p(u,2.53,.54,2.16,.13,1.14,zinc,'solid',false);
    for(const side of [-1,1]) b.tube(f(u+side*.92,2.03,.024),f(u+side*.92,2.49,.89),
      .045,.045,oak,4,'trim',false);
  }
  if(s.leanTo) {
    // The short projection at the uphill rear corner of way 1498761229.
    const mid=-a+1.47;
    const corner=(side,t,y)=>f(mid+side*1.47,y,-depth-t);
    for(const side of [-1,1]) {
      b.quad('plaster',corner(side,0,bottom),corner(side,2.26,bottom),
        corner(side,2.26,2.35),corner(side,0,2.96),wall,[0,bottom,2.26,bottom,2.26,2.35,0,2.96]);
    }
    b.quad('plaster',corner(1,2.26,bottom),corner(-1,2.26,bottom),
      corner(-1,2.26,2.35),corner(1,2.26,2.35),wall,[0,bottom,2.94,bottom,2.94,2.35,0,2.35]);
    if(b.contact) footprint(b.contact,f,mid,-depth-1.13,2.94,2.26);
    const at=(side,t)=>f(mid+side*1.63,2.96-t*.27,-depth-t);
    b.quad('tiles',at(-1,0),at(1,0),at(1,2.53),at(-1,2.53),glaze,[0,0,3.26,0,3.26,2.62,0,2.62]);
  }
}

export function addSecondRow(b,ground) {
  for(const s of houses) house(b,ground,s);
}
