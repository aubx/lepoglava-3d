import * as T from 'three';
import { bendSections, belostenca, terrainBounds, pavementEdge, centreAt, gradeAt, roadHalfWidth, roadStation, roadStations } from './route-data.js';

export const corridorSeamZ = terrainBounds.seam;
export const streetSurface = { asphalt: .023, kerb: .133, paving: .117 };

const roadEdge = roadHalfWidth - .073;
const kerbEdge = roadEdge + .166;
const seamStation = roadStation(0, corridorSeamZ).station;

// DGU digital terrain model RH_ELEV_106, bilinear samples in local metres.
// This small grid stores height in decimetres relative to 240.256 m at Dom kulture.
const terrain = {
  west: -208, north: -336, step: 16, columns: 20, rows: 21,
  heights: [
  -147, -147, -146, -143, -140, -138, -136, -136, -131, -127, -123, -120, -118, -116, -115, -116, -114, -117, -122, -120,
  -138, -139, -137, -134, -131, -130, -129, -131, -131, -126, -124, -118, -114, -109, -107, -106, -108, -114, -116, -110,
  -131, -130, -125, -123, -121, -120, -119, -121, -123, -124, -122, -118, -108, -100, -98, -101, -108, -113, -114, -89,
  -112, -106, -103, -104, -107, -107, -107, -109, -109, -112, -115, -113, -107, -95, -93, -99, -106, -112, -105, -86,
  -71, -68, -67, -78, -92, -95, -96, -95, -96, -97, -102, -105, -101, -94, -92, -98, -105, -105, -102, -85,
  -32, -30, -34, -39, -67, -80, -82, -84, -84, -86, -89, -91, -92, -88, -88, -95, -98, -97, -88, -84,
  4, 1, -10, -22, -45, -62, -61, -64, -72, -75, -80, -81, -83, -83, -86, -92, -93, -85, -78, -76,
  34, 28, 15, 0, -37, -47, -31, -24, -42, -62, -71, -75, -77, -79, -83, -88, -91, -82, -73, -71,
  62, 51, 37, -7, -39, -33, -4, 9, -15, -45, -62, -69, -72, -74, -78, -81, -84, -84, -73, -67,
  87, 74, 30, -14, -34, -27, 5, 32, 8, -38, -56, -62, -66, -69, -71, -73, -76, -76, -73, -66,
  111, 78, 31, -4, -28, -22, -5, 12, 14, -26, -49, -56, -62, -64, -65, -66, -67, -69, -67, -64,
  121, 85, 31, -2, -21, -19, -11, 1, -2, -22, -41, -52, -57, -59, -60, -59, -59, -59, -59, -58,
  133, 77, 26, -3, -11, -6, 8, 14, -6, -24, -38, -47, -54, -56, -55, -53, -51, -51, -51, -51,
  125, 71, 22, 0, 1, 17, 35, 16, -6, -24, -36, -43, -48, -52, -51, -47, -44, -43, -43, -42,
  115, 59, 18, -1, 11, 39, 42, 23, -3, -22, -33, -39, -43, -47, -46, -41, -37, -36, -35, -35,
  96, 49, 14, 7, 18, 55, 57, 26, -2, -21, -27, -32, -35, -41, -40, -35, -31, -28, -27, -27,
  77, 40, 21, 18, 53, 83, 55, 26, -3, -16, -20, -20, -25, -33, -34, -30, -23, -20, -18, -18,
  61, 36, 26, 50, 85, 96, 59, 20, -1, -13, -12, -14, -22, -28, -30, -23, -16, -12, -11, -11,
  51, 37, 46, 74, 100, 103, 59, 23, 1, -8, -10, -12, -18, -22, -21, -14, -7, -3, -6, -5,
  47, 51, 63, 96, 112, 89, 57, 27, 11, 0, -4, -8, -12, -15, -17, -8, -1, 1, 2, 1,
  60, 69, 92, 116, 111, 88, 57, 38, 24, 14, 8, 1, -4, -8, -8, -2, 2, 5, 6, 6,
  ],
};

const clamp = (x, low, high) => Math.min(high, Math.max(low, x));
const mix = (a, b, t) => a + (b - a) * t;

function naturalGround(x, z) {
  const { west, north, step, columns, rows, heights } = terrain;
  const u = clamp((x - west) / step, 0, columns - 1.001);
  const v = clamp((z - north) / step, 0, rows - 1.001);
  const column = Math.floor(u), row = Math.floor(v);
  const i = row * columns + column;
  const across = u - column, down = v - row;
  return .1 * mix(mix(heights[i], heights[i + 1], across),
    mix(heights[i + columns], heights[i + columns + 1], across), down);
}

// October 2025 panorama iQBVv1H-nIhOOJIJIuPJUA. The road-side walk
// continues along the parking row. The back wall ends before the inn.
export const churchParking={start:-285.5,end:-244,depth:10.85};
function vergeHeight(x, z, roadHeight, lateral) {
  const verge = clamp((Math.abs(lateral) - 6.2) / 13.8, 0, 1);
  const seam = clamp((corridorSeamZ - z) / 16, 0, 1);
  const level=mix(roadHeight, naturalGround(x, z), verge * verge * (3 - 2 * verge) * seam);
  // Ease the surveyed slope down behind the retaining wall. The grass
  // grid has a vertex at 12 m and otherwise cuts through the rear tyres.
  if(lateral<0 && x<-56 && z<-211) {
    const {station}=roadStation(x,z);
    const {start,end}=churchParking;
    const t=clamp(Math.max(start-station,station-end,-lateral-12)/4,0,1);
    if(t<1)return mix(roadHeight,Math.min(level,-6.43),t*t*(3-2*t));
  }
  // Grade the garden behind the retaining wall as one terrace. Its
  // grass ribbons and the foundations use these same support heights.
  if(lateral<0&&x>-32&&z>-172&&z<-105){
    const t=clamp(Math.max(-24-x,-164-z,z+113)/8,0,1);
    return mix(roadHeight,level,t*t*(3-2*t));
  }
  // The service doors share a graded yard. Keep the coarse hillside
  // grid below both concrete ramps, especially at the eastern threshold.
  if(x>6&&x<61&&z>-166&&z<-94) {
    const t=clamp(Math.max(16-x,x-51,-156-z,z+104)/10,0,1);
    return mix(roadHeight-.09,level,t*t*(3-2*t));
  }
  // The school entrances and both parking aisles share a graded terrace.
  // The coarse hillside sample otherwise leaves the car park suspended.
  if(lateral>0 && z<-142 && z>-250 && x>-41 && x<62) {
    const t=clamp(Math.max(-26-x,x-47,-235-z,z+157)/15,0,1);
    return mix(roadHeight-.026,level,t*t*(3-2*t));
  }
  // A 16 m terrain cell spans both the uphill garden and the house at
  // the bend (1259791698). Keep its terrace below the windows, easing
  // back to the surveyed hill beyond the rear wings.
  if (x < -29 && x > -92 && z < -181 && z > -237) {
    const dx=x+53.126,dz=z+210.453;
    const u=-.7958*dx-.6057*dz, depth=-.6057*dx+.7958*dz;
    const f=clamp(Math.max(Math.abs(u)-16,depth-21,-depth-1)/8,0,1);
    return mix(Math.min(level,-6.43),level,f*f*(3-2*f));
  }
  return level;
}

// Dom driveways, the crossing beside the shops and the two entrances to
// the paved forecourt. The measured crossings also cut the raised kerb.
export const crossings = [[-4.74,-130.37],[-20.29,-188.65],[-91.96,-252.94]]
  .map(([x,z]) => roadStation(x,z).station);
const drops = crossings.map(s=>[s-1.6,s+1.6,0]);
drops.push([-45,-25.5,1],[-30.1,-26.4,-1],[-124.5,-117,1],[-171,-157,1],
  [-195,-189,1],[-222,-214,-1],[-248,-243,1],[churchParking.start,churchParking.end,-1]);
// Include the round returns, the tapered ends of the planted islands
// and each break in the ramp, so paint and paving share each cross-section.
const changes = drops.flatMap(([a,b])=>[a-.85,a-.39,a-.14,a,b,b+.14,b+.39,b+.85])
  .concat([-64,-89,-93,-98,-108,-115,-125,-156,-178,-187,-195,-203,-210,-214,-211,-210.7,-209.6,-210.92,-117.08,-117,-117.3,-118.4,-165,-177])
  .filter(s=>s<seamStation);
function kerbDrop(station,side) {
  let t=0;
  for(const [a,b,d] of drops) if(!d||d===side) t=Math.max(t,1-Math.max(a-station,0,station-b)/.85);
  return t;
}
function vergeWidth(s) {
  const approach = clamp(Math.min((-s-89)/16,(s+195)/8),0,1);
  let width = 1.52*approach*approach*(3-2*approach);
  for (const [a,b,d] of drops) if(d>=0) {
    const t=clamp(Math.max(a-s,s-b)/.85,0,1);
    width*=Math.sqrt(1-(1-t)**2);
  }
  return width;
}
export { pavementEdge };
const kerbLevel=t=>streetSurface.kerb-.102*t;
const walkLevel=t=>streetSurface.paving-.083*t;

export function corridorGround(x, z) {
  const { station, lateral } = roadStation(x, z);
  const distance = Math.abs(lateral);
  const side = Math.sign(lateral);
  const height = gradeAt(station);
  if (distance < roadEdge) return { height: height + streetSurface.asphalt, soft: false };
  const drop=kerbDrop(station,side);
  if (distance < kerbEdge) return { height: height + kerbLevel(drop), soft: false };
  const strip=side>0?vergeWidth(station):0;
  if (distance < kerbEdge+strip) return { height: height+.077, soft:true };
  if (distance < pavementEdge(station, side)) return { height: height + walkLevel(drop), soft: false };
  if(side<0 && station>=churchParking.start && station<=churchParking.end &&
      distance<=churchParking.depth)return {height:height+.042,soft:false};
  const beyond=distance-pavementEdge(station,side);
  const lip=walkLevel(drop)*.65*Math.max(0,1-beyond/.32);
  return { height: mix(height,vergeHeight(x,z,height,lateral),clamp(beyond/3,0,1))+lip, soft:true };
}

function batch(scene, template, light) {
  const material = template.material;
  const colorAttribute = template.geometry.getAttribute('color');
  const color = colorAttribute ? new T.Color().fromBufferAttribute(colorAttribute, 0) : new T.Color(0xffffff);
  // Retain row generators, not the full cross-section point clouds.
  // Count first and write directly into the final upload arrays.
  const sections=[];
  let vertices=0, elements=0;
  function rows(frames, makeRow, shade) {
    const width=makeRow(frames[0]).length;
    sections.push({frames,makeRow,shade,width});
    vertices+=frames.length*width;
    elements+=6*(frames.length-1)*(width-1);
  }

  function finish() {
    const positions=new Float32Array(vertices*3);
    // On saving profiles the source is already byte-coloured. Write the
    // shaded values directly in that format instead of repacking on upload.
    const bytes=light && colorAttribute?.normalized && colorAttribute.array instanceof Uint8Array &&
      Math.max(color.r,color.g,color.b)*1.026<=1;
    const colors=material.vertexColors?new (bytes?Uint8Array:Float32Array)(vertices*3):null;
    const uvs=material.map||material.userData.layer==='carriageway'?new Float32Array(vertices*2):null;
    const indices=vertices>65535?new Uint32Array(elements):new Uint16Array(elements);
    let at=0,k=0;
    for(const {frames,makeRow,shade,width} of sections){
      for(let row=0;row<frames.length;row++){
        const points=makeRow(frames[row]);
        for(let column=0;column<width;column++,at++){
          const [x,y,z,across=x,along=-z]=points[column];
          positions[at*3]=x;
          positions[at*3+1]=y;
          positions[at*3+2]=z;
          if(uvs){uvs[2*at]=across;uvs[2*at+1]=along;}
          if(colors){
            const tint=shade(column,row,width);
            colors[3*at]=bytes?Math.round(color.r*tint*255):color.r*tint;
            colors[3*at+1]=bytes?Math.round(color.g*tint*255):color.g*tint;
            colors[3*at+2]=bytes?Math.round(color.b*tint*255):color.b*tint;
          }
          if(!row||!column)continue;
          indices[k++]=at-width-1;
          indices[k++]=at-1;
          indices[k++]=at-width;
          indices[k++]=at-width;
          indices[k++]=at-1;
          indices[k++]=at;
        }
      }
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position',new T.BufferAttribute(positions,3));
    if(uvs)geometry.setAttribute('uv',new T.BufferAttribute(uvs,2));
    if(colors)geometry.setAttribute('color',new T.BufferAttribute(colors,3,!!bytes));
    geometry.setIndex(new T.BufferAttribute(indices,1));
    geometry.computeVertexNormals();
    geometry.userData.batch = true;
    const mesh = new T.Mesh(geometry, material);
    mesh.name = `${material.userData.layer} · prema crkvi`;
    mesh.receiveShadow = !light;
    scene.add(mesh);
  }

  return { rows, finish };
}

function framesToSeam(seam) {
  const stations = roadStations.filter((station) => station < seam);
  stations.push(...changes,seam);
  stations.sort((a,b)=>a-b);
  const result = [];
  for (let i = 1; i < stations.length; i++) {
    const from = stations[i - 1], to = stations[i];
    const steps = Math.ceil((to - from) / (from < -350 ? 5 : 1.4));
    for (let step = 0; step < steps; step++) {
      result.push(centreAt(from + (to - from) * step / steps));
    }
  }
  // The straight footprint at Dom kulture ends on this transverse line.
  // Sharing the endpoint avoids cracks between the detailed and surveyed meshes.
  result.push({ x: 0, z: corridorSeamZ, dx: 0, dz: 1, station: seam });
  return result;
}

// Use the very same triangle diagonal for driveway clearance and rendering.
const gridWidth=Math.ceil((terrainBounds.east-terrainBounds.west)/9);
const gridDepth=Math.ceil((corridorSeamZ-terrainBounds.north)/8);
const cellX=(terrainBounds.east-terrainBounds.west)/gridWidth;
const cellZ=(corridorSeamZ-terrainBounds.north)/gridDepth;
function groundVertex(column,row){
  const x=terrainBounds.west+cellX*column,z=terrainBounds.north+cellZ*row;
  const approach=Math.min(1,(corridorSeamZ-z)/8);
  const { station, lateral } = roadStation(x, z);
  // End the underlying depression well inside the ribbon. A coarse
  // corner still depressed at its outer edge leaves a visible cut
  // through an otherwise level lawn between the parking aisles.
  // A grid diagonal is up to 12 m long. Recess every corner that
  // can reach the bays, then let the 22 m verge meet the parent grid.
  const nearBays=lateral<0 && station>churchParking.start-12 && station<churchParking.end+12;
  const below=nearBays?2.45*clamp((22+lateral)/6,0,1):
    .62*clamp((14-Math.abs(lateral))/6,0,1)*approach;
  const y = vergeHeight(x, z, gradeAt(station), lateral) - below;
  return [x,y,z];
}
function groundRow(row) {
  return Array.from({length:gridWidth+1},(_,column)=>groundVertex(column,row));
}

export function hillsideHeight(x,z) {
  const u=(x-terrainBounds.west)/cellX,v=(z-terrainBounds.north)/cellZ;
  const i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j;
  const left=groundVertex(i,j+1)[1],right=groundVertex(i+1,j)[1];
  return a+b<=1 ? left*b+right*a+groundVertex(i,j)[1]*(1-a-b)
    : left*(1-a)+right*(1-b)+groundVertex(i+1,j+1)[1]*(a+b-1);
}

// Only the near carriageway vertices use this mapping. Its two arms
// extend beyond the main survey, where roadStation would clamp every
// vertex to the same texture row and smear the asphalt up to the barrier.
export function pavingCoordinates(x,z) {
  if (x < -5.6) {
    const u=x-belostenca.x, v=z-belostenca.z;
    return { lateral:u*belostenca.dz-v*belostenca.dx, station:u*belostenca.dx+v*belostenca.dz };
  }
  if (z < 19) return roadStation(x,z);
  let nearest, best=Infinity;
  for (const section of bendSections) {
    const dist=(x-section.x)**2+(z-section.z)**2;
    if (dist<best) { best=dist; nearest=section; }
  }
  return {lateral:(x-nearest.x)*nearest.dz-(z-nearest.z)*nearest.dx,station:nearest.station};
}

export function buildCorridor(scene, surfaces, light) {
  // Supply road-relative UVs on both sides of the splice even in saving
  // mode. The same coordinates drive the texture and the winter ruts.
  const near=surfaces.carriageway.geometry;
  const pos=near.getAttribute('position'), uv=new Float32Array(pos.count*2);
  for(let i=0;i<pos.count;i++){
    const {lateral,station}=pavingCoordinates(pos.getX(i),pos.getZ(i));
    uv[2*i]=lateral;
    uv[2*i+1]=-station;
  }
  near.setAttribute('uv',new T.BufferAttribute(uv,2));
  const road = batch(scene, surfaces.carriageway, light);
  const paving = batch(scene, surfaces.pavers, light);
  const grass = batch(scene, surfaces.grass, light);
  const frames = framesToSeam(seamStation);
  const point = (frame, offset, rise, verge = false) => {
    const x = frame.x + frame.dz * offset;
    const z = frame.z - frame.dx * offset;
    const roadHeight = gradeAt(frame.station);
    const base = verge ? vergeHeight(x, z, roadHeight, offset) : roadHeight;
    return [x, base + rise, z];
  };

  // Vertex tint models the worn wheel paths and the dark drainage channel.
  // Keep the four contact paths at the Fićo/Ferguson wheel stations.
  const half=[[0,.94],[.17,1],[.89,1],[1.14,.91],[1.38,1],[2.05,1],[2.30,.9],[2.56,1],[2.93,1],[3.07,.86],[roadEdge,.55]];
  const lanes=[...half.slice(1).reverse().map(([d,c])=>[-d,c]),...half];
  road.rows(frames,f=>lanes.map(([d])=>{
    const pt=point(f,d,streetSurface.asphalt);
    pt.push(d,-f.station);
    return pt;
  }),
    (column,row)=>lanes[column][1]*(1+.026*Math.sin(frames[row].station*.74)));
  for (const side of [-1, 1]) {
    function ribbon(layer, widths, shade, verge = false) {
      layer.rows(frames,(frame) => {
        const s=frame.station, t=kerbDrop(s,side);
        const edge=pavementEdge(s,side), strip=side>0?vergeWidth(s):0;
        const section=widths(kerbLevel(t),walkLevel(t),edge,strip,s);
        if(side<0)section.reverse();
        return section.map(([width,rise])=>{
          const pt=point(frame,side*width,rise,verge && width>=12);
          // Keep the slab joints perpendicular to the kerb on bends.
          if(layer===paving)pt.push(width+rise,-s);
          return pt;
        });
      },(column,row,width)=>shade(side<0?width-1-column:column,row));
    }
    // Cast concrete kerb with a small battered face, chamfer, and rear lip.
    ribbon(paving,(k,w)=>[[roadEdge,streetSurface.asphalt],[roadEdge+.012,k-.008],
      [roadEdge+.027,k],[kerbEdge-.009,k],[kerbEdge,w]],c=>[.46,.65,.95,.93,.70][c]);
    if(side>0)ribbon(grass,(k,w,e,g)=>[[kerbEdge,w],[kerbEdge+g,w-.032*Math.min(1,g)]],()=>.81);
    // Bed the slabs against a narrow concrete edging. Separate the vertical
    // faces from the walk so smoothing never tips the last row of paving.
    ribbon(paving,(k,w,e,g)=>[[kerbEdge+g,w-.032*Math.min(1,g)],[kerbEdge+g+.008,w],
      [kerbEdge+g+.083,w],[e-.124,w],[e-.105,w-.005]],
      c=>[.59,.78,.85,.82,.51][c]);
    ribbon(paving,(_,w,e)=>[[e-.105,w-.005],[e-.096,w+.004],[e-.012,w+.004],[e,w-.007]],
      c=>[.49,.72,.72,.56][c]);
    ribbon(paving,(_,w,e)=>[[e,w-.007],[e,-.012]],c=>c?.33:.56);
    // Take the soil up to the edging, then blend its contact shade into
    // the lawn. Two close samples avoid the old long diagonal over the hill.
    ribbon(grass,(_,w,e,g,s)=>{
      const row=[[e,w*.65],[e+.075,w*.49],[e+.27,.018],[e+.63,0]];
      if(side<0){
        // The bank is part of the continuous lawn. Its tips taper back
        // inside the masonry returns, so there is no exposed turf triangle.
        const end=clamp(Math.min(s+211,-117-s)/1.4,0,1);
        const raised=s>=-210.921&&s<=-117.079;
        if(raised){
          row[2][1]=.535;
          row[3][1]=.535;
        }
        // Ease the shoulder down under the hedge before the masonry
        // ends. The rear face must never form a vertical grass triangle.
        row.push([e+1.26,.535*end],[e+1.45,.49*end],[e+2.42,.19*end],[e+3.55,0]);
      }
      return [...row,[12,0],[22,-.05]];
    },(c,i)=>[.36,.63,.89+.055*Math.sin(frames[i].station*3.1)][c]??1,true);
  }
  // Share the exact outer lip of the walk, including its grade breaks.
  const bay=frames.filter(f=>f.station>=churchParking.start&&f.station<=churchParking.end);
  paving.rows(bay,f=>{
    const d=pavementEdge(f.station,-1),back=churchParking.depth;
    return [[back,.042],[back-.55,.042],[d+.12,.042],[d,walkLevel(1)-.007]]
      .map(([w,h])=>[...point(f,-w,h),w,-f.station]);
  },c=>[.24,.53,.62,.48][c]);
  for(const [f,sign] of [[bay[0],1],[bay.at(-1),-1]]){
    const edge=-pavementEdge(f.station,-1);
    const ends=[-churchParking.depth,edge];
    if(sign<0)ends.reverse();
    paving.rows([-.28,.042],h=>ends.map(w=>point(f,w,h)),()=>.42);
  }
  grass.rows(Array.from({length:gridDepth+1},(_,row)=>row),groundRow,()=>1);

  road.finish();
  paving.finish();
  grass.finish();
}
