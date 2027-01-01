import { DoubleSide, Mesh, MeshBasicMaterial, PlaneGeometry, Shape, ShapeGeometry } from 'three';
import { crossingFigure } from '../../tour/tools/voznja/sign-figures.js';
import { corridorGround } from './corridor.js';
import { elevation } from './route-data.js';
import { matte, paint } from './visual-materials.js';

// October 2025 parking-side and yard views. OSM footprints 1498761278–81
// give the staggered apartment rows behind the hedge. Their rear elevations,
// roof pitches and the outbuildings visible through the gaps are estimates.
// All parts go into the gallery's existing static material batches.
export function firstBlock(still,box,light,maps,kit) {
  const {panel,group,hipRoof,gable,chimney,glass,smoked,white,iron,
    frame,lime,plinth,sill,oldTile,putty,render,rose,pipe} = kit;
  const roof = matte(0x9b5140,maps.clay_roof_tiles_02,[.89,.8,.82]);
  const blind = matte(0xc9c5b8);
  const chalk = matte(0xe2dfd3,maps.white_plaster_02,[2.59,2.61,2.69]);
  const ground = (x,z) => z < -24 ? corridorGround(x,z).height : elevation(x,z);
  function wall(parent,finish,width,length,eave) {
    box(parent,finish,0,(eave-1.6)/2,length/2,width,eave+1.6,length);
    box(parent,plinth,0,-.52,length/2,width+.083,2.12,length+.083);
    box(parent,iron,0,eave-.07,length/2,width+.61,.144,length+.61);
  }
  function sash(face,x,y,w,h,variant) {
    panel(white,x,y,-.041,w,h,face);
    panel(variant%3 ? smoked : glass,x,y,-.063,w-.158,h-.172,face);
    if (!light) {
      panel(white,x,y,-.081,.059,h-.12,face);
      panel(sill,x,y-h/2,-.086,w+.17,.082,face);
    }
    if (variant%4===1) panel(blind,x,y+.212*h,-.097,w-.11,.47*h,face);
  }
  function apartments(x,z,yaw,length,finish,tiles) {
    const home = group(still,x,ground(x,z),z,yaw);
    const width=11.94, eave=7.21;
    wall(home,finish,width,length,eave);
    hipRoof(home,tiles,width,length,eave,2.86);
    for (const pos of [.22,.52,.78]) chimney(home,-.69,9.68,pos*length);
    // Fewer openings on the ends than on the long balcony elevations.
    for (const i of [0,1]) {
      const y=2.24+i*3.13;
      sash(home,-3.96,y,2.34,1.44,1+i);
      sash(home,-.83,y,2.21,1.46,4-i);
      if (i===1) sash(home,3.54,y,1.38,1.45,3);
    }
    pipe(home,1.24,eave);
    box(home,white,3.21,3.08,-.183,.87,.61,.387);
    panel(sill,3.21,3.08,-.387,.62,.44,home);
    for (const side of [-1,1]) {
      const sideWall=group(home,side*width/2,0,length/2,-side*Math.PI/2);
      const n = Math.round(length/3.91);
      for (let i=0;i<n;i++) {
        const u=(i+.5-n/2)*length/n;
        const balcony=i===1||i===n-2;
        for (const floor of [0,1]) {
          const y=2.29+floor*3.13;
          sash(sideWall,u,y-(balcony ? .29 : 0),balcony?2.45:1.75,balcony?2.12:1.41,i+floor*3);
          if (!balcony) continue;
          box(sideWall,sill,u,y-1.36,-.59,2.98,.146,1.31);
          box(sideWall,iron,u,y-.43,-1.196,2.91,.068,.084);
          if (light) panel(putty,u,y-.906,-1.17,2.86,.774,sideWall);
          else {
            for (let j=-6;j<=6;j++) panel(iron,u+j*.232,y-.86,-1.2,.043,.903,sideWall);
            for (const end of [-1,1]) box(sideWall,iron,u+end*1.41,y-.43,-.614,.054,.062,1.19);
          }
        }
      }
      pipe(sideWall,length/2-.23,eave);
    }
  }
  apartments(50.25,-43.8,2.356,23.86,render,oldTile);
  apartments(40.6,-78.2,2.356,23.82,chalk,roof);
  apartments(74.85,-67.7,2.356,23.82,lime,roof);
  // East of the hall. Shorter two-storey range on the same diagonal.
  const east=group(still,36.55,ground(36.55,-9.25),-9.25,2.388);
  wall(east,rose,10.91,18.19,6.42);
  hipRoof(east,roof,10.91,18.19,6.42,2.47);
  const facade=group(east,5.46,0,9.095,-Math.PI/2);
  for (const u of [-6.83,-3.72,0,3.72,6.83]) {
    sash(facade,u,2.02,1.42,1.49,3);
    sash(facade,u,4.87,1.47,1.54,Math.round(u+8));
  }

  // The west is a yard, not another continuous street wall. Keep the
  // open foreground between the double gable and OSM house 1259791702.
  for (const [x,z,yaw,w,d,eave,rise,finish] of [
    [-50.35,-23.48,-1.54,10.4,10.1,5.56,2.32,chalk],
    [-44.1,-50.95,-1.67,8.35,9.71,3.17,2.15,lime],
    [-62.15,-56.4,-1.81,6.39,5.69,3.19,1.47,render],
    [-67.1,-92.9,-1.77,10.34,9.09,5.6,2.56,chalk],
    [-64.7,-74.26,-1.79,10.01,14.61,3.15,1.43,putty],
  ]) {
    const home=group(still,x,ground(x,z),z,yaw);
    wall(home,finish,w,d,eave);
    gable(home,w,d,eave,rise,finish);
    box(home,frame,0,eave-.2,-.062,w+.3,.121,.121);
    for (const dx of [-.31,.31]) {
      sash(home,dx*w,eave-1.43,1.4,1.31,dx>0?1:2);
      if (eave>5) sash(home,dx*w,1.61,1.4,1.29,3);
    }
    panel(iron,0,1.19,-.068,1.23,2.34,home);
    panel(frame,0,1.115,-.082,1.08,2.177,home);
    if (eave>5) chimney(home,.68,eave+rise-.48,d*.68);
  }

  // A pedestrian warning facing uphill traffic is visible from the gallery
  // stair. The reverse side reads as bare metal on the church-bound drive.
  const warning=group(still,-5.85,elevation(-5.85,-.91)+.117,-.91,-.098);
  box(warning,sill,0,1.39,0,.052,2.78,.052);
  const red=matte(0xb2322c);
  function triangle(w,h,depth,finish) {
    const shape=new Shape();
    shape.moveTo(-w/2,-h/3);
    shape.lineTo(w/2,-h/3);
    shape.lineTo(0,2*h/3);
    shape.closePath();
    const face=new Mesh(new ShapeGeometry(shape),finish);
    face.rotation.y=Math.PI;
    face.position.set(0,2.484,depth);
    warning.add(face);
  }
  const back=matte(0xbcbeb8);
  back.side=DoubleSide;
  triangle(.933,.817,-.036,back);
  triangle(.908,.792,-.054,red);
  triangle(.701,.614,-.067,white);
  box(warning,back,0,1.966,-.052,.681,.263,.052);
  const markings = new Mesh(new PlaneGeometry(.69,.85),new MeshBasicMaterial({
    transparent:true,depthWrite:false,map:paint(96,128,c=>{
      crossingFigure(c,48,1,63,'#24282b','#f4f1e7');
      c.fillStyle='#24282b';
      c.font='bold 22px sans-serif'; c.textAlign='center';
      c.fillText('100 m',48,114);
    }),
  }));
  markings.rotation.y=Math.PI;
  markings.position.set(0,2.249,-.092);
  warning.add(markings);
}
