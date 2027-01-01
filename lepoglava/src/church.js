import { footprint, wallContact } from './obstacles.js';
import { clipped, clippedDome, shrub } from '../../tour/tools/voznja/garden-hedge.js';
import { Batch, frame, surface, tint } from '../../tour/tools/voznja/mesh.js';
import { elevation } from './route-data.js';
import { plantBatch, placeTree } from './vegetation.js';

// Lepoglava, Trg 1. hrvatskog sveučilišta. In this frame u runs along the
// nave towards the sanctuary, v across the lawn towards the crossing.
// Origin: west portal, OSM node 3252767267. Ways 318882306, 318882307,
// 318867208 and 318882479 © OpenStreetMap contributors (ODbL).
// Proportions estimated from Arths-at's May 2018 views 01/02, Szeder
// László's HR-VA-Lepoglava23/30 and Thaler Tamas's roadside view on Commons.
// For the tower position, gable and chapels see P. Puhmajer, figs. 5, 13,
// 20–22, https://hrcak.srce.hr/file/219715. No photo surfaces are used.
const pi = Math.PI;
const plaster = 0xf9f6ef, trim = 0xfffcf4, lime = 0xf4f3ea, ochre = 0xf0dcb5;
const stone = 0xc3b9a6, reveal = 0x746e64, joint = 0x5b5043, glass = 0x393735;
const gutter = 0x493d32, ridge = 0x98482d, bronze = 0x413f33;

function subframe(at, x, z, yaw = 0) {
  return frame(...at(x, 0, z), at.yaw + yaw);
}

function edge(at, [x, z], [endX, endZ]) {
  const dx = endX - x, dz = endZ - z;
  return [subframe(at, x, z, -Math.atan2(dz, dx)), Math.hypot(dx, dz)];
}

// Keep assembly in local metres. Tour's Batch writes positions and normals
// straight to the shared static streams, including compact colour packing.
function box(b, at, x, y, z, w, h, d, ink, kind = 'solid') {
  b.box(at(x, y, z), [w, h, d], ink, at.yaw, kind);
}

function masonry(b, at, x, y, z, w, h, d, ink, kind) {
  box(b,at,x,y,z,w,h,d,ink,kind);
  if (b.contact) footprint(b.contact,at,x,z,w,d);
}

function panel(b, at, x, y, z, w, h, ink) {
  b.panel('solid', at, x, y, z, w, h, ink);
}

function face(b, at, points, ink, kind = 'solid', uv) {
  b.face(kind, points.map(p => at(...p)), ink, uv || points.flatMap(([x,y]) => [x,y]));
}

function wall(b, at, from, to, top, color, bottom = -3.2) {
  if (b.contact) wallContact(b.contact,at,from,to);
  const [side, length] = edge(at, from, to);
  face(b, side, [[0,bottom,0],[length,bottom,0],[length,top,0],[0,top,0]], color, 'plaster');
  return side;
}

// Rain wash below a coping or rising damp at a plinth. Vary the edge in
// local metres and fade into the same plaster UVs as the surrounding wall.
function wash(b,at,x,y,z,width,height,base,stain,slope=0) {
  const count=Math.min(b.compact ? 5 : 11,Math.max(3,Math.ceil(width*3)));
  const dark=tint(stain,1), light=tint(base,1);
  let prev;
  for (let i=0;i<=count;i++) {
    const u=x+width*i/count, v=y+slope*(u-x);
    const drip=.56+.24*Math.sin(i*4.29+x)+.19*Math.sin(u*19.7);
    const end=v+height*drip;
    if (prev) {
      const [a,p,q]=prev;
      b.quad('plaster',at(a,p,z),at(u,v,z),at(u,end,z),at(a,q,z),base,
        [a,p,u,v,u,end,a,q],undefined,[dark,dark,light,light]);
    }
    prev=[u,v,end];
  }
}

function rod(b, at, a, end, radius, color, sides = 5) {
  b.tube(at(...a), at(...end), radius, radius, color, sides, 'solid', false);
}

// A flat length of ironwork or moulding on a wall. Most of the small bars
// and tracery only need one quad, even on the full-detail drive.
function stroke(b, at, x0, y0, x1, y1, z, width, ink) {
  const dx = x1 - x0, dy = y1 - y0, s = width / (2 * Math.hypot(dx,dy));
  const x = -dy * s, y = dx * s;
  b.quad('solid', at(x0-x,y0-y,z), at(x1-x,y1-y,z), at(x1+x,y1+y,z), at(x0+x,y0+y,z), ink);
}

function disc(b, at, x, y, z, radius, color, count = 16) {
  const loop = [];
  for (let i=0; i<count; i++) {
    const a = i * 2 * pi / count;
    loop.push([x + radius * Math.cos(a), y + radius * Math.sin(a), z]);
  }
  face(b, at, loop, color);
}

function archLine(width, rise, count, pointed = false) {
  const radius = width/2;
  const line = [];
  for (let i=0; i<=count; i++) {
    const t = (i/count - .5) * pi, sin = Math.sin(t);
    // A pointed opening has two distinct centres of curvature.
    const y = pointed ? Math.sqrt(1 - Math.abs(sin)) : Math.cos(t);
    line.push([radius * sin, rise * y]);
  }
  return line;
}

function opening(b, at, x, bottom, spring, width, rise, color = glass, pointed = false, z = 0) {
  const n = b.compact ? 6 : 12;
  const arc = archLine(width, rise, n, pointed);
  const a = width/2, bevel = Math.min(.145, width * .13);
  const profile = [[-a,bottom], ...arc.map(([u,v]) => [u,spring+v]), [a,bottom]];
  const inside = profile.map(([u,v]) => [x+u,v,z+.026]);
  face(b, at, inside, color);
  const outside = profile.map(([u,v]) => [
    x + u * (1 + bevel/a), v + (v > spring ? (v-spring)*bevel/rise : 0), z+.105,
  ]);
  for (let i=1; i<inside.length; i++) {
    const shade = i===1 ? 0xaaa18f : i===inside.length-1 ? 0xdcd2ba : 0xb9ae9c;
    face(b, at, [inside[i-1],inside[i],outside[i],outside[i-1]], shade);
  }
  panel(b, at, x, bottom-.047, z+.079, width+2*bevel, .095, stone);
}

function windowBars(b, at, x, y, width, height, z, rows = 3) {
  panel(b, at, x, y, z, .048, height, 0x665c4b);
  if (!b.compact) {
    for (let i=1; i<rows; i++) panel(b, at, x, y + height * (i/rows-.5), z, width, .032, 0x62584a);
  }
}

function windowBay(b, at, x, y, w, h, z = 0, framed = true) {
  if (framed) {
    panel(b, at, x, y, z+.018, w+.36, h+.31, 0xddcfb0);
    box(b, at, x, y+h/2+.16, z+.1, w+.49, .113, .27, 0xc6b898);
    box(b, at, x, y-h/2-.078, z+.1, w+.32, .109, .24, stone);
  }
  panel(b, at, x, y, z+.04, w+.1, h+.1, joint);
  panel(b, at, x, y, z+.053, w, h, glass);
  windowBars(b, at, x, y, w, h, z+.066, Math.ceil(h/.42));
}

// Follow the eave on each pitch. Slopes with quite different runs meet
// without turning rows of tiles through ninety degrees at the hips.
function pitch(b, at, a, end, peak, other, color = 0xffffff) {
  const dx = end[0]-a[0], dz = end[2]-a[2], run = Math.hypot(dx,dz);
  const points = other ? [a,end,peak,other] : [a,end,peak];
  const uv = points.flatMap(([x,y,z]) => [
    1.48*((x-a[0])*dx + (z-a[2])*dz)/run,
    1.48*Math.hypot(y-a[1], ((x-a[0])*dz - (z-a[2])*dx)/run),
  ]);
  face(b, at, points, b.materials.tiles.map ? color : tint(0xb9684c, color===0xffffff ? 1 : .84), 'tiles', uv);
}

function longRoof(b, at, x0, x1, z0, z1, eave, top, hip = 0, ink = 0xffffff) {
  const a = [x0,eave,z1], d = [x0,eave,z0], end = [x1,eave,z1], c = [x1,eave,z0];
  const left = [x0+hip,top,(z0+z1)/2], right = [x1-hip,top,(z0+z1)/2];
  pitch(b, at, a,end,right,left,ink);
  pitch(b, at, c,d,left,right,ink);
  if (hip) {
    pitch(b, at, d,a,left,null,ink);
    pitch(b, at, end,c,right,null,ink);
    for (const [e,p] of [[a,left],[d,left],[end,right],[c,right]]) rod(b, at, e,p,.094,ridge);
  } else {
    face(b, at, [a,d,left], plaster, 'plaster', [z1,0,z0,0,(z0+z1)/2,top-eave]);
    face(b, at, [c,end,right], plaster, 'plaster', [z0,0,z1,0,(z0+z1)/2,top-eave]);
  }
  rod(b, at, left,right,.1,ridge);
  for (const z of [z0,z1]) box(b, at, (x0+x1)/2,eave-.07,z, x1-x0,.17,.19,gutter);
}

function crucifix(b, at, y, span) {
  rod(b, at, [0,y,0],[0,y+span,0],.022*span,bronze);
  for (const [t,w] of [[.45,.41],[.76,.31]]) {
    rod(b, at, [-span*w,y+t*span,0],[span*w,y+t*span,0],.018*span,bronze);
    if (!b.compact) for (const s of [-1,1]) {
      disc(b, at, s*span*w,y+t*span,.018,.05*span,bronze,8);
      stroke(b, at, 0,y+span*(t-.135),s*w*.61*span,y+t*span,.026,.014*span,bronze);
    }
  }
}

function nave(b, site) {
  masonry(b, site, 20,6,-.52, 39.9,18.75,11.44,plaster,'plaster');
  const south = subframe(site, 0, 5.2);
  box(b, south, 20,15.2,.09, 40,.3,.28,stone);
  box(b, south, 8.5,-1.11,.04, 17.1,3.04,.16,0xc0b7a5,'plaster');
  masonry(b, south, 10.1,4.2,.105, 4.52,9.21,.23,0xece7df,'plaster');
  box(b, south, 10.1,8.85,.21, 4.73,.1,.36,ridge);
  wash(b,south,7.89,8.79,.229,4.42,-.57,0xece7df,0xb7ab98);
  wash(b,south,.51,.406,.131,13.97,.41,plaster,0xc0b29c);
  for (const [x,y,w,h,z] of [[4.4,13.4,1.27,1.32,0],[10.1,13.4,1.24,1.32,0],
    [4.4,6.85,1.15,2.2,0],[10.1,10.26,1.02,1.24,0],[10.1,6.46,1.01,1.15,.22],
    [10.1,2.28,1.06,1.79,.22]]) windowBay(b, south, x,y,w,h,z);
  panel(b, south, 4.4,1.12,.15, 2.15,3.03,0xddcfb5);
  panel(b, south, 4.4,1.04,.18, 1.76,2.88,0x382a23);
  panel(b, south, 4.4,1.04,.19, .035,2.88,0x201e1c);
  if (!b.compact) {
    for (let i=-3; i<=3; i++) panel(b, south, 4.4+i*.214,1.04,.202, .014,2.88,0x594334);
    box(b, south, 4.63,1.05,.24, .19,.056,.076,bronze);
  }
  opening(b, south, 14.93,6.62,11.24,.95,.54);
  windowBars(b, south, 14.93,8.94,.93,4.61,.045,10);
  box(b, south, 14.93,5.05,.088, 1.67,.11,.25,ridge);
  for (const x of [.64,15.88,39.76]) rod(b, south, [x,-.55,.14],[x,15.36,.14],.081,gutter);
  longRoof(b, site, .28,40.04,-6.47,5.49,15.4,23.96);
  crucifix(b, subframe(site,.56,-.44),24,1.65);
}

// The two projecting chapels have polygonal ends. The narrow bay beside
// the round window is a deep, open arch, with a window on its inner wall.
function chapels(b, site) {
  const h = 10.32;
  const outline = [[16.83,5.08],[16.83,11.46],[21.69,11.46],[25.9,11.46],
    [26.65,11.94],[30.1,11.94],[31.97,10.38],[33.48,12.16],[36.72,12.16],
    [39.72,10.02],[39.72,5.08]];
  for (let i=0; i<outline.length-1; i++) {
    if (i===2) continue;
    const a=outline[i], end=outline[i+1];
    const [at,w] = edge(site, a,end);
    wall(b, site, a,end,h,lime);
    box(b, at, w/2,-.55,.055, w+.04,2.38,.21,0xd7d3c7,'plaster');
    wash(b,at,0,.604,.168,w,-.62,0xd7d3c7,0xb0a790);
    box(b, at, w/2,.67,.075, w+.03,.115,.24,trim);
    for (const y of [1.73,3.8,5.8,7.88,9.78]) panel(b, at, w/2,y,.02, w,.124,trim);
    for (const x of [.2,w-.2]) {
      panel(b, at, x,5.26,.029, .4,9.12,trim);
      if (!b.compact) for (let k=0;k<15;k++) {
        panel(b, at, x,1.34+.55*k,.037, .398,.021,0xcac6b9);
      }
    }
    if (i===0) {
      opening(b, at, 3.2,2.55,7.05,1.17,.77);
      windowBars(b, at, 3.2,4.78,1.15,4.42,.046,8);
    } else if (i===1) {
      for (const [radius,depth,ink] of [[.62,.045,trim],[.47,.062,0xa9a08c],[.36,.083,glass]]) {
        disc(b, at, 2.45,7.21,depth,radius,ink);
      }
      windowBars(b, at, 2.45,7.21,.66,.65,.1,2);
    } else if (i>=4 && i<=8) {
      opening(b, at, w/2,7.24,8.15,1.06,.56);
      windowBars(b, at, w/2,7.71,1.03,.96,.048,2);
      if (i===5 || i===6) {
        windowBay(b, at, w/2,4.22,1.03,3.11,.02,false);
        for (const x of [-.61,.61]) panel(b, at, w/2+x,4.22,.047, .134,3.52,trim);
      } else if (i===4) {
        for (const [r,z,c] of [[.72,.05,trim],[.57,.065,lime]]) disc(b, at, w/2,4.88,z,r,c,8);
      }
    } else if (i===9) windowBay(b, at, 1.95,4.27,1.04,3.39,.02,false);
  }

  const porch = subframe(site,21.69,11.46);
  const width = 4.21, spring = 7.45;
  const arc = archLine(width,2.11,b.compact ? 8 : 16);
  const profile = [[0,-1.2], ...arc.map(([x,y])=>[x+width/2,y+spring]), [width,-1.2]];
  const back = -5.99;
  // Keep the opening clear to the actual back wall of the arch.
  if (b.contact) {
    for (const x of [0,width]) wallContact(b.contact,porch,[x,0],[x,back]);
    wallContact(b.contact,porch,[0,back],[width,back]);
  }
  panel(b, porch, width/2,4.31,back, width+.03,12.1,0x847b6c);
  opening(b, porch,width/2,2.55,6.11,1.27,.71,0x272525,false,back+.015);
  windowBars(b, porch,width/2,4.39,1.27,3.67,back+.075,6);
  const inner=subframe(porch,width,-1.34,-pi/2);
  windowBay(b,inner,0,4.27,.92,3.21,0,false);
  opening(b,inner,0,7.22,8.16,.94,.52);
  for (let i=1;i<profile.length;i++) {
    const [x,y]=profile[i-1], [u,v]=profile[i];
    if (i>1 && i<profile.length-1) {
      face(b, porch, [[x,y,0],[u,v,0],[u,h,0],[x,h,0]], lime, 'plaster');
    }
    const ink = y<0 || v<0 ? 0xeee9da : 0xc3b9a5;
    const span=Math.hypot(u-x,v-y), light=tint(ink,1), shadow=tint(ink,.39);
    b.quad('plaster',porch(x,y,0),porch(u,v,0),porch(u,v,back),porch(x,y,back),ink,
      [0,0,span,0,span,-back,0,-back],undefined,[light,light,shadow,shadow]);
  }
  for (const x of [21.37,33.69]) rod(b, site, [x,-.4,12.34],[x,h,12.34],.083,gutter);
  const a=[16.38,h,12.02], c=[36.93,h,12.64], d=[40.11,h,10.39];
  const p=[22.05,16.3,4.85], q=[35.03,16.3,4.85], r=[39.99,13.09,4.92];
  pitch(b,site,a,c,q,p);
  pitch(b,site,c,d,q);
  pitch(b,site,d,r,q);
  pitch(b,site,[16.38,h,4.72],a,p);
  pitch(b,site,d,[40.11,h,4.72],r);
  for (const [e,f] of [[a,c],[c,d],[d,[40.11,h,4.7]],[a,[16.38,h,4.7]]]) {
    rod(b,site,e,f,.127,gutter,6);
    rod(b,site,[e[0],h-.21,e[2]],[f[0],h-.21,f[2]],.115,stone,5);
  }
  for (const [e,f] of [[a,p],[c,q],[d,q],[p,q]]) rod(b,site,e,f,.094,ridge);
  // Fill the shaded horizontal soffit over both recessed returns.
  face(b,site,[[16.38,h-.09,4.72],a,c,d,[40.11,h-.09,4.72]],0xbcb19b);
  // Surviving sloped masonry at the west edge of the chapels.
  masonry(b,site,15.92,1.97,10.21, 1.86,5.06,.84,0xdedacc,'plaster');
  for (const z of [9.79,10.63]) face(b, site, [[15,4.49,z],[16.85,4.49,z],[16.85,6.88,z]],lime,'plaster');
  face(b, site, [[14.91,4.48,9.72],[14.91,4.48,10.7],[16.87,6.96,10.7],[16.87,6.96,9.72]],0x908679);
  wash(b,site,15.01,4.49,10.644,1.82,-2.14,lime,0x827a69,1.28);
  wash(b,site,15.04,4.51,10.657,1.76,-.57,lime,0x665e53,1.28);
}

function buttress(b, at) {
  // Dressed ashlar steps out beneath each string course. The caps slope
  // back into the wall, leaving a narrow shadow under the drip mould.
  for (const [a,end,w,d] of [[-2.6,3.4,.85,1.27],[3.4,7.74,.78,1.16],
    [7.74,11.43,.74,1.04],[11.43,13.26,.7,.95]]) {
    if (a<0 && b.contact) footprint(b.contact,at,0,d/2,w,d);
    box(b, at, 0,(a+end)/2,d/2, w,end-a,d,0xded8c9,'plaster');
    box(b, at, 0,end-.054,d/2, w+.107,.153,d+.19,0xa79c89);
    if (end>10) wash(b,at,-w/2,end-.13,d+.012,w,-1.35,0xded8c9,0x978e7e);
    if (!b.compact) for (let y=a+.57;y<end-.19;y+=.57) {
      if (y>0) panel(b,at,0,y,d+.017,w,.023,0xbeb5a5);
    }
  }
  const a = [-.442,13.32,1.12], end = [.442,13.32,1.12];
  const c=[.442,14.48,-.02], d=[-.442,14.48,-.02];
  face(b, at, [a,end,c,d],0x857867);
  for (const s of [-1,1]) {
    face(b, at, [[s*.35,13.28,.99],[s*.35,13.28,0],[s*.35,14.45,0]],0xd7d0bc);
  }
}

function lancet(b, at, x) {
  opening(b,at,x,3.53,11.82,1.45,1.32,0x25282b,true);
  box(b,at,x,3.48,.1, 1.84,.147,.38,0x887968);
  for (const s of [-1,1]) {
    const mid=x+s*.357;
    panel(b,at,mid,7.58,.046, .616,8.05,s<0?0x343338:0x242729);
    if (!b.compact) {
      for (let y=4.23;y<11.63;y+=.748) panel(b,at,mid,y,.066, .625,.041,0x756958);
      panel(b,at,mid,7.58,.063, .021,8.05,0x504b48);
    }
    for (const sign of [-1,1]) {
      stroke(b,at,mid,12.31,mid+sign*.297,11.76,.08,.066,0xcebb95);
    }
  }
  box(b,at,x,7.61,.071, .095,8.19,.114,0xcabb9d);
  stroke(b,at,x-.68,11.69,x+.68,11.69,.105,.065,stone);
  if (!b.compact) {
    for (const [r,z,ink] of [[.209,.09,0xdcc49e],[.141,.105,0x383633]]) disc(b,at,x,12.39,z,r,ink,10);
    for (const s of [-1,1]) stroke(b,at,x,12.79,x+s*.368,12.16,.114,.065,stone);
  }
}

function sanctuary(b, site) {
  // Three south lancets and one oblique lancet sit under an independent,
  // slightly lower hipped roof. The last buttress meets the monastery.
  const path = [[39.8,4.18],[52.05,4.18],[55.83,2.19],[57.08,-1.89],[57.08,-8.7],[39.8,-8.7]];
  if (b.contact) wallContact(b.contact,site,path.at(-1),path[0]);
  const top = 15.36, crest = [52.43,23.36,-1.74], start = [39.8,23.36,-1.74];
  const eaves = [[39.8,4.6],[52.19,4.6],[56.16,2.47],[57.48,-1.86],[57.48,-9.02],[39.8,-9.02]];
  for (let i=0;i<path.length-1;i++) {
    const [at,w]=edge(site,path[i],path[i+1]);
    wall(b,site,path[i],path[i+1],top,plaster);
    box(b,at,w/2,3.29,.056, w+.12,.18,.41,0x9d9383);
    box(b,at,w/2,-.7,.035, w+.03,2.57,.16,0xbeaf9c,'plaster');
    if (i<3) wash(b,at,0,.58,.014,w,.54,plaster,0xbcae9c);
    if (i===2) wash(b,at,w*.55,15.29,.019,w*.44,-6.7,plaster,0x978a76);
    const [u,v]=eaves[i], [x,z]=eaves[i+1];
    const a = [u,top,v], end = [x,top,z];
    if (i===0) pitch(b,site,a,end,crest,start);
    else if (i===4) pitch(b,site,a,end,start,crest);
    else pitch(b,site,a,end,crest);
    rod(b,site,a,end,.11,gutter);
    if (i>0) rod(b,site,a,crest,.103,ridge);
    if (i===0) {
      for (const x of [2.03,6.15,10.24]) lancet(b,at,x);
      for (const x of [.13,4.06,8.15]) buttress(b,subframe(at,x,0));
    } else if (i===1) lancet(b,at,w/2);
    if (i>0 && i<4) {
      const [prev]=edge(site,path[i-1],path[i]);
      buttress(b,frame(...at(0,0,0),(at.yaw+prev.yaw)/2));
    }
  }
  rod(b,site,start,crest,.116,ridge);
  crucifix(b,subframe(site,crest[0],crest[2]),crest[1],1.45);
}

// One ring per change in silhouette. In the copperwork the octagonal seams
// continue across the stepped skirt, two bulbs and open lantern.
function rings(b, at, profile, sides, ink, phase = pi/sides) {
  let prev;
  for (const [y,r,light=1] of profile) {
    const row = [];
    for (let i=0;i<sides;i++) {
      const t=phase+i*2*pi/sides;
      row.push(at(r*Math.sin(t),y,r*Math.cos(t)));
    }
    if (prev) for (let i=0;i<sides;i++) {
      const next = (i+1)%sides;
      const tone = light * (1 + .064*Math.sin(5.1*i));
      const color=tint(ink,tone);
      if (sides===8 && y>33) {
        // Highlights run along the raised seams of the weathered copper.
        const edge=tint(color,1.24), shade=tint(color,.81);
        b.quad('solid',prev[i],prev[next],row[next],row[i],color,undefined,undefined,
          [color,shade,color,edge]);
      } else b.quad('solid',prev[i],prev[next],row[next],row[i],color);
    }
    prev=row;
  }
}

function dial(b, at) {
  const centre = 26.49;
  for (const [radius,depth,ink] of [[1.145,.092,0x56352a],[1.067,.109,0xf5ebd7],
    [.623,.118,0x624b3c],[.578,.127,0xe5dfcf],[.351,.136,0xc0a469]]) {
    disc(b,at,0,centre,depth,radius,ink,b.compact?16:32);
  }
  const numbers = ['XII','I','II','III','IIII','V','VI','VII','VIII','IX','X','XI'];
  for (let i=0; i<12; i++) {
    const a=pi*i/6, c=Math.cos(a), s=Math.sin(a);
    function pen(x0,y0,x1,y1,w) {
      stroke(b,at,c*x0+s*y0,centre+c*y0-s*x0,c*x1+s*y1,centre+c*y1-s*x1,.143,w,0x302a27);
    }
    if (b.compact) pen(0,.71,0,1.019,.096);
    else {
      const digits=numbers[i];
      for (let k=0;k<digits.length;k++) {
        const x=(k-(digits.length-1)/2)*.089;
        if (digits[k]==='I') pen(x,.696,x,1.006,.032);
        else {
          const s=digits[k]==='V' ? 0 : .044;
          pen(x-s,.702,x+.044,1.003,.034);
          pen(x+s,.702,x-.044,1.003,.034);
        }
      }
      pen(.205,.776,.217,.84,.05);
    }
  }
  stroke(b,at,0,centre,-.996,centre-.046,.16,.104,0x211d1a);
  stroke(b,at,0,centre,-.043,centre+.61,.169,.108,0x211d1a);
  disc(b,at,0,centre,.18,.13,bronze,10);
}

function tower(b, site) {
  const axis = subframe(site,26.24,-9.12);
  // The crossing in 2025 shows a much paler belfry than the 2018 view.
  masonry(b,axis,0,16.04,0, 6.78,33.42,6.78,0xf5ebd4,'plaster');
  for (let i=0; i<4; i++) {
    const side = subframe(axis,0,0,i*pi/2);
    const at = subframe(side,0,3.39);
    for (const s of [-1,1]) {
      box(b,at,s*2.88,23.05,.049, .5,18.86,.122,trim);
      panel(b,at,s*1.29,26.48,.065, .108,2.77,trim);
    }
    panel(b,at,0,27.88,.047, 6.78,.154,trim);
    panel(b,at,0,29.52,.055, 2.64,3.28,trim);
    for (const s of [-1,1]) {
      const x=s*.581;
      opening(b,at,x,28.021,30.05,.923,.51,0x171d1f,false,.07);
      for (let k=0;k<(b.compact?5:12);k++) {
        const y=28.14+k*(b.compact ? .41 : .183);
        panel(b,at,x,y,.113, .91,b.compact ? .074 : .039,0x56514a);
      }
    }
    for (const x of [-1.17,0,1.17]) {
      box(b,at,x,29.06,.153, .136,2.14,.213,trim);
      box(b,at,x,30.04,.179, .28,.122,.27,stone);
    }
    for (const y of [27.89,31.11]) {
      box(b,at,0,y,.145, 2.97,.145,.339,stone);
      panel(b,at,0,y-.14,.069, 2.85,.115,reveal);
    }
    dial(b,at);
  }
  for (const [y,size,h,ink] of [[23.98,7.08,.22,stone],[24.17,7.26,.14,trim],[31.66,6.98,.17,stone],
    [31.87,7.15,.25,trim],[32.22,7.35,.49,ochre],[32.53,7.55,.15,reveal],
    [32.74,7.72,.27,trim],[32.96,7.97,.18,stone],[33.1,8.07,.119,0x46443d]]) {
    box(b,axis,0,y,0, size,h,size,ink);
  }

  const copper = 0x77917a, dark = 0x39463d;
  rings(b,axis,[[33.13,5.47],[33.38,4.91,.8],[34.56,4.21,.66],[35.13,3.35,.99]],4,0x798376);
  rings(b,axis,[[34.84,2.44],[35.22,2.57,.47],[35.44,2.18,.61],
    [36.39,3.19,.47],[37.25,3.42,.77],[38.15,3.22,1.08],[38.58,2.81,1.13],
    [39.34,1.72,.95],[39.78,1.48,.72],[39.98,1.65,.94],[40.16,1.5,.57],
    [40.72,1.52,.75],[40.89,1.6,.89],[41.04,1.39,.51]],8,copper);
  // Narrow, dark lantern core, with actual daylight between the columns.
  for (let i=0;i<8;i++) {
    const f=subframe(axis,0,0,pi*(i+.5)/4);
    if (!b.compact) {
      rod(b,f,[0,36.39,3.2],[0,37.25,3.43],.034,dark,3);
      rod(b,f,[0,37.25,3.43],[0,38.15,3.23],.034,dark,3);
      rod(b,f,[0,38.15,3.23],[0,38.58,2.82],.034,dark,3);
    }
    rod(b,f,[0,40.93,1.317],[0,42.57,1.317],.138,dark,b.compact?5:8);
    if (!b.compact) {
      rod(b,f,[0,42.32,1.317],[0,42.51,1.317],.224,copper);
      const bay=subframe(axis,0,0,pi*i/4);
      const arc=archLine(.962,.378,6);
      for (let j=1;j<arc.length;j++) {
        const [x,y]=arc[j-1], [xx,yy]=arc[j];
        stroke(b,bay,x,42.04+y,xx,42.04+yy,1.27,.125,dark);
      }
    }
  }
  rod(b,axis,[0,40.89,0],[0,42.57,0],.46,0x262724,8);
  rings(b,axis,[[42.39,1.37],[42.62,1.65,.73],[42.96,1.47,.65],[43.37,1.92,.52],
    [43.72,1.93,.77],[44.33,.75,1.04],[44.61,.71,.65],[45.08,1.18,.57],
    [45.86,1.34,.83],[46.37,1.11,1.08],[46.96,.29,.88],[47.96,.181,.85],
    [48.31,.49,.5],[48.63,.43,.83],[48.94,.125,.86],[50.47,.078,.79]],8,copper);
  rings(b,axis,[[50.19,.094],[50.43,.411,.61],[50.86,.468,.85],[51.18,.279,1],[51.29,.041,.88]],8,dark);
  crucifix(b,subframe(axis,0,0,-pi/2),51.25,4.06);
  if (!b.compact) rod(b,axis,[.26,51.12,0],[3.62,33.15,.14],.016,bronze,3);
}

// The west screen has two tiers of three filled niches. The two shells
// below the outer saints are empty. Give each figure a stone silhouette
// and model the folds rather than placing artwork on the façade.
function niche(b, at, x, y, w, h, figure, variation) {
  const cap = y+h-.44*w, d = .19;
  opening(b,at,x,y,cap,w,.44*w,figure ? 0x827b70 : 0xe9e3d8,false,.033);
  for (let k=-3;k<=3;k++) {
    const a=pi*.14*k;
    stroke(b,at,x,cap-.069*w,x+w*.44*Math.sin(a),cap+w*.39*Math.cos(a),.145,.037*w,0xb6aea1);
  }
  box(b,at,x,y-.061,d, w+.216,.129,.45,stone);
  if (!figure) return;
  box(b,at,x,y-.18,.16, .69*w,.176,.34,0xd7d1c5);
  const position = subframe(at,x,.224);
  const s = h/2.5;
  const ink = variation===0 ? 0xdcd6c7 : 0xcac3b5;
  rings(b,position,[[y,.32*s],[y+.123*s,.379*s],[y+.891*s,.242*s,.86],
    [y+1.27*s,.196*s,.8],[y+1.528*s,.312*s,1.07],[y+1.636*s,.127*s,1]],b.compact?5:8,ink);
  const head=subframe(position,.043*variation*s,.04);
  rings(b,head,[[y+1.587*s,.118*s],[y+1.76*s,.163*s],[y+1.9*s,.14*s],[y+1.977*s,.028*s]],6,ink);
  for (const sign of [-1,1]) {
    const a=[sign*.216*s,y+1.45*s,.037], elbow=[sign*.338*s,y+1.11*s,.14*s];
    const wrist=sign===variation ? [sign*.403*s,y+1.32*s,.284*s] : [sign*.065*s,y+1.3*s,.234*s];
    rod(b,position,a,elbow,.103*s,ink);
    rod(b,position,elbow,wrist,.084*s,ink);
  }
  if (!b.compact) {
    for (let i=-1;i<=1;i++) {
      rod(b,position,[.169*i*s,y+.093*s,.302*s],[.111*(i+.35)*s,y+.992*s,.188*s],.033*s,0xaea494,4);
    }
    for (const s of [-1,1]) {
      stroke(b,at,x+s*w*.5,y-.133,x,y-.389,.173,.089,trim);
    }
  }
}

function pilaster(b, at, x, bottom, top, w) {
  box(b,at,x,(top+bottom)/2,.118, w,top-bottom,.268,trim,'plaster');
  for (const [y,width,h,d,color] of [[bottom,w+.22,.15,.4,stone],[bottom+.17,w+.085,.19,.319,trim],
    [top-.57,w+.059,.108,.323,stone],[top-.312,w+.142,.415,.341,trim],
    [top-.07,w+.258,.14,.468,stone],[top+.08,w+.326,.168,.498,trim]]) {
    box(b,at,x,y,d/2,width,h,d,color);
  }
  if (!b.compact) {
    for (const side of [-1,1]) {
      disc(b,at,x+side*w*.423,top-.253,.362,.151,0xcec4af,10);
      disc(b,at,x+side*w*.423,top-.253,.377,.078,trim,8);
      stroke(b,at,x+side*w*.398,top-.214,x,top-.558,.373,.108,0xe6dfcd);
    }
  }
}

function cornice(b, at, top, width) {
  for (const [off,extra,h,d,ink] of [[-.85,-.35,.17,.382,stone],[-.673,-.17,.193,.47,trim],
    [-.436,-.11,.293,.51,0xd4cbbc],[-.27,.045,.086,.615,0x9a8d7b],
    [-.132,.21,.206,.694,trim],[.029,.45,.147,.793,stone]]) {
    box(b,at,0,top+off,d/2-.138,width+extra,h,d,ink);
  }
}

function westPortal(b,site) {
  const at = subframe(site,-.061,0,-pi/2);
  const low = -1.02, breakY = 14.37;
  masonry(b,at,0,(breakY-2.95)/2,-.372, 10.96,breakY+2.95,.75,ochre,'plaster');
  box(b,at,0,-1.13,-.078, 11.06,3.04,.338,stone,'plaster');
  wash(b,at,-5.46,.38,.098,10.92,-.9,stone,0xa69b89);
  for (const side of [-1,1]) {
    for (const x of [side*2.568,side*4.931]) {
      masonry(b,at,x,1.213,.152, 1.091,1.894,.409,0xefe9dc,'plaster');
      box(b,at,x,2.185,.173, 1.306,.188,.514,stone);
      pilaster(b,at,x,2.365,13.33,.856);
    }
    niche(b,at,3.733*side,2.919,.814,2.82,false,0);
    niche(b,at,3.733*side,8.35,.92,2.723,true,side);
    wash(b,at,3.733*side-.61,.39,.02,1.22,.59,ochre,0xc0ad91);
    if (!b.compact) {
      for (let k=-3;k<=3;k++) {
        const x=side*3.733+.137*k, y=11.42+.031*k*k;
        disc(b,at,x,y,.095,.104,trim,6);
        disc(b,at,side*(.83+.152*k),12.68-.077*k,.093,.132,trim,6);
      }
    }
  }
  niche(b,at,0,9.362,.966,2.932,true,0);
  cornice(b,at,breakY,11.02);

  // The door is a dark double leaf and a semicircular glazed fanlight.
  const entry = subframe(at,0,.115);
  opening(b,entry,0,low,1.927,2.247,1.151,0x211c1a);
  panel(b,entry,0,.484,.088, 2.118,2.879,0x362a23);
  panel(b,entry,0,.484,.102, .065,2.879,0x19191a);
  for (const s of [-1,1]) {
    box(b,entry,1.36*s,.465,.143, .489,3.01,.44,0xcbbb9f,'plaster');
    box(b,entry,1.36*s,1.901,.211, .638,.188,.493,stone);
    box(b,entry,1.36*s,2.819,.135, .412,1.74,.342,0xd1c4ad);
    if (!b.compact) {
      for (let k=0;k<6;k++) panel(b,entry,s*1.36,-.61+k*.422,.374,.492,.029,0x9c8b74);
      for (const y of [-.445,.548,1.442]) {
        panel(b,entry,s*.544,y,.122, .785,.632,0x493a2e);
        panel(b,entry,s*.544,y,.137, .696,.552,0x362923);
      }
    }
  }
  for (let m=-2;m<=2;m++) {
    const h=Math.sqrt(1.11**2-(m*.39)**2);
    panel(b,entry,m*.39,1.946+h/2,.095, .051,h,0x675341);
  }
  panel(b,entry,0,2.332,.113,2.07,.064,joint);
  for (const [y,w,c] of [[3.48,3.168,stone],[3.61,3.39,trim],[3.76,3.55,0xb7aa98],[3.93,3.68,stone]]) {
    box(b,entry,0,y,.192, w,.156,.533,c);
  }
  const arc=archLine(3.543,.926,14);
  for (let i=1;i<arc.length;i++) {
    const [x,y]=arc[i-1],[u,v]=arc[i];
    face(b,entry,[[x,3.974,.175],[x,4.049+y,.175],[u,4.049+v,.175],[u,3.974,.175]],0xc5b69d);
    stroke(b,entry,x,4.049+y,u,4.049+v,.374,.153,0x867b69);
    if (!b.compact) stroke(b,entry,x,4.17+y,u,4.17+v,.432,.091,trim);
  }
  face(b,entry,[[-.55,4.067,.409],[.55,4.067,.409],[.405,4.887,.409],[-.405,4.887,.409]],0xa29078);
  disc(b,entry,0,4.51,.421,.335,0x867863);
  for (const side of [-1,1]) {
    opening(b,at,side*.557,5.261,7.165,.871,.517,glass,false,.059);
    windowBars(b,at,side*.557,6.311,.821,2.108,.158,5);
    stroke(b,at,side*1.384,8.232,side*.304,8.755,.234,.16,trim);
    stroke(b,at,side*1.384,8.324,side*.304,8.847,.242,.067,stone);
  }
  for (const y of [5.188,8.148]) box(b,at,0,y,.169,2.641,.139,.41,stone);
  if (!b.compact) {
    for (let i=-4;i<=4;i++) panel(b,at,i*.264,6.663,.244, .028,2.781,0x413b32);
    for (let i=0;i<8;i++) panel(b,at,0,5.347+i*.383,.248, 2.292,.028,0x413b32);
  }

  // Swept gable shoulders, figured in low relief, then the smaller order.
  const profile=[[14.41,5.26],[14.98,5.445],[15.65,5.408],[16.18,5.201],[16.92,4.572],
    [17.71,3.986],[18.82,3.367],[19.79,3.043],[21.5,3.018]];
  for (let i=1;i<profile.length;i++) {
    const [y,w]=profile[i-1],[h,d]=profile[i];
    face(b,at,[[-w,y,0],[w,y,0],[d,h,0],[-d,h,0]],ochre,'plaster');
    for (const s of [-1,1]) {
      face(b,at,[[s*w,y,0],[s*d,h,0],[s*d,h,-.624],[s*w,y,-.624]],0xcebba8);
      stroke(b,at,s*(w-.094),y,s*(d-.094),h,.039,.159,trim);
      rod(b,at,[s*w,y,-.222],[s*d,h,-.222],.098,stone);
    }
  }
  for (const s of [-1,1]) {
    for (const x of [.996,2.612]) pilaster(b,at,s*x,14.618,20.57,.607);
    if (!b.compact) {
      let prev;
      for (let k=0;k<=24;k++) {
        const t=k*.325, r=.086+k*.039;
        const x=s*(4.022+Math.cos(t)*r), y=15.45+Math.sin(t)*r*.758;
        if (prev) stroke(b,at,...prev,x,y,.095,.082,trim);
        prev=[x,y];
      }
    }
    niche(b,at,s*1.814,15.77,.68,2.53,true,s);
  }
  niche(b,at,0,16.02,.712,2.62,true,0);
  cornice(b,at,21.58,6.355);
  face(b,at,[[-3.359,21.53,0],[3.359,21.53,0],[0,24.02,0]],ochre,'plaster');
  for (const s of [-1,1]) {
    face(b,at,[[s*3.359,21.53,.129],[0,24.02,.129],[0,24.02,-.64],[s*3.359,21.53,-.64]],stone);
    stroke(b,at,0,23.933,s*3.362,21.437,.202,.293,trim);
    stroke(b,at,0,23.682,s*2.93,21.462,.211,.113,stone);
  }
  disc(b,at,0,22.32,.097,.484,0x998e7c);
  disc(b,at,0,22.48,.124,.185,0xe1d7c7);
  for (const s of [-1,1]) {
    stroke(b,at,s*.34,22.36,0,22.13,.146,.172,stone);
    stroke(b,at,s*.37,21.98,0,22.19,.157,.171,0xddd2bb);
  }
  crucifix(b,at,24.04,1.484);
}

// The church shares its north side with the monastery. Its south-facing
// half-hipped end was already white in the 2025 crossing view. The distant
// returns follow the mapped cloister, with estimated hidden elevations.
function monastery(b, site) {
  const [west,length] = edge(site,[3.64,-56],[.46,-5.61]);
  masonry(b,west,length/2,4.46,-7.16, length,15.32,14.32,0xe5ded0,'plaster');
  longRoof(b,west,-.23,length+.04,-14.55,.29,12.12,18.05,4.4,0xf6e6db);
  box(b,west,length/2,4.32,.081, length,.255,.243,0xb7ab97);
  box(b,west,length/2,-1.23,.023, length,2.184,.176,0xc0b4a1,'plaster');
  for (let i=0;i<13;i++) {
    const x=length-1.83-i*3.864;
    for (const y of [1.731,6.395,10.218]) {
      windowBay(b,west,x,y,1.116,1.638,0,i<5);
    }
  }
  for (const x of [.41,17,34,length-.39]) rod(b,west,[x,-2.16,.19],[x,12.18,.19],.086,gutter);
  const [north,w] = edge(site,[3.64,-55.97],[73.25,-51.13]);
  masonry(b,north,w/2,4.49,5.63,w,15.29,11.27,0xded7c7,'plaster');
  longRoof(b,north,-.25,w+.3,-.25,11.56,12.17,17.84,5.51,0xefdfd3);
  const [east,run] = edge(site,[69.93,-.33],[73.25,-51.13]);
  const z = -13.13, half=z/2, height=10.63;
  masonry(b,east,run/2,3.83,half,run,13.63,-z,plaster,'plaster');
  const end = subframe(east,0,0,-pi/2);
  // A low triangular hip above the clipped gable.
  const a=[0,height,z-.21], c=[0,height,.21], p=[-.017,14.24,-10.51], q=[-.017,14.24,-2.62];
  const crest=[3.78,17.78,half], rear=[run-4.8,17.78,half];
  const f=[run,height,z-.21], g=[run,height,.21];
  face(b,east,[a,c,q,p],plaster,'plaster',[z,0,0,0,-2.62,3.61,-10.51,3.61]);
  pitch(b,east,q,p,crest);
  pitch(b,east,a,f,rear,crest);
  pitch(b,east,g,c,crest,rear);
  pitch(b,east,a,crest,p);
  pitch(b,east,c,q,crest);
  pitch(b,east,f,g,rear);
  for (const [m,n] of [[a,p],[p,q],[q,c],[c,g],[a,f]]) rod(b,east,m,n,.129,gutter);
  for (const [m,n] of [[p,crest],[q,crest],[crest,rear]]) rod(b,east,m,n,.122,ridge);
  for (const x of [-11.01,-7.37,-3.36]) {
    windowBay(b,end,x,8.69,.712,1.09,0,false);
    if (x!==-7.37) windowBay(b,end,x,2.53,.825,1.211,0,false);
  }
  box(b,end,-6.56,-.44,.038,13.16,3.004,.145,0xd2cbbf,'plaster');
  for (let i=0;i<10;i++) for (const y of [3.04,7.89]) windowBay(b,east,2.6+i*4.77,y,1.04,1.65,0,false);
}

const courtLime=0xefe4ca;

function arcade(b, at, x, w, from, spring, rise, top, upper) {
  const count = b.compact ? 6 : 10;
  const arc=archLine(w,rise,count);
  const depth=1.168;
  const left=x-w/2, right=x+w/2;
  // The upstairs loggia is open between round columns. Only the ground
  // floor has deep masonry jambs that extend all the way to the sill.
  if (!upper) for (const jamb of [left,right]) {
    face(b,at,[[jamb,from,0],[jamb,spring,0],[jamb,spring,-depth],[jamb,from,-depth]],stone);
    panel(b,at,jamb,(from+spring)/2,.014,.09,spring-from,trim);
  }
  face(b,at,[[left,from,0],[right,from,0],[right,from,-depth],[left,from,-depth]],reveal);
  for (let i=1;i<arc.length;i++) {
    const [u,v]=arc[i-1],[a,h]=arc[i];
    const p=[x+u,spring+v,0], q=[x+a,spring+h,0];
    face(b,at,[p,q,[x+a,top,0],[x+u,top,0]],courtLime,'plaster');
    face(b,at,[p,q,[x+a,spring+h,-depth],[x+u,spring+v,-depth]],0xaea793);
    stroke(b,at,x+u,spring+v,x+a,spring+h,.014,.087,trim);
  }
  panel(b,at,x,(from+top)/2,-depth+.01,w,top-from,upper ? 0x827f6d : 0x8a8778);
  panel(b,at,x,(from+spring)/2,-depth+.024,w*.314,spring-from,0x4b4339);
  box(b,at,x,from-.052,.035,w+.124,.113,.148,upper ? stone : 0x524b40);
}

function guestHouse(b,site) {
  const [court,length]=edge(site,[-4.33,7.29],[-37.66,17.09]);
  const split=20.24, eave=7.21;
  masonry(b,court,length/2,2.154,-4.76,length,10.101,7.154,courtLime,'plaster');
  const side=subframe(court,0,0,-pi/2);
  for (const x of [-6.53,-3.56]) {
    windowBay(b,side,x,5.682,1.04,1.505,0,false);
    if (x===-3.56) windowBay(b,side,x,1.042,.837,1.112,0,false);
  }
  opening(b,side,-6.17,-.41,1.46,1.078,.592);
  const outside=subframe(court,0,-8.337,pi);
  for (let i=0;i<10;i++) {
    const x=-1.538-3.433*i;
    windowBay(b,outside,x,5.487,1.013,1.437,0,false);
    if (i%2===0) windowBay(b,outside,x,.948,.934,1.127,0,false);
  }
  masonry(b,court,split/2,-1.023,-.598,split,4.413,1.19,plaster,'plaster');
  box(b,court,split/2,4.255,-.595,split,.862,1.191,courtLime,'plaster');
  box(b,court,split/2,4.663,.013,split,.102,.136,stone);
  panel(b,court,split/2,3.593,.018,split,.088,trim);
  const step = (split-1.52)/5;
  for (let i=0;i<5;i++) {
    const x=.76+(i+.5)*step;
    arcade(b,court,x,2.708,1.181,2.526,1.29,3.824,false);
    arcade(b,court,x,3.498,4.682,5.528,1.282,eave,true);
    if (i>=2) opening(b,court,x,.023,.389,.464,.092,0x36332f);
  }
  for (let i=0;i<=5;i++) {
    const x=.76+i*step;
    box(b,court,x,2.501,-.588,1.036,2.65,1.176,courtLime,'plaster');
    box(b,court,x,6.36,-.593,.246,1.7,1.186,courtLime,'plaster');
    rod(b,court,[x,4.65,-.135],[x,5.55,-.135],.132,trim,b.compact?5:8);
    box(b,court,x,5.537,-.176,.419,.146,.482,stone);
    if (!i || i===5) box(b,court,i?split-.299:.299,3.693,-.609,.601,7.05,1.217,courtLime,'plaster');
  }
  opening(b,court,19.51,-1.23,.704,.942,.253,0x423027,false,.029);
  box(b,court,19.15,1.653,.121,.133,.28,.198,bronze);
  wash(b,court,16.64,-.92,.016,2.21,.89,plaster,0x958c72);
  masonry(b,court,(length+split)/2,2.11,-.591,length-split,10.28,1.182,0xe7d7b8,'plaster');
  for (const x of [22.1,25.86,29.61,33.16]) {
    windowBay(b,court,x,4.89,1.24,1.76);
    if (x<26) windowBay(b,court,x,.5,.884,.942);
  }
  opening(b,court,30.23,-1.23,1.26,4.231,1.273,0x5c3428);
  longRoof(b,court,-.31,split+.29,-8.71,.343,eave,11.11,3.69,0xf5dfcc);
  longRoof(b,court,split-.27,length+.29,-8.71,.322,7.26,11.51,3.894);
  box(b,court,9.615,11.192,-4.793,1.715,3.99,.91,plaster,'plaster');
  box(b,court,9.615,13.234,-4.793,1.94,.163,1.057,gutter);
  for (const x of [9.136,9.609,10.069]) panel(b,court,x,12.916,-4.32,.219,.295,glass);
  rod(b,court,[split,-1.22,.187],[split,eave,.187],.091,gutter);
}

// The lawn falls away from the pedestrian crossing. Sample the same height
// field as the verge under both edges of the walk and under every planter.
function churchyard(b, site, level, plants) {
  const height = (x,z) => {
    const [u,,v] = site(x,0,z);
    return level(u,v)-b.base;
  };
  function pave(rows, columns, point) {
    let prev;
    for (let i=0;i<=rows;i++) {
      const row=[];
      for (let j=0;j<=columns;j++) {
        const [x,z,rise=.093] = point(i/rows,j/columns);
        row.push([x,height(x,z)+rise,z]);
      }
      if (prev) for (let j=0;j<columns;j++) {
        const corners=[prev[j],prev[j+1],row[j+1],row[j]];
        face(b,site,corners,b.materials.court.map ? 0xebeae7 : 0xa39e94,'court',
          corners.flatMap(([x,,z])=>[x,-z]));
      }
      prev=row;
    }
  }
  pave(18,6,(t,s) => {
    const x=-50+50.11*t;
    return [x,-4.41+(11.25+Math.max(0,-x-4)*.303)*s];
  });
  pave(6,2,(t,s)=>[-3.861+t*20.8,5.08+s*4.77,.111]);
  pave(14,2,(t,s)=>[4.92+4.54*t+(s-.5)*3.54,9.78+28.43*t,.105]);
  pave(3,2,(t,s)=>[21.62+4.47*s,4.93+7.128*t,.08]);

  // The mapped placements use the same clipped boxwood and shrub models as Tour.
  // One clipped run, then four rounder heads. The western pair sits in
  // shade in the 2025 crossing view and the exposed tips are straw coloured.
  for (const [x,z,r,h,tone] of [[23.19,32.95,1.12,1.71,0x776a37],[24.54,33.09,1.09,1.81,0x81753c],
    [26.91,33,1.05,1.68,0xae9f43],[28.17,32.69,1.09,1.75,0xa59542],
    [29.37,32.99,.918,1.61,0xaf9647],[31.27,32.98,.936,1.49,0xa38b43]]) {
    const [u,y,v]=site(x,height(x,z),z);
    const level=y-elevation(u,v)-.13;
    if (x<26) {
      const [a,,c]=site(x-r*.65,0,z), [d,,e]=site(x+r*.65,0,z);
      clipped(plants,[a,c],[d,e],h,{ kind:'box',tone,width:r*1.68,level,rough:.18,dry:.14 });
    } else clippedDome(plants,u,v,h,r*1.94,{ kind:'box',tone,taper:.04,level });
  }
  function bed(x,z,h,w,kind,hue) {
    const [u,y,v]=site(x,height(x,z),z);
    shrub(plants,u,v,h,w,kind,{ tint:hue,level:y-elevation(u,v),detail:b.compact ? 0 : 1 });
  }
  for (const x of [59.43,61.27,63.31,65.04]) {
    const [u,,v]=site(x,0,3.98);
    b.contact?.post(u,v,.125);
    placeTree(plants,u,v,8.94+.34*Math.sin(x),2.89,'thuja',b.compact ? 0 : 1);
  }
  for (const x of [43.12,44.98,46.84,48.69]) bed(x,9.28,1.38,1.41,'privet',[1.18,.66,.42]);
  for (const x of [40.47,41.83,43.04,44.16]) {
    bed(x,23+.838*Math.sin(x),1.32+Math.sin(x)*.29,1.91,'hazel',[1.53,.91,.65]);
  }
  const [hx,hy,hz]=site(14.86,height(14.86,13.07),13.07), [endX,,endZ]=site(18.47,0,13.07);
  clipped(plants,[hx,hz],[endX,endZ],1.28,{kind:'box',tone:0x75803e,width:1.55,level:hy-elevation(hx,hz)});
  for (let i=0;i<6;i++) {
    const [u,,v]=site(-11-i*4.381,0,-7.76);
    b.contact?.post(u,v,.19);
    placeTree(plants,u,v,11.31+Math.sin(i*2.47)*2.08,8.12,'lime',b.compact ? 0 : 1);
  }
  // Raised floodlights, facing the nave. The traffic signs belong to the road.
  const lampBase=height(16.95,21.5);
  const lamp=subframe(site,16.95,21.5);
  const [lx,,lz]=lamp(0,0,0);
  b.contact?.post(lx,lz,.084);
  rod(b,lamp,[0,lampBase-.128,0],[0,lampBase+3.46,0],.084,0x373b36,7);
  box(b,lamp,0,lampBase+3.49,0,1.56,.092,.095,bronze);
  for (const s of [-1,1]) {
    const x=s*.426, y=lampBase+3.888;
    box(b,lamp,x,y,0,.689,.582,.179,0x353934);
    panel(b,lamp,x,y,-.101,.56,.452,0xb4b7a4);
  }
  // White stone planters on the western approach and at the path opening.
  for (const [x,z] of [[-31.5,-2.61],[-31.5,-.91],[-31.5,.82],[-31.5,6.56],[-31.5,8.27],
    [-31.5,9.96],[-31.5,11.67],[6.26,32.01],[7.34,32.05],[9.58,32.05],[10.63,32.1]]) {
    const y=height(x,z)+.045;
    const west=x<0;
    const at=subframe(site,x,z,west?pi/2:0);
    const w=west?1.612:.723;
    masonry(b,at,0,y+.275,0,w-.099,.461,.604,0xd3cdbc,'plaster');
    box(b,at,0,y+.497,0,w,.126,.683,stone);
    box(b,at,0,y+.568,0,w-.103,.025,.55,0x574735);
    if (!b.compact && west) for (const s of [-1,0,1]) {
      const [u,h,v]=at(s*.453,y+.46,0);
      shrub(plants,u,v,.45,.58,'rose',{level:h-elevation(u,v),detail:0});
    }
  }
  if (!b.compact) {
    const board=subframe(site,-34.69,-3.14,-pi/2);
    const y=height(-34.69,-3.14);
    if (b.contact) wallContact(b.contact,board,[-.69,0],[.69,0]);
    for (const x of [-.69,.69]) box(b,board,x,y+1.58,0,.068,3.32,.068,0xe1e0d7);
    box(b,board,0,y+2.26,0,1.39,1.91,.083,0xe7e6db);
    panel(b,board,0,y+2.26,.051,1.318,1.828,0x393e3d);
    panel(b,board,0,y+2.26,.063,1.268,1.774,0xf5f2e7);
    // Three blocks of print and the small site plan, all in the solid batch.
    panel(b,board,0,y+3.066,.076,1.103,.055,0x4c4940);
    for (let i=0;i<30;i++) {
      const w=i>=24 ? .759 : i%10===9 ? .841 : 1.151+.031*Math.sin(i*3.71);
      panel(b,board,-.58+w/2,y+2.979-i*.049-Math.floor(i/10)*.039,.077,w,.022,
        i>=10 && i<20 ? 0x996c58 : 0x726f64);
    }
    panel(b,board,.408,y+1.591,.077,.32,.249,0xb4b3a5);
    for (const s of [-1,1]) stroke(b,board,.3,y+1.59,.48,y+1.59+s*.085,.084,.031,0x67665c);
  }
}

export function addChurch(scene, maps, ground, compact, light, contact) {
  const level = (x,z) => {
    const point = ground(x,z);
    return typeof point==='number' ? point : point.height;
  };
  const base = level(-78.4,-290.8);
  const site = frame(-90.36,base,-304.32,-.5979);
  function finish(map, factor, cast = true) {
    const material = surface(map || null,{roughness:.89},cast);
    if (map) material.color.setRGB(...factor);
    return material;
  }
  const materials = {
    solid:finish(null),
    plaster:finish(maps.white_plaster_02,[3.59,3.91,4.64]),
    tiles:finish(maps.clay_roof_tiles_02,[.952,.981,1.313]),
    court:finish(maps.concrete_pavement,[1.02,1.139,1.358],false),
  };
  materials.solid.userData.compact=compact;
  materials.solid.userData.patina=false;
  const b = new Batch(scene,materials,1024);
  b.contact=contact;
  b.base=base;
  b.compact=compact;
  nave(b,site);
  chapels(b,site);
  sanctuary(b,site);
  tower(b,site);
  westPortal(b,site);
  monastery(b,site);
  guestHouse(b,site);
  const plants=plantBatch(scene,compact,light,maps.bark_brown_02);
  churchyard(b,site,level,plants);
  plants.flush();
  b.flush();
  return {base,portal:site(0,-.8,0),tower:site(26.24,33.1,-9.12)};
}
