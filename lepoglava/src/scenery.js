import { hallPlan } from './hall-plan.js';
import { hallStairs } from './hall-stairs.js';
import {
  BufferAttribute, BufferGeometry, CylinderGeometry, DoubleSide, Float32BufferAttribute, Group,
  Mesh, MeshBasicMaterial, PlaneGeometry, Shape, ShapeGeometry, Vector3,
} from 'three';
import { clipped, shrub } from '../../tour/tools/voznja/garden-hedge.js';
import { belostenca, bannerLamps, elevation, offsetAt, bendSections } from './route-data.js';
import { plantBatch, placeTree } from './vegetation.js';
import { batch, matte, paint, staticPart } from './visual-materials.js';

function hipRoof(parent, material, width, length, eave, rise) {
  const w = width / 2 + 0.35;
  const far = length + 0.35;
  const inset = Math.min(width * 0.34, length / 3);
  const corners = [[-w, eave, -0.35], [w, eave, -0.35], [w, eave, far], [-w, eave, far]];
  const frontRidge = [0, eave + rise, inset];
  const rearRidge = [0, eave + rise, length - inset];
  const faces = [
    [corners[1], corners[0], frontRidge],
    [corners[2], corners[1], frontRidge], [corners[2], frontRidge, rearRidge],
    [corners[3], corners[2], rearRidge],
    [corners[0], corners[3], rearRidge], [corners[0], rearRidge, frontRidge],
  ];
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(faces.flat(2), 3));
  geometry.computeVertexNormals();
  // Run each tile course parallel to its own eave.
  const uv = [];
  for (const [i, face] of faces.entries()) {
    for (const [x, y, z] of face) {
      const endFace = i === 0 || i === 3;
      const run = endFace ? inset + 0.35 : w;
      uv.push(endFace ? x : z, (y - eave) * Math.hypot(run, rise) / rise);
    }
  }
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  const mesh = new Mesh(geometry, material);
  mesh.userData.unwrapped = true;
  parent.add(mesh);
}

// A narrow falloff at ground and soffit joints adds the indirect shade
// a sun map cannot capture. All gradients share one transparent batch.
function fade(parent, material, width, height, from, to, across = false) {
  const mesh = new Mesh(new PlaneGeometry(width, height), material);
  mesh.geometry.setAttribute('color', new Float32BufferAttribute([
    1, 1, 1, from, 1, 1, 1, across ? to : from,
    1, 1, 1, across ? from : to, 1, 1, 1, to,
  ], 4));
  parent.add(mesh);
  return mesh;
}

// Adjacent cross sections share their vertices, including around the bend.
// The common material batch supplies metric UVs after placement.
function ribbon(parent, material, rows) {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(rows.flat(2), 3));
  const indices = [];
  for (let i = 0; i < 2 * (rows.length - 1); i += 2) {
    indices.push(i, i + 2, i + 1, i + 1, i + 2, i + 3);
  }
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  parent.add(new Mesh(geometry, material));
}

// Pavement and asphalt use the same height field as the wheel contacts.
// The gutter and its narrow band of shade run beside each raised kerb.
function street(still, box, strip, grade, maps, light, shade) {
  function surface(color, map, tint) {
    const m = matte(color, map, tint);
    m.userData.ground = true;
    return m;
  }
  const green = surface(0x728a47, maps.grass_ground, [0.83, 1.75, 0.85]);
  const road = surface(0x8e8980, maps.asphalt_02, [1.32, 1.31, 1.28]);
  const worn = surface(0x515254, maps.asphalt_02, [0.94, 1.02, 1.17]);
  const shoulders = surface(0xbdb6a8, maps.concrete_pavement, [1.73, 1.91, 2.14]);
  const kerb = surface(0xb4b0a7, maps.asphalt_04, [1.48, 1.53, 1.6]);
  kerb.side = DoubleSide;
  const seam = surface(0x393735);
  const paintLine = surface(0xe3e1d6, maps.asphalt_04, [2.78, 2.91, 3.13]);
  const centrePaint = surface(0x858078);
  const slope = -Math.atan(grade(1));
  // The church corridor meets the front of the gallery at z = -24.
  // Split the grass at grade breaks so it never covers the asphalt.
  for (const [a, b] of [[-24, 0], [0, 15.65], [15.65, 47.49], [47.49, 61.06], [61.06, 70], [70, 110]]) {
    strip(still, green, 0, 170, a, b);
  }
  strip(still, road, 0, 6.56, -24, 0, 0.023);
  strip(still, road, 0, 6.56, 0, 19, 0.023);
  // The worn longitudinal joint in the October 2025 views is continuous.
  for (const side of [-1, 1]) strip(still, paintLine, side * 3, 0.078, -24, 9.5, 0.032);
  strip(still, centrePaint, 0, .026, -24, 9.5, .029);
  // Look Around shows worn white paint just beside the sealed joint.
  for(let z=-20;z<9;z+=8)strip(still,paintLine,-.047,.063,z,z+2.94,.033);
  for (const side of [-1, 1]) {
    const from = -24, to = side > 0 ? 19 : 12.75;
    strip(still, worn, side * 3.116, 0.204, from, to, 0.025);
    strip(still, seam, side * 3.19, 0.044, from, to, 0.027);
    if (!light) {
      const joint = fade(still, shade, 0.21, to - from, side > 0 ? 0 : 0.42, side > 0 ? 0.42 : 0, true);
      joint.rotation.x = -Math.PI / 2 + slope;
      joint.position.set(side * 3.1, grade((from + to) / 2) + 0.036, (from + to) / 2);
    }
    const width = side > 0 ? 1.64 : 2.75;
    strip(still, shoulders, side * (3.36 + width / 2), width, from, to, 0.117);
    box(still, seam, side * 3.287, grade((from + to) / 2) + 0.049, (from + to) / 2,
      0.15, 0.14, (to - from) * Math.hypot(1, grade(1))).rotation.x = slope;
    for (let z = from; z < to; z += 1.25) {
      const length = Math.min(1.25, to - z);
      box(still, kerb, side * 3.285, grade(z + length / 2) + 0.077, z + length / 2,
        0.166, 0.112, length - 0.009).rotation.x = slope;
    }
    if (!light) {
      for (const z of [-17, -3.4, 10.1]) {
        const x = side * 3.042;
        box(still, seam, x, grade(z) + 0.028, z, 0.285, 0.01, 0.49).rotation.x = slope;
        for (let i = -4; i <= 4; i++) {
          const axis = z + 0.05 * i;
          box(still, worn, x, grade(axis) + 0.036, axis, 0.277, 0.01, 0.021).rotation.x = slope;
        }
      }
    }
  }
  // Close the vertical sides of the raised walks, including the two
  // exposed returns at Belostenca. The same section continues round the bend.
  function returnFace(a,c) {
    ribbon(still,kerb,[a,c].map(([x,z])=>[[x,grade(z)-.025,z],[x,grade(z)+.117,z]]));
  }
  returnFace([-6.11,12.75],[-3.202,12.75]);
  returnFace([-3.202,19],[-6.11,19]);
  returnFace([-6.11,-24],[-6.11,12.75]);
  returnFace([6.58,-19],[6.58,.08]);
  returnFace([6.58,.08],[5.36,.08]);
  returnFace([5.36,.08],[5.36,.88]);
  returnFace([5.36,.88],[5,.88]);
  returnFace([5,.88],[5,19]);
  // The southeast continuation follows OSM 1456267696.
  // A single kerb profile beyond the junction replaces the individual blocks.
  const stations = bendSections.map(({x,z,dx,dz}) => (offset,h) => {
    const axis = z - dx * offset;
    return [x + dz * offset, grade(axis) + h, axis];
  });
  function band(material, a, b, low, high = low) {
    ribbon(still, material, stations.map(at => [at(a, low), at(b, high)]));
  }
  band(road, -3.28, 3.28, 0.023);
  band(shoulders, -6.11, -3.36, 0.117);
  band(shoulders, 3.36, 5, 0.117);
  band(kerb,-6.11,-6.11,-.025,.117);
  band(kerb,5,5,.117,-.025);
  for(const [a,c] of [[-6.11,-3.36],[3.36,5]]) {
    ribbon(still,kerb,[a,c].map(d=>[stations.at(-1)(d,-.025),stations.at(-1)(d,.117)]));
  }
  for (const side of [-1, 1]) {
    band(worn, 3.116 * side - 0.102, 3.116 * side + 0.102, 0.029);
    band(kerb, 3.285 * side - 0.083, 3.285 * side + 0.083, 0.133);
    band(kerb, 3.202 * side, 3.202 * side, side > 0 ? 0.018 : 0.133, side > 0 ? 0.133 : 0.018);
  }
  // Granite walk reaches the gallery wall, including the broad stair approach.
  strip(still, shoulders, 5.79, 1.58, -19, 0.08, 0.117);
  strip(still, shoulders, 5.18, .36, .08, .88, .117);
  function gradedPath(material, x, z, dx, dz, width, length, lift) {
    const path = new PlaneGeometry(width, length);
    const coords = path.getAttribute('position');
    for (let i = 0; i < coords.count; i++) {
      const across = coords.getX(i);
      const along = coords.getY(i) + length / 2;
      const worldZ = z + dz * along - dx * across;
      coords.setXYZ(i, x + dx * along + dz * across, grade(worldZ) + lift, worldZ);
    }
    path.computeVertexNormals();
    material.side = DoubleSide;
    still.add(new Mesh(path, material));
  }
  // Belostenca runs nearly perpendicular to Pavlina (OSM 318440998).
  const {x, z, dx, dz, width, length} = belostenca;
  gradedPath(road, x, z, dx, dz, width, length, .022);
  // Meet the main carriageway flush. The branch remains below the raised walk.
  strip(still, road, -4.59, 2.68, 12.75, 19, 0.022);
  // The sloped parking at the seam is surfaced with the rest of the
  // corridor so the bays, parked wheels and marking paint share one datum.
  return { kerb, green, shoulders };
}

import { stone as fieldstone } from '../../tour/tools/voznja/facade-maps.js';
import { firstBlock } from './first-block.js';

export function addScenery(scene, box, strip, grade, light, maps, compact) {
  const still = new Group();
  const shade = new MeshBasicMaterial({
    color: 0x14182b, vertexColors: true, transparent: true, depthWrite: false,
  });
  const { kerb, green: turf, shoulders } = street(still, box, strip, grade, maps, light, shade);
  const green = matte(0x28714b);
  const white = matte(0xf1eee4);
  const plaster = matte(0xf4ebda, maps.white_plaster_02, [3.94, 3.78, 3.57]);
  const base = matte(0xe5b9b2, maps.white_plaster_02, [2.56, 1.79, 1.86]);
  const porch = matte(0xe0bdb9, maps.white_plaster_02, [2.59, 2.01, 2.11]);
  const roof = matte(0xaf5031, maps.clay_roof_tiles_02, [1.22, 1.09, 1.05]);
  const tileRed = matte(0x873423);
  const sill = matte(0x918d84);
  const frame = matte(0x633f2c);
  const timber = matte(0x94613c);
  const dark = matte(0x171e23);
  const glass = matte(0x2c414a);
  const reflection = light ? null : paint(128, 128, (ctx) => {
    const sky = ctx.createLinearGradient(0, 0, 0, 128);
    sky.addColorStop(0, '#9bb8c9');
    sky.addColorStop(0.48, '#576d78');
    sky.addColorStop(0.64, '#4d5b5e');
    sky.addColorStop(1, '#1a2429');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = 'rgba(24,36,43,.39)';
    ctx.beginPath();
    ctx.moveTo(0, 55);
    for (let x = 0; x <= 128; x += 2) {
      ctx.lineTo(x, 58 + Math.sin(x / 14) * 8 + Math.cos(x * 0.73) * 3);
    }
    ctx.lineTo(128, 128);
    ctx.lineTo(0, 128);
    ctx.fill();
    ctx.fillStyle = 'rgba(207,227,233,.1)';
    for (let y = 35; y < 128; y += 6) ctx.fillRect(0, y, 128, 2);
    ctx.fillStyle = 'rgba(16,18,23,.44)';
    ctx.fillRect(0, 0, 128, 9);
    ctx.fillRect(0, 0, 7, 128);
  });
  if (reflection) {
    glass.map = reflection;
    glass.color.set(0xedf2ff);
    glass.roughness = 0.28;
  }
  const hint = matte(0x74909b);
  const rail = matte(0xb1b1aa);
  rail.side = DoubleSide;
  rail.metalness = .28;
  rail.roughness = .42;
  const hall = new Group();
  hall.position.set(hallPlan.x, grade(hallPlan.z), hallPlan.z);
  hall.rotation.y = hallPlan.rotation;
  still.add(hall);

  // Local +x points left in the TKIC photo. The cream frontage measures about
  // 646 px across, 360 px from terrace to gutter. Preserve that ratio here.
  const {deck, riser, landing, bottom, postRadius, lockerWidth, lockerDepth} = hallStairs;
  const eave = 11.8;
  const rise = 1.65;
  const width = 2*hallPlan.half;
  const length = hallPlan.turn[1];
  const {front,depth,tread,landingWidth,start,upper:upperRises,lower:lowerRises,second,foot,inner,lockerX,lockerZ,postX,postZ}=hallStairs;
  const ground = (x, z) => grade(hall.position.z + z * Math.cos(hall.rotation.y)
    - x * Math.sin(hall.rotation.y)) - hall.position.y;
  const unitPanel = new PlaneGeometry();
  function panel(material, x, y, z, w, h, parent = upper) {
    staticPart(parent,unitPanel,material,x,y,z,w,h,1).rotation.y = Math.PI;
  }

  // Base and upper walls meet at the edge of the projecting terrace.
  // Continue the plinth right to the upper wall. The cantilever only covers
  // the terrace, leaving a daylight slit under the side walls otherwise.
  box(hall, base, 0, (deck - 1.2) / 2, front / 2, 15, deck + 1.2, -front);
  box(hall, base, 0, (deck - 1.2) / 2, length / 2, width, deck + 1.2, length);
  box(hall, sill, 0, deck - 0.08, length / 2, width + 0.12, 0.16, length + 0.04);
  // The charcoal skirt runs with the walk and stops at the gallery door.
  // Use the same slope for the granite joint and dark contact at the wall.
  const skirt = matte(0x726f6d, maps.asphalt_04, [.63,.65,.69]);
  for (const [a, b] of [[-7.5, 3.48], [4.76, foot-.49]]) {
    const x = (a + b) / 2;
    const y = ground(x, front) + 0.117;
    const angle = Math.atan2(ground(b, front) - ground(a, front), b - a);
    box(hall, skirt, x, y + 0.109, front - 0.012, b - a, 0.255, 0.05).rotation.z = angle;
    box(hall, dark, x, y - 0.018, front - 0.041, b - a, 0.055, 0.088).rotation.z = angle;
  }
  if (!light) {
    const paving = fade(hall, shade, 19.8, 0.48, 0, 0.5);
    paving.rotation.set(-Math.PI / 2 - 0.00235, 0, -Math.atan(0.045), 'ZXY');
    paving.position.set(2.4, ground(2.4, front) + 0.13, front - 0.24);
    for (const [x, width, y, h, opacity] of [
      [3.78, 5.94, 2.32, 0.86, 0.6], [0, 15, 2.5, 0.28, 0.3],
    ]) {
      const wall = fade(hall, shade, width, h, opacity, 0);
      wall.position.set(x, y - h / 2, front - 0.088);
      wall.rotation.y = Math.PI;
    }
  }
  const threshold = ground(4.12, front) + .117;
  box(hall, kerb, 4.12, threshold - .026, front - .149, 1.28, .122, .3);
  // Keep the doorway, lintel and window dimensions relative to the deck.
  const upper = new Group();
  upper.position.y = deck - 3.2;
  hall.add(upper);
  box(upper, plaster, 0, 7.1, (length + 0.48) / 2, width, 7.8, length - 0.48);
  box(hall, sill, 0, deck - 0.1, -2.05, 15.1, 0.2, 5.85);
  box(hall, kerb, 0, deck + 0.008, front / 2, 15.09, 0.024, -front + 0.16);
  box(hall, dark, 0, deck - .206, front - .025, 15.04, .025, .065);
  // Sawn caps and narrow exposed joints along the concrete fascia.
  for (let i = 0; i < 15; i++) {
    box(hall, kerb, i - 7, deck - .069, front - .071, .993, .166, .068);
  }
  box(upper, plaster, 0, 9.55, 0.24, width, 2.9, 0.48);
  for (const side of [-1, 1]) {
    const edge = -0.25 + side * 4.42;
    const corner = side * width / 2;
    box(upper, plaster, (edge + corner) / 2, 5.65, 0.24, Math.abs(edge - corner), 4.9, 0.48);
    box(upper, porch, -0.25 + side * 3.53, 4.79, 0.1, 1.78, 3.18, 0.76);
    box(upper, white, -0.25 + side * 3.58, 7.64, -0.42, 0.3, 0.14, 0.3);
    box(upper, sill, -0.25 + side * 3.58, 7.56, -0.42, 0.34, 0.07, 0.3);
  }
  box(upper, porch, -0.25, 7.24, 0.1, 8.84, 1.72, 0.76);
  box(upper, sill, -0.25, 8.12, -0.15, 8.94, 0.05, 0.36);
  panel(dark, -0.25, 4.79, 0.45, 5.28, 3.18);
  for (let i = 0; i < 6; i++) {
    const x = -0.25 + (i - 2.5) * 0.86;
    panel(i === 5 ? hint : glass, x, 5.83, 0.42, 0.8, 0.74);
    panel(glass, x, 4.31, 0.42, 0.8, 2.14);
    panel(i < 2 ? glass : hint, x, 5.24, 0.41, 0.8, 0.26);
    panel(frame, x, 3.31, 0.38, 0.81, 0.12);
    panel(sill, x - 0.43, 4.78, 0.39, 0.06, 3.13);
  }
  panel(sill, -0.25, 5.42, 0.38, 5.26, 0.095);
  for (const x of [-0.36, -0.14]) panel(white, x, 4.2, 0.37, 0.036, 0.63);

  // The left pier carries a red alarm sounder beside the door. The
  // notices, floodlights and little brass wall lamps are visible at grade.
  const alarm = matte(0xa32c25);
  box(upper, alarm, 2.98, 6.17, -0.37, 0.2, 0.28, 0.18);
  box(upper, dark, 2.98, 6.13, -0.47, 0.14, 0.035, 0.02);
  const brass = matte(0xae9164);
  const bezel = new CylinderGeometry(.145, .167, .105, 16);
  const diffuser = new CylinderGeometry(.105, .121, .058, 16);
  for (const x of [-6.91, 6.84]) {
    staticPart(upper,bezel,brass,x,5.62,-.056,1,1,1).rotation.x = -Math.PI / 2;
    staticPart(upper,diffuser,white,x,5.62,-.131,1,1,1).rotation.x = -Math.PI / 2;
  }
  if (!light) {
    // Small bracket above the right pier and the diagonal service line,
    // TKIC strategy, p. 8. In hall coordinates screen-right is negative x.
    box(upper, rail, -3.93, 8.21, -.18, .055, .23, .33);
    box(upper, sill, -4.04, 8.36, -.34, .18, .18, .31).rotation.x = -.35;
    box(upper, dark, -4.04, 8.31, -.49, .136, .108, .018).rotation.x = -.35;
    ribbon(upper, rail, [[-7.66,9.33],[-6.43,8.35],[-5.21,7.61],[-3.73,6.91],[-2.8,6.58]]
      .map(([x,y])=>[[x,y,-.39],[x,y-.018,-.39]]));
  }
  for (const [x, y] of [[1.87, 4.68], [1.87, 4.23], [-2.32, 4.91]]) {
    panel(white, x, y, 0.35, 0.29, 0.37);
    if (!light) for (let i = 0; i < 4; i++) panel(sill, x, y + 0.12 - 0.06*i, 0.34, 0.22, 0.017);
  }
  // Paired timber casements with a single transom, dark reveals and stone sills.
  function windowAt(x, bottom, z, w, h) {
    if(!compact) {
      // Narrow plaster returns and a pale reveal catch the light along
      // the edge of each timber sash in the diagonal street view.
      for(const sign of [-1,1])box(upper,plaster,x+sign*(w/2+.055),bottom+h/2,z-.066,.11,h+.14,.158);
      box(upper,sill,x,bottom+h+.045,z-.061,w+.21,.09,.16);
    }
    panel(dark, x, bottom + h / 2, z - 0.012, w, h);
    panel(timber, x + 0.045, bottom + h * 0.48, z - 0.024, w - 0.1, h * 0.96);
    for (const side of [-1, 1]) {
      panel(glass, x + side * w * 0.216, bottom + h * 0.305, z - 0.033, w * 0.38, h * 0.54);
      box(upper, timber, x + side * (w / 2 - 0.04), bottom + h / 2, z - 0.06, 0.08, h, 0.12);
    }
    panel(glass, x, bottom + h * 0.768, z - 0.035, w * 0.83, h * 0.235);
    if (!light) {
      // Narrow timber beads and the shadow under the reveal keep upper
      // and lower sashes distinct in the oblique driving views.
      for (const side of [-1, 1]) {
        panel(sill, x + side * w * 0.411, bottom + h * 0.31, z - 0.047, 0.024, h * 0.52);
      }
      if (bottom > 8 && x < -4) {
        for (let i = 0; i < 6; i++) panel(sill, x, bottom + 0.25 + 0.19 * i, z - 0.051, w * 0.81, 0.082);
      }
    }
    box(upper, timber, x, bottom + h - 0.07, z - 0.06, w, 0.14, 0.13);
    box(upper, timber, x, bottom + h * 0.612, z - 0.056, w, 0.064, 0.096);
    box(upper, sill, x, bottom - 0.028, z - 0.07, w + 0.13, 0.065, 0.19);
  }
  for (const x of [-5.47, -0.28, 5.09]) windowAt(x, 8.15, 0, 1.76, 2.29);
  for (const x of [-5.56, 5.06]) windowAt(x, 3.9, 0, 1.78, 2.24);
  // Narrow glazed case and address plaque at the top of the park steps.
  box(upper,timber,-7.07,4.99,-.057,.72,1.92,.136);
  box(upper,glass,-7.07,4.99,-.134,.61,1.78,.02);
  box(upper,sill,-7.1,5.25,-.149,.38,.54,.018);
  box(upper,hint,-7.43,6.21,-.055,.27,.15,.043);
  // Drape the three flags back from the inclined poles. Each narrow
  // strip is shared across the folds, including the tricolour bands.
  const blue = matte(0x233d7c);
  for (const i of [-1, 0, 1]) {
    const holder = new Group();
    holder.position.set(-0.25, 7.94, -0.33);
    holder.rotation.y = -0.48 * i;
    upper.add(holder);
    box(holder, rail, 0, 1.02, -0.78, 0.03, 2.56, 0.03).rotation.x = -0.65;
    const colors = i === 0 ? [alarm, white, blue] : [i > 0 ? blue : green];
    const fold = (u, t) => [
      0.065 * Math.sin(10*u + 2*t) + 0.13*t,
      1.93 - 0.74*u - 1.36*t - 0.08*Math.sin(3*u)*t,
      -1.47 + 0.57*u - 0.17*t + 0.045*Math.sin(7*t + i),
    ];
    colors.forEach((color, band) => {
      const cloth = color.clone();
      cloth.side = DoubleSide;
      const n = light ? 2 : 5;
      ribbon(holder, cloth, Array.from({length:n+1}, (_, j) => {
        const u = (band + j/n) / colors.length;
        return [fold(u, 0), fold(u, 1)];
      }));
    });
  }

  // The built gallery (December 2023) has a shorter canopy than the plan.
  // Three dark window bays, a door between two lace screens and one high pane.
  function galleryPanel(material, x, y, w, h, offset = 0.02) {
    panel(material, x, y, front - offset, w, h, hall);
  }
  for (const x of [-5.62, -2.39, 0.87]) {
    galleryPanel(dark, x, 1.43, 1.28, 1.51);
    galleryPanel(glass, x, 1.23, 1.12, .94, 0.035);
    galleryPanel(hint, x, 1.95, 1.12, .263, 0.035);
    galleryPanel(dark, x, 1.23, 0.058, .95, 0.045);
    box(hall, sill, x, 0.65, front - 0.055, 1.4, 0.065, 0.15);
  }
  galleryPanel(dark, 6.98, 1.54, .82, .81);
  galleryPanel(glass, 6.98, 1.54, .67, .65, .04);
  galleryPanel(dark, 4.12, 1.02, 1.28, 2.36);
  galleryPanel(glass, 4.12, 1.1, 1.09, 2.03, 0.035);
  box(hall, rail, 3.75, 1.02, front - 0.103, 0.043, 0.4, 0.064);
  box(hall, alarm, 3.16, 1.87, front - 0.07, 0.13, 0.16, 0.13);
  for (const x of [-5.62, -2.39, 0.87, 4.12, 6.98]) {
    const door = x === 4.12, high = x === 6.98;
    const span = door ? 1.28 : high ? .82 : 1.28;
    const y = door ? 1.02 : high ? 1.54 : 1.43;
    const h = door ? 2.36 : high ? .81 : 1.51;
    for (const side of [-1,1]) box(hall, dark, x + side*(span-.08)/2, y, front-.056, .085, h, .126);
    box(hall, dark, x, y+h/2-.053, front-.055, span, .106, .12);
    if (!light) {
      galleryPanel(sill, x, y+h/2-.117, span-.16, .022, .07);
      galleryPanel(sill, x, y-h/2+.102, span-.16, .023, .07);
    }
  }
  // Fine bobbin-lace motif on the two light diffusers, drawn once at 128².
  const lace = light ? base : new MeshBasicMaterial({ map: paint(128, 128, (ctx) => {
    ctx.fillStyle = '#bb9691';
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = '#d4aeaa';
    ctx.lineWidth = 2.8;
    for (const [x, y, radius] of [[64, 64, 61], [0, 0, 32], [128, 0, 32], [0, 128, 32], [128, 128, 32]]) {
      ctx.save();
      ctx.translate(x, y);
      for (let i = 0; i < 16; i++) {
        ctx.rotate(Math.PI / 8);
        ctx.beginPath();
        ctx.ellipse(radius * 0.59, 0, radius * 0.46, radius * 0.135, 0.28, 0, 2 * Math.PI);
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(radius * 0.42, 0, radius * 0.37, radius * 0.09, -0.33, 0, 2 * Math.PI);
        ctx.stroke();
      }
      ctx.restore();
    }
  }) });
  for (const x of [2.41, 5.74]) {
    galleryPanel(base, x, 1.02, 1.26, 2.29);
    for (const y of [0.49, 1.585]) galleryPanel(lace, x, y, 1.17, 1.095, 0.04);
  }
  galleryPanel(porch, 3.78, 2.32, 5.9, 0.35, 0.012);
  // Thin perforated triangular brackets visible in the opening photograph.
  const brace = new Shape();
  brace.moveTo(0, 0);
  brace.lineTo(1.33, -0.17);
  brace.lineTo(1.33, -0.23);
  brace.lineTo(0, -0.43);
  brace.closePath();
  for (const [x, r] of [[0.19, 0.135], [0.49, 0.1], [0.745, 0.071], [0.95, 0.047]]) {
    const hole = new Shape();
    hole.absarc(x, -0.21, r, 0, Math.PI * 2, false);
    brace.holes.push(hole);
  }
  const metal = matte(0x9b9e9e);
  metal.side = DoubleSide;
  for (const x of [0.91, 2.62, 4.59, 6.63]) {
    box(hall, metal, x, 2.235, front - 0.65, 0.056, 0.052, 1.31).rotation.x = 0.15;
    if (!light) {
      const bracket = new Mesh(new ShapeGeometry(brace, 6), metal);
      bracket.rotation.y = Math.PI / 2;
      bracket.position.set(x, 2.464, front - 0.026);
      hall.add(bracket);
      box(hall, metal, x, 2.251, front - 0.048, 0.108, 0.465, 0.065);
    }
  }
  box(hall, sill, 3.78, 2.42, front - 0.67, 5.9, 0.086, 1.36).rotation.x = -0.13;
  if (!light) {
    for (let i = 0; i <= 30; i++) {
      box(hall, sill, 0.9 + i * 0.192, 2.477, front - 0.67, 0.023, 0.037, 1.36).rotation.x = -0.13;
    }
    box(hall, rail, 3.78, 2.34, front - 1.35, 5.96, 0.095, 0.076);
  }
  for (const x of [-7, -4.06, -0.81, 2.41, 4.12, 5.74]) {
    box(hall, dark, x, 2.28, front - 0.08, 0.145, 0.095, 0.16);
  }
  // The banner wall turns toward the auditorium at the rain pipe.
  // Both returns meet its front wall, leaving the ramp clear of masonry.
  const {park:parkCorner,heel:parkJoin,turn,elbow,shoulder}=hallPlan;
  const distance=([x,z],[u,v])=>Math.hypot(u-x,v-z);
  const wing=new Group();
  wing.position.set((parkJoin[0]+shoulder[0])/2,0,(parkJoin[1]+shoulder[1])/2);
  wing.rotation.y=hallPlan.yaw;
  hall.add(wing);
  const wingWidth=distance(parkJoin,shoulder), wingDepth=hallPlan.length;
  box(wing,base,0,.73,wingDepth/2,wingWidth,3.98,wingDepth);
  box(wing,plaster,0,6.54,wingDepth/2,wingWidth,7.64,wingDepth);
  box(wing,porch,0,10.36,wingDepth/2,wingWidth+.22,.44,wingDepth+.24);
  hipRoof(wing,roof,wingWidth,wingDepth,10.58,4.04);
  // Keep the glass and outer edge in exactly the same plane on mobile.
  // A single quad replaces the six frame faces on each rear window.
  function rearWindow(parent, side, x, y, z, width, thickness, height, paneHeight) {
    const face = x + side * thickness / 2;
    const angle = side * Math.PI / 2;
    if (compact) {
      staticPart(parent, unitPanel, frame, face, y, z, width, height, 1).rotation.y = angle;
    } else {
      box(parent, frame, x, y, z, thickness, height, width);
    }
    staticPart(parent, unitPanel, glass, face + side * .008, y, z,
      width - .13, paneHeight, 1).rotation.y = angle;
  }
  for (const sign of [-1,1]) {
    const edge = sign * (wingWidth / 2 + .03);
    for (let z = 3; z < wingDepth - 1; z += 3.7) {
      for (const y of [4.5, 8.82]) {
        rearWindow(wing, sign, edge, y, z, 1.42, .075, 2.18, 2.05);
        if (!compact) box(wing, sill, edge + sign * .058, y - 1.11, z, .17, .082, 1.59);
      }
    }
  }
  // With local +z running along the wall, +x faces the car park.
  function returnWall(a,b,side) {
    const span=distance(a,b);
    const wall=new Group();
    wall.position.set(a[0],0,a[1]);
    wall.rotation.y=Math.atan2(b[0]-a[0],b[1]-a[1]);
    hall.add(wall);
    box(wall,base,-side*.09,.76,span/2,.18,3.92,span);
    box(wall,plaster,-side*.09,6.62,span/2,.18,7.8,span);
    box(wall,sill,0,deck-.08,span/2,.115,.16,span);
    box(wall,porch,0,10.87,span/2,.232,.75,span+.16);
    box(wall,frame,side*.125,11.16,span/2,.13,.115,span+.26);
    for(const z of side>0?[1.54]:[1.31,3.82]) {
      for(const y of side>0?[7.54]:[4.64,8.76]) {
        const w=side>0 ? .74 : 1.55;
        rearWindow(wall, side, side * .02, y, z, w, .096, 2.22, 2.07);
        box(wall,sill,side*.07,y-1.13,z,.16,.07,w+.11);
      }
    }
  }
  returnWall(turn,elbow,1);
  returnWall(parkCorner,parkJoin,-1);
  // Hip planes over the diagonal link. Tuck both ends into the adjoining
  // roof planes so there is no horizontal slab visible from the intro.
  const joinRoof=roof.clone();
  joinRoof.side=DoubleSide;
  const roofEdge=([x,z])=>[x,11.22,z];
  const ridge=[-.4,12.62,4.26];
  const ridgeEnd=[-4.45,12.62,9.23];
  ribbon(hall,joinRoof,[[roofEdge(turn),ridge],[roofEdge(elbow),ridgeEnd]]);
  ribbon(hall,joinRoof,[[ridge,roofEdge(parkCorner)],[ridgeEnd,roofEdge(parkJoin)]]);
  const hip=new BufferGeometry();
  hip.setAttribute('position',new Float32BufferAttribute([
    ...roofEdge(parkJoin),...ridgeEnd,...roofEdge(elbow),
    ...roofEdge(parkCorner),...ridge,...roofEdge(turn),
  ],3));
  hip.computeVertexNormals();
  hall.add(new Mesh(hip,joinRoof));
  // Close the sliver above the auditorium eave and below the link roof.
  ribbon(hall,porch,[parkJoin,elbow].map(([x,z])=>[[x,11.22,z],[x,10.36,z]]));
  box(wing,frame,wingWidth/2+.03,5.19,.12,.104,10.26,.092);
  // The standing seam and low sill follow the end of the banner wall.
  box(upper,sill,-width/2-.06,7.2,.19,.1,7.98,.1);
  // October 2025, 5DI_xvRw3tLXIaKG1zx8xA. A suspended pale green
  // textile occupies just over half the return. The round lace is drawn
  // procedurally on the existing texture, corrected for its aspect ratio.
  const bannerZ = length / 2 + .07, bannerY = 7.49;
  const bannerW = 2.96, bannerH = 4.58;
  const banner = new Mesh(new PlaneGeometry(bannerW, bannerH, compact ? 4 : 12, 1), new MeshBasicMaterial({
    color: 0xc3d2e3, alphaTest:.45,
    map: paint(compact?128:256, compact?256:512, ink => {
      if (!compact) ink.scale(2,2);
      // Share the existing canvas and draw call between both hangings.
      ink.save();
      ink.scale(1,164/256);
      const wash = ink.createLinearGradient(0,0,117,256);
      wash.addColorStop(0,'#a5c5a5');
      wash.addColorStop(.42,'#71a48e');
      wash.addColorStop(.75,'#568d7b');
      wash.addColorStop(1,'#93b99e');
      ink.fillStyle = wash;
      ink.fillRect(0,0,128,256);
      ink.save();
      ink.translate(64,135);
      ink.scale(1,2*bannerW/bannerH);
      for (let i=0;i<32;i++) {
        ink.rotate(Math.PI/16);
        ink.fillStyle = i%2 ? 'rgba(255,255,190,.086)' : 'rgba(42,95,85,.045)';
        ink.beginPath();
        ink.moveTo(0,0);
        ink.lineTo(-7,-130);
        ink.lineTo(7,-130);
        ink.fill();
      }
      ink.strokeStyle = '#c7d9de';
      ink.lineWidth = .73;
      for(const r of [14,16,24,28,34,41,44,47]) {
        ink.beginPath();
        ink.arc(0,0,r,0,Math.PI*2);
        ink.stroke();
      }
      for (let i=0;i<32;i++) {
        ink.rotate(Math.PI/16);
        ink.beginPath();
        ink.moveTo(2,0);
        ink.lineTo(15,1);
        ink.stroke();
        for (const [cx,rx,ry,angle] of [[35,19,3.8,.22],[35,19,3.8,-.22],[48,7,4.6,0],
          [44,7,2.4,0],[24,10,2.6,-.18],[24,10,2.6,.18],[51,2,1.7,0]]) {
          ink.beginPath();
          ink.ellipse(cx,0,rx,ry,angle,0,Math.PI*2);
          ink.stroke();
        }
      }
      ink.restore();
      ink.fillStyle = '#ccdeda';
      ink.textAlign = 'center';
      ink.save();
      ink.translate(66,33);
      ink.rotate(-.05);
      ink.font = 'italic 21px "URW Chancery L", "Apple Chancery", serif';
      ink.fillText('Lepoglava',0,0,106);
      ink.restore();
      ink.strokeStyle = 'rgba(232,241,222,.55)';
      ink.lineWidth = .6;
      ink.strokeRect(1,1,126,254);
      // Edge grommets, with no heavy perimeter frame.
      for (let i=0;i<=6;i++) for(const x of [2,126]) {
        ink.fillStyle='#516a60';
        ink.beginPath(); ink.arc(x,3+i*41.6,.92,0,Math.PI*2); ink.fill();
      }
      ink.restore();
      // Simplified colours, lettering and cat motif on the recessed wing.
      ink.translate(64,168);
      ink.fillStyle='#192137';
      ink.beginPath(); ink.moveTo(-34,0); ink.lineTo(34,0);
      ink.lineTo(34,59); ink.quadraticCurveTo(32,78,0,86);
      ink.quadraticCurveTo(-32,78,-34,59); ink.fill();
      ink.fillStyle='#a33940'; ink.beginPath(); ink.moveTo(-34,0);
      ink.lineTo(11,0); ink.lineTo(-34,15); ink.fill();
      ink.fillStyle='#314b82'; ink.beginPath(); ink.moveTo(34,25);
      ink.lineTo(34,44); ink.lineTo(4,44); ink.fill();
      for(const sign of [-1,1]) {
        ink.save(); ink.scale(sign,1);
        ink.fillStyle='#c2a896'; ink.beginPath(); ink.moveTo(0,12);
        ink.lineTo(7,13); ink.lineTo(15,7); ink.lineTo(13,20);
        ink.lineTo(16,30); ink.lineTo(5,36); ink.lineTo(0,32); ink.fill();
        ink.fillStyle='#352e33'; ink.beginPath(); ink.moveTo(3,24);
        ink.lineTo(11,18); ink.lineTo(9,24); ink.fill();
        ink.restore();
      }
      ink.fillStyle='#442737'; ink.fillRect(-3,27,6,4);
      ink.textAlign='center'; ink.fillStyle='#e1cfbf'; ink.font='bold 20px serif';
      ink.fillText('PUMA',0,57,62);
      ink.strokeStyle='#94a4ce';
      for(let i=-3;i<=3;i++) {
        ink.beginPath(); ink.arc(i*8,73-i*i*.92,4.7,0,Math.PI*2); ink.stroke();
      }
    }),
  }));
  const bannerUV=banner.geometry.attributes.uv;
  for(let i=0;i<bannerUV.count;i++)bannerUV.setY(i,(93+bannerUV.getY(i)*162)/256);
  const hanging=new PlaneGeometry(2.84,3.98);
  const uv=hanging.attributes.uv;
  for(let i=0;i<uv.count;i++)uv.setXY(i,(29+uv.getX(i)*70)/128,(1+uv.getY(i)*88)/256);
  const emblem=new Mesh(hanging,banner.material);
  emblem.rotation.y=Math.PI;
  emblem.position.set(wingWidth/2-distance(elbow,shoulder)/2,7.99,-.052);
  wing.add(emblem);
  const fabric = banner.geometry.attributes.position;
  for (let i=0; i<fabric.count; i++) {
    const u = fabric.getX(i) / bannerW + .5;
    fabric.setZ(i,.024*Math.sin(u*Math.PI)*Math.cos(8*Math.PI*u));
  }
  banner.material.map.anisotropy=compact?2:4;
  banner.rotation.y = Math.PI/2;
  banner.position.set(width/2+.065,bannerY,bannerZ);
  upper.add(banner);
  for (const h of [-1,1]) {
    const y = bannerY + h * bannerH/2;
    box(upper,rail,width/2+.066,y,bannerZ,.029,.03,bannerW+.12);
    for(const z of [bannerZ-bannerW/2,bannerZ,bannerZ+bannerW/2])
      box(upper,sill,width/2+.043,y,z,.092,.057,.058);
  }
  box(upper,white,width/2+.034,3.97,.94,.055,.49,.82);
  box(upper,hint,width/2+.068,4.07,1.17,.014,.15,.22);
  for(let i=0;i<2;i++) box(upper,hint,width/2+.068,4.11-i*.09,.83,.014,.04,.39);
  box(upper,hint,width/2+.068,3.87,.94,.014,.056,.61);
  for (const side of [-1,1]) {
    const edge = side*(width/2+.105);
    box(upper,frame,edge,7.13,length-.035,.105,8.05,.11);
    box(upper,sill,edge,10.99,length/2,.154,.086,length+.18);
  }
  box(upper,sill,0,10.986,-.066,width+.3,.075,.19);
  box(upper, porch, 0, 11.36, length / 2, 15.92, 0.72, length + 0.38);
  box(upper, tileRed, 0, 11.73, length / 2, width + 0.7, 0.16, length + 0.7);
  if(!compact) {
    // Folded metal drip and the fine line above the pink fascia.
    box(upper,sill,0,11.704,-.361,width+.72,.041,.045);
    for(const side of [-1,1]) {
      box(upper,sill,side*(width/2+.362),11.704,length/2,.045,.041,length+.73);
      box(upper,porch,side*(width/2+.187),11.065,length/2,.143,.092,length+.3);
    }
  }
  const frontRoof=new Group();
  frontRoof.position.set(-width/2,0,length/2);
  frontRoof.rotation.y=Math.PI/2;
  upper.add(frontRoof);
  hipRoof(frontRoof,roof,length,width,eave,rise);
  const run = length/2+.35;
  const slope = Math.atan2(rise, run);
  function roofPanel(material, x, t, w, h, lift) {
    const mesh = new Mesh(new PlaneGeometry(w, h), material);
    mesh.rotation.x = -Math.PI / 2 - slope;
    mesh.position.set(x, eave + rise * t + lift, -0.35 + run * t);
    upper.add(mesh);
  }
  for (const x of [-2.4, 1.56]) {
    roofPanel(dark, x, 0.294, 1.96, 1.39, 0.07);
    for (const side of [-1, 1]) {
      roofPanel(glass, x + side * 0.46, 0.294, 0.84, 1.19, 0.085);
      roofPanel(hint, x + side * 0.46, 0.365, 0.84, 0.12, 0.1);
    }
  }

  const lettering = paint(512, 128, (ink) => {
    ink.scale(2, 2);
    ink.shadowColor = 'rgba(36,21,16,.47)';
    ink.shadowOffsetX = 1.8;
    ink.shadowOffsetY = 2.5;
    ink.shadowBlur = 1.6;
    ink.fillStyle = '#211b1d';
    ink.textAlign = 'center';
    ink.font = '900 22px sans-serif';
    ink.fillText('TCIC', 128, 19);
    ink.font = 'bold 9px sans-serif';
    ink.fillText('TOURIST AND CULTURAL INFORMATION CENTRE', 128, 32, 235);
    ink.font = '900 29px sans-serif';
    ink.fillText('DOM KULTURE', 128, 60, 238);
  });
  const sign = new Mesh(new PlaneGeometry(4.77, 1.45), new MeshBasicMaterial({ map: lettering, transparent: true, depthWrite: false }));
  sign.rotation.y = Math.PI;
  sign.position.set(-0.25, 7.24, -0.345);
  upper.add(sign);

  // Open railings follow each flight and landing. Use thin vertical strips
  // instead of hundreds of closed boxes, including on the sloping lower walk.
  function railing(x1, y1, z1, x2, y2, z2, steps=0) {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const span = Math.hypot(dx, dz);
    const count = steps ? steps*(light ? 1 : 2) : Math.ceil(span / (light ? .32 : .163));
    // Write each strip once. Reuse its four corners for both triangles
    // and avoid a temporary array of points per spindle on phones.
    const quads = (light ? 2 : 1) + (count + 1) * (steps ? 2 : 1);
    const points = new Float32Array(quads * 12);
    const indices = new Uint16Array(quads * 6);
    let next = 0;
    for (let i=0, v=0; i<indices.length; i+=6, v+=4) {
      indices[i]=indices[i+3]=v;
      indices[i+1]=v+1;
      indices[i+2]=indices[i+4]=v+2;
      indices[i+5]=v+3;
    }
    function at(t, h) {
      return [x1 + dx * t, y1 + (y2 - y1) * t + h, z1 + dz * t];
    }
    function vertex(t, h, offset=0) {
      points[next++]=x1+dx*t;
      points[next++]=y1+(y2-y1)*t+h;
      points[next++]=z1+dz*t+offset;
    }
    function bar(a, b, low, high) {
      vertex(a,low); vertex(a,high); vertex(b,high); vertex(b,low);
    }
    if (!light) {
      const handrail = new Mesh(new CylinderGeometry(.027, .027, Math.hypot(span, y2 - y1), 8), rail);
      const axis = new Vector3(dx, y2 - y1, dz).normalize();
      handrail.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), axis);
      handrail.position.set(...at(0.5, 1.012));
      hall.add(handrail);
    } else bar(0, 1, 0.98, 1.035);
    bar(0, 1, .074, .1);
    for (let i = 0; i <= count; i++) {
      const t = i / count;
      const support = steps ? i===count : i % 7 === 0 || i === count;
      const half = (support ? .016 : .0095) / span;
      bar(t - half, t + half, support ? 0 : .092, .995);
      // A street-facing strip vanishes when looking straight up the
      // flight. Cross each spindle with a second face for that view.
      if (steps) {
        const r=support ? .016 : .01, low=support ? 0 : .092;
        vertex(t,low,-r); vertex(t,low,r);
        vertex(t,.995,r); vertex(t,.995,-r);
      }
      if (!light && support) {
        const [x, y, z] = at(t, 0.027);
        box(hall, rail, x, y, z, 0.122, 0.066, 0.122);
      }
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(points, 3));
    geometry.setIndex(new BufferAttribute(indices, 1));
    geometry.computeVertexNormals();
    hall.add(new Mesh(geometry, rail));
  }
  // The foot is flush with the levelled apron. Keep the two flights on
  // one riser pitch and let the observed step count set the landing.
  const pathZ = front + depth;
  const railZ = front + .092;
  const apronPoint = (x,z) => [x, ground(x,z) + .117, z];
  const landingStart=second-landingWidth;
  const stone = matte(0xaeaba0, maps.asphalt_04, [1.32,1.34,1.31]);
  stone.userData.ground = true;
  stone.side = DoubleSide;
  const lip = matte(0xd0c8b7, maps.asphalt_04, [1.35,1.32,1.21]);
  lip.userData.ground = true;
  lip.side = DoubleSide;
  railing(-7.5,deck,front,start,deck,front);
  box(hall,rail,start,deck+1.012,front+.046,.054,.054,.115);
  const granite=matte(0xc3b7a4,maps.asphalt_04,[2.32,2.18,1.92]);
  const treadCap=matte(0xa6a39c,maps.asphalt_04,[.82,.81,.795]);
  treadCap.side=DoubleSide;
  treadCap.userData.ground=true;
  granite.side=DoubleSide;
  granite.userData.ground=true;
  const cheek = [[start,deck-.28],[landingStart,landing-.17],[second,landing-.17],[foot,bottom-.17]];
  ribbon(hall,base,cheek.map(([x,y])=>[[x,y,front-.024],[x,-1,front-.024]]));
  for (const [run,top,width,rises] of [[start,deck,depth,upperRises],[second,landing,inner-front,lowerRises]]) {
    const end=run+(rises-1)*tread, centre=front+width/2;
    const low=top-rises*riser;
    ribbon(hall,stone,[[run,top],[end,low]].map(([x,y])=>
      [[x,y-riser,front-.029],[x,y-.30,front-.029]]));
    for (let i=0;i<rises-1;i++) {
      const y=top-riser*(i+1), x=run+(i+.5)*tread;
      box(hall,granite,x,(y-1)/2,centre,tread,y+1,width);
      box(hall,treadCap,x+.012,y-.014,centre-.02,tread+.026,.03,width+.04);
      panel(stone,x,y-riser/2,front-.027,tread,riser,hall);
      if (!light) {
        const joint=fade(hall,shade,width,.061,.32,0);
        joint.rotation.y=Math.PI/2;
        joint.position.set(x+tread/2+.004,y-.061,centre);
      }
    }
    railing(run,top,railZ,end-tread/2,low+riser,railZ,rises-1);
  }
  const midX=second-landingWidth/2;
  box(hall,base,midX,(landing-1)/2,front+depth/2,landingWidth,landing+1,depth);
  box(hall,stone,midX,landing-.081,front+depth/2-.006,landingWidth+.024,.17,depth+.09);
  box(hall,lip,midX,landing-.018,front-.041,landingWidth+.03,.048,.052);
  box(hall,dark,start+.55,deck-.68,front-.053,.085,.103,.071);
  if (!light) {
    const shadow=fade(hall,shade,landingWidth,.105,.51,0);
    shadow.position.set(midX,landing-.22,front-.029);
    shadow.rotation.y=Math.PI;
  }
  railing(landingStart-tread/2,landing+riser,railZ,landingStart,landing,railZ);
  railing(landingStart,landing,railZ,second,landing,railZ);
  // Sheet 1.01 shows the side car park one step above the half landing.
  // Its ramp turns behind the banner. The rear grade is estimated, since
  // the retained garden hides that part of the site in the panoramas.
  const sideY = landing + riser;
  const step = (x,z) => [x,sideY,z];
  const plants = plantBatch(scene,compact,light,maps.bark_brown_02);
  function closeEdge(a,b) {
    ribbon(hall,stone,[a,b].map(p=>[p,[p[0],-1.62,p[2]]]));
  }
  const ramp = [
    [[7.53,deck,pathZ],[landingStart,deck,pathZ]],
    [[7.53,deck,1.12],[landingStart,deck,1.12]],
    [[7.56,deck-.39,6.52],[landingStart,deck-.39,6.11]],
    [step(10.24,12.41),step(12.05,11.58)],
  ];
  ribbon(hall,kerb,ramp);
  for (let i=1;i<ramp.length;i++) {
    for (const side of [0,1]) {
      const a=ramp[i-1][side], b=ramp[i][side];
      closeEdge(a,b);
      if (side===0 && i<3) continue;
      for (const t of [0,.5,1]) {
        if (t===0 && i>1 && side===1) continue;
        const x=a[0]+t*(b[0]-a[0]), y=a[1]+t*(b[1]-a[1]), z=a[2]+t*(b[2]-a[2]);
        box(hall,rail,x,y+.45,z,.049,.94,.049);
        box(hall,sill,x,y+.026,z,.13,.06,.13);
      }
      const dx=b[0]-a[0], dy=b[1]-a[1], dz=b[2]-a[2];
      for(const h of [.48,.91]) {
        box(hall,rail,a[0]+dx/2,a[1]+dy/2+h,a[2]+dz/2,.055,.055,Math.hypot(dx,dy,dz)+.04)
          .rotation.set(-Math.atan2(dy,Math.hypot(dx,dz)),Math.atan2(dx,dz),0,'YXZ');
      }
    }
  }
  // The inside rail starts where the diagonal wall recedes from the ramp.
  const inside = ramp[2][0];
  const split = (length-ramp[1][0][2])/(inside[2]-ramp[1][0][2]);
  const startRailY = deck+split*(inside[1]-deck);
  for (const h of [.48,.91]) {
    const run=inside[2]-length, dy=inside[1]-startRailY;
    box(hall,rail,inside[0],startRailY+dy/2+h,length+run/2,.055,.055,Math.hypot(run,dy)+.03)
      .rotation.x=-Math.atan2(dy,run);
  }
  closeEdge(...ramp[0]);
  // Keep the side step at the landing open. The broad footprint on
  // sheet 1.01 includes the planted return visible behind the locker.
  const bedDepth=1.17, bedCentre=pathZ-bedDepth/2;
  const upperRun=landingStart-start,lowerRun=foot-second;
  box(hall,stone,start+upperRun/2,deck-.63,bedCentre,upperRun,1.32,bedDepth);
  box(hall,lip,start+upperRun/2,deck+.04,bedCentre,upperRun,.05,bedDepth+.036);
  const bedX=(foot+second)/2, bedZ=(inner+pathZ)/2;
  const soilY=landing-.12;
  box(hall,base,bedX,(soilY-1)/2,bedZ,lowerRun,soilY+1,pathZ-inner);
  box(hall,porch,bedX,soilY+.022,bedZ,lowerRun+.03,.07,pathZ-inner+.06);
  box(hall,dark,bedX,soilY+.058,bedZ,lowerRun-.18,.022,pathZ-inner-.18);
  const soil=x=>hall.localToWorld(new Vector3(x,soilY+.036,bedZ));
  const a=soil(second+.08), b=soil(foot-.08);
  clipped(plants,[a.x,a.z],[b.x,b.z],.7,
    {kind:'privet',width:.79,level:a.y-elevation(a.x,a.z)});
  if (!compact) for (const x of [second+.43,foot-.51]) {
    const pos=soil(x);
    shrub(plants,pos.x,pos.z,.69,.79,'box',{level:pos.y-elevation(pos.x,pos.z),depth:.96,detail:0});
  }
  // Exposed sloping concrete strip against the rose retaining wall.
  const bankCap=[[second,landing+.025],[foot,bottom+.17]];
  ribbon(hall,stone,bankCap.map(([x,y])=>[[x,y,inner-.13],[x,y,inner]]));
  ribbon(hall,stone,bankCap.map(([x,y])=>[[x,y,inner-.13],[x,y-.25,inner-.13]]));
  // One continuous paved return to the landing with a flush top at
  // the ramp toe. The raised ground meets the low car park behind the hedge.
  const sidePath=[
    [step(landingStart,pathZ),step(foot,pathZ)],
    [step(landingStart,6.11),step(foot,6.11)],
    [ramp[3][1],step(foot,11.58)],
    [ramp[3][0],step(foot,12.41)],
    [step(10.24,14.4),step(foot,14.4)],
  ];
  ribbon(hall,shoulders,sidePath);
  closeEdge(...sidePath[0]);
  closeEdge(sidePath[3][0],sidePath[4][0]);
  // Let the side approach run back down into the yard. Keep the end
  // open, with no retaining wall or vehicle barrier across its centre.
  const exit = [10.24,foot].map(x=>apronPoint(x,26));
  ribbon(hall,shoulders,[sidePath.at(-1),exit]);
  const bed = sidePath.map(([,a])=>[a,[14.75,sideY-.14,a[2]]]);
  ribbon(hall,turf,bed);
  ribbon(hall,turf,bed.map(([,a])=>[a,[20.3,ground(20.3,a[2])-.03,a[2]]]));
  const endBedSlope=[20.3,ground(20.3,14.4)-.03,14.4];
  ribbon(hall,turf,[[bed.at(-1)[0],bed.at(-1)[1]],[exit[1],[14.75,ground(14.75,26)-.03,26]]]);
  ribbon(hall,turf,[[bed.at(-1)[1],endBedSlope],
    [[14.75,ground(14.75,26)-.03,26],[20.3,ground(20.3,26)-.03,26]]]);
  ribbon(hall,turf,[sidePath.at(-1)[0],exit[0]].map(a=>[[7,ground(7,a[2])-.03,a[2]],a]));
  closeEdge(...exit);
  closeEdge(...bed[0]);
  const atBed = z => hall.localToWorld(new Vector3(14.25,sideY-.29,z));
  const startBed=atBed(.43), endBed=atBed(13.9);
  clipped(plants,[startBed.x,startBed.z],[endBed.x,endBed.z],.91,
    {kind:'privet',width:1.04,level:startBed.y-elevation(startBed.x,startBed.z)});
  // Carry the retaining face right up to the first parking bay.
  const pathEdge=16.84;
  const lowCorner=[pathEdge,ground(pathEdge,pathZ)+.05,pathZ];
  const farCorner=[20.3,ground(20.3,pathZ)-.03,pathZ];
  closeEdge(bed[0][1],farCorner);
  // Join the two runs of privet above the first parking bay. The soil
  // falls steeply here, so set the root level for each short section.
  for(let i=0;i<5;i++){
    const a=14.32+i*.62, b=a+.62, mid=(a+b)/2;
    const edge=x=>hall.localToWorld(new Vector3(x,0,.4+.29*(x-14.32)));
    const from=edge(a), to=edge(b), root=edge(mid);
    const t=Math.max(0,(mid-14.75)/5.55);
    const y=hall.position.y+sideY-.14+(ground(20.3,.8)-.03-sideY+.14)*t;
    clipped(plants,[from.x,from.z],[to.x,to.z],1.22,
      {kind:'privet',width:1.04,level:y-elevation(root.x,root.z)-.23});
  }
  // The pavement runs right across the foot of the stairs. Join its
  // surveyed outer edge to the first parking bay and the return path.
  const walkPoint = (x,z,lift) => {
    const dx = x - hall.position.x, dz = z - hall.position.z;
    const c = Math.cos(hall.rotation.y), s = Math.sin(hall.rotation.y);
    return [dx*c-dz*s, grade(z)+lift-hall.position.y, dx*s+dz*c];
  };
  // The drawing calls for levelling the asphalt at the first riser.
  // Grade the actual paving triangles from this level line to both
  // ends of the existing walk, with no overlapping flat strip below.
  const bay=walkPoint(6.31,-25.5,.05);
  const seam=walkPoint(5,-24,.117);
  const outside=apronPoint(foot,(5-hall.position.x-foot*Math.cos(hall.rotation.y))
    / Math.sin(hall.rotation.y));
  const toe=[foot,bottom,front], heel=[foot,bottom,pathZ];
  const join=walkPoint(6.58,-24,.117);
  const paving=shoulders.clone();
  paving.color.multiplyScalar(.73);
  ribbon(hall,shoulders,[
    [walkPoint(6.58,-19,.117),walkPoint(5,-19,.117)],
    [toe,outside],[join,seam],[bay,walkPoint(5.01,-25.5,.054)],
  ]);
  ribbon(hall,paving,[[heel,toe],[apronPoint(15.33,pathZ),join],[lowCorner,bay]]);
  closeEdge(bay,lowCorner);

  // Both October views show the lime doors facing the road. The locker
  // stands level on a tapered plinth, clear of the main walking line.
  const locker = matte(0xd0f491);
  // Keep the shared facade colours in normalized bytes on phones.
  if (!compact) locker.color.multiplyScalar(1.34);
  const lockerBand = matte(0x779d52);
  const lockerY = bottom - .014;
  // Narrow, level plinth sits into the sloping apron.
  box(hall,stone,lockerX,lockerY-.2,lockerZ,lockerWidth,.4,lockerDepth);
  box(hall, white, lockerX, lockerY-.012, lockerZ, lockerWidth, .052, lockerDepth);
  box(hall, lockerBand, lockerX, lockerY+.955, lockerZ, 2.31, 1.91, .654);
  for (let column=0; column<4; column++) {
    const x = lockerX + (column-1.5)*.576;
    box(hall, locker, x, lockerY+.96, lockerZ-.012, .566, 1.89, .678);
    box(hall, sill, x, lockerY+1.93, lockerZ, .575, .074, .74);
    box(hall, hint, x, lockerY+1.982, lockerZ, .546, .032, .676).rotation.x = -.06;
    if (!light) {
      panel(white,x,lockerY+1.89,lockerZ-.357,.16,.041,hall);
      box(hall,hint,x,lockerY+1.907,lockerZ-.365,.51,.047,.085);
      for (const h of [.31,.59,.78,.93,1.08,1.23,1.56,1.76]) {
        panel(lockerBand,x,lockerY+h,lockerZ-.356,.564,.011,hall);
      }
      panel(white,x,lockerY+1.66,lockerZ-.357,.082,.057,hall);
    }
  }
  if (!compact) {
    // White two-line wordmark on the first column of doors.
    const mark=paint(128,80,ctx=>{
      ctx.fillStyle='#fff';
      ctx.font='900 41px sans-serif';
      ctx.fillText('BOX',5,36,105);
      ctx.fillText('NOW',5,73,118);
    });
    const badge=new Mesh(new PlaneGeometry(.48,.29),new MeshBasicMaterial({map:mark,transparent:true,depthWrite:false}));
    badge.rotation.y=Math.PI;
    badge.position.set(lockerX+.86,lockerY+1.61,lockerZ-.361);
    hall.add(badge);
  }
  panel(dark,lockerX-.288,lockerY+1.39,lockerZ-.36,.226,.183,hall);
  panel(hint,lockerX-.288,lockerY+1.39,lockerZ-.364,.157,.114,hall);
  // The lace pennant hangs from two clamped arms on the car-park
  // lamp, clear of the parcel lockers. Give each side a readable print.
  const metalPost=matte(0x83898a);
  metalPost.metalness=.48;
  metalPost.roughness=.43;
  const postY=bottom-.032,mid=postY+4.03;
  function postPart(x,y,z,top,bottom,h,across=false){
    const part=new Mesh(new CylinderGeometry(top,bottom,h,compact?6:10),metalPost);
    if(across)part.rotation.x=Math.PI/2;
    part.position.set(x,y,z);
    hall.add(part);
  }
  postPart(postX,postY+4.37,postZ,.036,.071,8.79);
  box(hall,metalPost,postX,postY+9.01,postZ-.42,.073,.071,1.04).rotation.x=.53;
  box(hall,metalPost,postX,postY+9.31,postZ-.96,.24,.135,.63).rotation.x=.19;
  box(hall,white,postX,postY+9.25,postZ-.97,.207,.061,.55).rotation.x=.19;
  postPart(postX,postY+.44,postZ,.093,postRadius,.94);
  const textile=new MeshBasicMaterial({
    map:paint(compact?128:256,compact?160:320,ctx=>{
      ctx.scale(compact?.5:1,compact?.5:1);
      const cloth=ctx.createLinearGradient(0,0,256,40);
      for(const [u,c] of [[0,'#46392d'],[.11,'#67533d'],[.36,'#594634'],[.73,'#705a43'],[1,'#493a2b']])cloth.addColorStop(u,c);
      ctx.fillStyle=cloth;
      ctx.fillRect(0,0,256,320);
      ctx.strokeStyle='#d5c6a9';
      ctx.lineWidth=2;
      ctx.strokeRect(7,8,242,304);
      ctx.save();
      ctx.translate(128,126);
      ctx.strokeStyle='#f0e5cf';
      for(const r of [17,21,32,55,72,89]){
        ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.stroke();
      }
      for(let i=0;i<24;i++){
        ctx.rotate(Math.PI/12);
        for(const [x,w,h,t] of [[57,38,7,.16],[57,38,7,-.16],[89,13,9,0],[32,14,4,0]]){
          ctx.beginPath();ctx.ellipse(x,0,w,h,t,0,Math.PI*2);ctx.stroke();
        }
      }
      ctx.restore();
      ctx.fillStyle='#f2e6d5';
      ctx.textAlign='center';
      ctx.font='bold 27px serif';
      ctx.fillText('LEPOGLAVA',128,271,211);
      ctx.fillRect(63,286,130,1);
    }),
  });
  textile.map.anisotropy=compact?2:4;
  const pennant=new PlaneGeometry(.91,1.15,8,1);
  const coords=pennant.attributes.position;
  for(let i=0;i<coords.count;i++)coords.setZ(i,.014*Math.sin(coords.getX(i)*16));
  for(const side of [-1,1]){
    const print=new Mesh(pennant,textile);
    print.rotation.y=side*Math.PI/2;
    print.position.set(postX+side*.002,mid,postZ-.59);
    hall.add(print);
    const y=mid+side*.589;
    postPart(postX,y,postZ,.083,.083,.078);
    postPart(postX,y,postZ-.553,.019,.019,1.172,true);
    for(const z of [-.15,-1.03])postPart(postX,y,postZ+z,.028,.028,.061,true);
  }

  // Park lamp in the reverse panorama, rooted through the grass bank.
  const lampX=6.04, lampZ=6.68, lampY=grade(lampZ)+.43;
  const mast=new Mesh(new CylinderGeometry(.044,.088,7.85,compact?6:10),metalPost);
  mast.position.set(lampX,lampY+3.78,lampZ);
  still.add(mast);
  for(const side of [-1,1]){
    const sign=new Mesh(pennant,textile);
    sign.position.set(lampX+.54,lampY+3.61,lampZ+side*.005);
    sign.rotation.y=side<0?Math.PI:0;
    still.add(sign);
    box(still,metalPost,lampX+.52,lampY+3.61+side*.59,lampZ,1.1,.035,.038);
  }
  // Share the Dom lace print and material across the street lamps.
  for(const [s,d] of bannerLamps){
    const p=offsetAt(s,d);
    const bracket=new Group();
    bracket.position.set(p.x,p.y+3.81,p.z);
    bracket.rotation.y=Math.atan2(p.dx,p.dz);
    for(const side of [-1,1]){
      const flag=new Mesh(pennant,textile);
      flag.position.set(.56,0,side*.003);
      flag.rotation.y=side<0?Math.PI:0;
      bracket.add(flag);
      box(bracket,metalPost,.515,side*.587,0,1.09,.035,.038);
    }
    still.add(bracket);
  }

  // The park-side stair returns perpendicular to the street beside the path.
  const footY = ground(-8.63, front) + 0.117;
  for (let i = 0; i < 13; i++) {
    const y = footY + (deck - footY) * (i + 1) / 13;
    box(hall, stone, -8.31, y / 2, front + 0.15 + i * 0.3, 1.62, y, 0.3);
    box(hall, lip, -8.31, y-.024, front + .14 + i*.3, 1.63, .05,.32);
  }
  box(hall, base, -8.31, (deck-.1)/2, -.5, 1.62, deck-.1, 1);
  box(hall, stone, -8.31, deck-.1, -.5, 1.7, .2, 1);
  const heightGain = deck - footY;
  // The uphill return has solid pale concrete edges, with no second
  // freestanding metal guard along the outer cheek in the reverse view.
  for (const x of [-9.18,-7.535]) {
    box(hall, stone, x, footY + heightGain/2, front+1.95, .31, .39,
      Math.hypot(3.9,heightGain)).rotation.x = -Math.atan2(heightGain,3.9);
  }
  railing(-7.5, deck, front, -7.5, deck, -1);

  // Street-side guard follows the same slope as the paving, with an opening
  // at the uphill end. Transform the roadside points back into hall space.
  railing(...walkPoint(3.47,-20.4,.117), ...walkPoint(3.47,-6.9,.117));

  frontages(still, box, grade, light, maps, { glass, white, sill, tileRed, frame, panel });
  park(still, plants, box, grade, light, maps, turf, compact, hall, deck, footY, shoulders);
  batch(still, scene, !light, compact);
}

// October 2025 street views 60a1BH8LyAX0_ZQCeywomQ (SW, 211°) and
// E_NepJoE4NcjIuoskzqwqA (SW, 228°). The roof returns, wall heights and
// weathering are estimates. No imagery is embedded in the scene.
function frontages(still, box, grade, light, maps, { glass, white, sill, tileRed, frame, panel }) {
  const ochre = matte(0xc3aa82, maps.white_plaster_02, [1.92, 1.62, 1.22]);
  const lime = matte(0xd8c8a9, maps.white_plaster_02, [2.28, 2.17, 1.95]);
  const rose = matte(0xe4b499, maps.white_plaster_02, [2.58, 1.83, 1.69]);
  const render = matte(0xaa9880, maps.white_plaster_02, [1.52, 1.4, 1.23]);
  const oldTile = matte(0x714338, maps.clay_roof_tiles_02, [0.54, 0.66, 0.72]);
  const plinth = matte(0x796f63, maps.white_plaster_02, [0.78, 0.79, 0.82]);
  const west = -Math.PI / 2;
  const iron = matte(0x443b33);
  const recess = matte(0x332f29);
  const putty = matte(0xc3b9a2);
  const crown = matte(0x9d543a);
  const foliage = matte(0x415227);
  const flower = matte(0xa73536);
  const bronze = matte(0x786954);
  const smoked = glass.clone();
  if (glass.map) smoked.color.set(0xa69e90);
  else smoked.color.set(0x403f38);

  function group(parent, x, y, z, yaw = 0) {
    const part = new Group();
    part.position.set(x, y, z);
    part.rotation.y = yaw;
    parent.add(part);
    return part;
  }
  function gable(parent, width, length, eave, rise, wall) {
    const a = width / 2, top = eave + rise;
    const ends = new BufferGeometry();
    ends.setAttribute('position', new Float32BufferAttribute([
      -a, eave, 0, 0, top, 0, a, eave, 0,
      a, eave, length, 0, top, length, -a, eave, length,
    ], 3));
    ends.computeVertexNormals();
    parent.add(new Mesh(ends, wall));
    box(parent, iron, 0, top, length/2, .14, .135, length+.69);
    for (const side of [-1,1]) {
      const beam = box(parent, frame, side*a/2, eave+rise/2, -.29,
        Math.hypot(a,rise)*(1+.29/a), .15, .12);
      beam.rotation.z = -side*Math.atan2(rise,a);
    }
    for (const sign of [-1, 1]) {
      ribbon(parent, oldTile, [-0.32, length + 0.32].map(z => {
        const ridge = [0, top, z];
        const edge = [sign * (a + 0.28), eave - 0.28 * rise / a, z];
        return sign < 0 ? [edge, ridge] : [ridge, edge];
      }));
      ribbon(parent, frame, [-0.32, length + 0.32].map(z => {
        const x = sign * (a + 0.28), y = eave - 0.28 * rise / a;
        const lip = [[x, y - 0.15, z], [x, y, z]];
        return sign < 0 ? lip : lip.reverse();
      }));
    }
  }
  function block(x, z, yaw, width, depth, eave, rise, finish, along = false) {
    const home = group(still, x, grade(z), z, yaw);
    box(home, finish, 0, (eave - 1.4) / 2, depth / 2, width, eave + 1.4, depth);
    box(home, plinth, 0, -0.195, depth / 2, width + 0.045, 1.91, depth + 0.045);
    if (along) gable(group(home, -width / 2, 0, depth / 2, -west), depth, width, eave, rise, finish);
    else gable(home, width, depth, eave, rise, finish);
    return home;
  }
  // The windows are set behind the outer render. Fill the spaces between
  // openings with real returns, so the reveal changes width as the car passes.
  function skin(home, width, eave, finish, xs, rows) {
    for (let i=0; i<rows.length; i++) {
      const [y,w,h] = rows[i];
      const low = i ? rows[i-1][0] + rows[i-1][2]/2 : .76;
      const bottom = y-h/2, top = y+h/2;
      if (bottom > low) box(home, finish, 0, (bottom+low)/2, -.074, width, bottom-low, .15);
      let left = -width/2;
      for (const x of xs) {
        const right = x-w/2;
        if (right>left) box(home,finish,(left+right)/2,y,-.074,right-left,h,.15);
        left = x+w/2;
      }
      if (left<width/2) box(home,finish,(left+width/2)/2,y,-.074,width/2-left,h,.15);
      if (i===rows.length-1) box(home,finish,0,(top+eave)/2,-.074,width,eave-top,.15);
    }
    box(home,plinth,0,-.17,-.073,width+.018,1.86,.19);
  }

  // Segmental brick arches have individually splayed joints. One strip of
  // coloured vertices per lintel keeps the same material as the metalwork.
  function arch(home,x,y,w,rise,thick,brick,z) {
    const n = light ? 5 : brick ? 13 : 9;
    const points = [], colors = [];
    function at(t,depth) {
      const u=2*t-1;
      return [x+u*(w/2+depth*.32), y+rise*(1-u*u)+depth, z];
    }
    for (let i=0;i<n;i++) {
      const a=i/n,b=(i+1)/n;
      const c = brick ? (i%3===0 ? tileRed : crown) : putty;
      points.push(at(a,0),at(a,thick),at(b,thick),at(a,0),at(b,thick),at(b,0));
      for (let k=0;k<6;k++) colors.push(...c.color.toArray());
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute('position',new Float32BufferAttribute(points.flat(),3));
    geometry.setAttribute('color',new Float32BufferAttribute(colors,3));
    geometry.computeVertexNormals();
    home.add(new Mesh(geometry,iron));
  }
  function windowAt(home, x, y, w = 1.16, h = 1.95, brick = false, inset = false, modern = false) {
    const paint = modern ? white : brick ? bronze : putty;
    const z = inset ? -.164 : -.084;
    const top = y+h/2, bottom = y-h/2;
    panel(recess, x, y, -.019, w, h, home);
    panel(paint, x, y-.018, -.035, w-.065, h-.085, home);
    panel(modern || Math.cos(x*3+y) > .3 ? glass : smoked, x, y-.016, -.048, w-.196, h-.224, home);
    panel(paint, x, y + h*.185, -.065, w-.115, .085, home);
    if (!modern) panel(paint, x, y-.03, -.067,.064,h-.157,home);
    else panel(putty,x,top-.24,-.068,w-.16,.29,home);
    if (!light && brick) {
      panel(paint,x,y-.22*h,-.068,w-.15,.032,home);
      panel(paint,x,y+.015*h,-.068,w-.15,.028,home);
    }
    box(home, brick ? iron : sill, x, bottom-.038, z*.74, w+.19, .092, -z*1.52+.111);
    if (!light) {
      panel(recess,x,bottom-.101,z-.012,w+.07,.04,home);
      panel(sill,x,y-.04,z-.002,.026,h-.15,home);
    }
    arch(home,x,top-.045,w+.065,brick?.122:.084,brick?.245:.074,brick,z-.021);
    if (brick && !light) arch(home,x,top+.195,w+.28,.134,.042,false,z-.035);
  }
  function casements(home,xs,finish,width,brick=false) {
    const rows = brick ? [[2.34,1.18,2.1],[6.02,1.1,1.94]] : [[2.42,1.28,2.21],[6.49,1.14,1.95]];
    skin(home,width,brick?7.97:8.29,finish,xs,rows);
    for (const x of xs) {
      for (const [y,w,h] of rows) windowAt(home,x,y,w,h,brick,true,!brick && x < -2 && y<3);
    }
  }
  function course(home,width,y,brick=false) {
    box(home,brick?tileRed:lime,0,y,-.182,width+.08,brick?.285:.137,.165);
    box(home,brick?iron:putty,0,y+.116,-.198,width+.22,.068,.216);
    if (!light && brick) {
      const count = Math.floor(width/.245);
      // One inexpensive face per dentil. No back or side is visible.
      for (let i=0;i<count;i++) panel(crown,(i+.5-count/2)*width/count,y-.018,-.27,.138,.212,home);
    }
  }
  function pipe(home,x,height) {
    box(home,iron,x,height/2,-.244,.098,height,.112);
    if (!light) for (let y=.85;y<height;y+=2.25) box(home,bronze,x,y,-.248,.142,.065,.143);
  }
  function chimney(home, x, y, z) {
    box(home, render, x, y, z, 0.55, 2.25, 0.61);
    box(home, sill, x, y + 1.12, z, 0.69, 0.14, 0.74);
  }

  // OSM 1259791704. Four bays, the projecting double gable bay and three
  // more windows. No entrance is visible in the street elevation.
  const opposite = block(-11.25, -1.05, west, 25.1, 12.35, 8.51, 3.66, ochre, true);
  const projection = group(opposite, 1.35, 0, -0.57);
  box(projection, ochre, 0, 3.79, 0.3, 5.34, 9.48, 0.6);
  gable(projection, 5.34, 4.65, 8.53, 2.34, ochre);
  const oculus = new Mesh(new CylinderGeometry(.185,.185,.07,12), recess);
  oculus.rotation.x = Math.PI/2;
  oculus.position.set(0,9.52,-.035);
  projection.add(oculus);
  for (const side of [-1,1]) {
    const trim = box(projection, lime, side*1.22,9.315,-.097,3.26,.165,.196);
    trim.rotation.z=-side*Math.atan2(2.34,2.67);
    box(projection,lime,side*2.59,6.83,-.164,.136,3.51,.1);
    pipe(opposite,1.35+side*2.86,8.35);
  }
  const planters = [-10.76,-7.76,-4.78,-2.44];
  casements(opposite,[...planters,5.31,8.22,10.96],ochre,25.1);
  casements(projection,[-.92,.92],ochre,5.34);
  course(opposite,25.1,5.43);
  course(projection,5.34,5.43);
  for (const [x,span] of [[-6.97,11.18],[8.29,8.52]]) {
    box(opposite,putty,x,8.205,-.161,span,.177,.216);
    box(opposite,iron,x,8.335,-.246,span,.129,.15);
  }
  for (const x of planters) {
    box(opposite,bronze,x,1.38,-.275,1.04,.18,.264);
    box(opposite,foliage,x,1.53,-.29,1.095,.17,.28);
    if (!light) for (let i=-3;i<=3;i++) {
      const y=1.6+.065*Math.sin(i*3+x);
      panel(foliage,x+i*.156,y,-.445,.168,.17,opposite);
      panel(flower,x+i*.156,y+.067,-.463,.066,.059,opposite);
    }
  }
  for (const x of [5.31,8.22,10.96]) panel(recess,x,.52,-.178,.73,.318,opposite);
  const northEnd = group(opposite, -12.55, 0, 6.175, -west);
  for (const x of [-3.96, 0, 3.96]) {
    panel(lime, x, 2.5, -0.05, 1.1, 2.14, northEnd);
    arch(northEnd,x,3.56,1.18,.098,.2,true,-.075);
    box(northEnd,sill,x,1.43,-.07,1.26,.09,.18);
  }
  windowAt(northEnd, -1.88, 6.44);
  for (const x of [-0.53, 0.53]) panel(frame, x, 9.24, -0.044, 0.32, 0.62, northEnd);
  for (const x of [-7.3, 7.3]) chimney(opposite, x, 11.63, 6.12);
  pipe(opposite,-12.41,8.37);
  // Rear elbow of 1259791704 is visible along Belostenca.
  const rear = group(opposite,6.5,0,12.28);
  box(rear,ochre,0,3.5,4.7,9.37,9.45,9.4);
  gable(rear,9.37,9.4,8.225,2.68,ochre);
  const returnWall = group(rear,4.69,0,4.7,west);
  for (const x of [-3,0,3]) for (const y of [2.4,6.2]) windowAt(returnWall,x,y);

  // 1259791703 has two gabled wings flanking a recessed court. The south
  // return and brick string course are particularly visible from the hall.
  const court = group(still,-14.76,grade(-45.64),-45.64,west-.041);
  box(court,lime,0,3.32,4.67,13.1,9.56,9.34);
  box(court,plinth,0,-.29,4.67,13.12,2.1,9.42);
  // Only the centre range has a ridge parallel to the street. The two
  // cross roofs continue all the way back along the outside elevations.
  gable(group(court,-9.86,0,4.67,-west),9.34,19.72,8.1,2.61,lime);
  for (const side of [-1,1]) {
    const strand = group(court,side*4.29,0,.1);
    course(strand,4.4,4.74,true);
    windowAt(court,side*5.3,6.22,1.06,1.86,true);
    const x = side*.84;
    windowAt(court,x,4.1,1.17,1.87,true);
    panel(recess,x,1.13,-.09,1.05,1.83,court);
    panel(frame,x,1.08,-.102,.88,1.72,court);
    arch(court,x,2.04,1.14,.11,.235,true,-.12);
    panel(recess,x,7.19,-.043,.39,.59,court);
    arch(court,x,7.46,.44,.17,.145,true,-.08);
    pipe(court,side*2.08,7.96);
    const wing = group(court,side*9.86,0,-4.7);
    box(wing,lime,0,3.36,7.02,6.63,9.54,14.04);
    box(wing,plinth,0,-.345,7.02,6.69,2.21,14.1);
    gable(wing,6.63,14.04,8.13,2.63,lime);
    casements(wing,[0],lime,6.63,true);
    course(wing,6.63,4.74,true);
    course(wing,6.64,7.97);
    // Twin rounded ventilators with a shared red-brick hood.
    for (const dx of [-.45,.45]) {
      panel(recess,dx,8.97,-.058,.328,.6,wing);
      arch(wing,dx,9.24,.55,.249,.235,true,-.079);
    }
    for (const s of [-1,1]) {
      const beam = box(wing,putty,s*1.48,9.14,-.095,3.77,.16,.17);
      beam.rotation.z = -s*Math.atan2(2.63,3.315);
    }
    panel(recess,0,.42,-.19,.751,.298,wing);
    const flank = group(wing,side*3.32,0,7.02,side*west);
    casements(flank,[-5.24,-1.77,1.77,5.24],lime,14.04,true);
    course(flank,14.04,4.74,true);
    box(flank,iron,0,7.879,-.24,14.69,.122,.173);
    pipe(flank,-side*6.81,7.86);

    // Recessed entries face the street under tiled lean-tos. The landings
    // are at the cellar band, with five short stone steps down to the court.
    const doorX = side*5.35;
    panel(recess,doorX,2.17,-.078,1.34,2.92,court);
    panel(frame,doorX,2.04,-.093,1.094,2.5,court);
    panel(smoked,doorX,3.38,-.112,1.09,.348,court);
    if (!light) for (const y of [1.28,2.37]) {
      panel(iron,doorX,y,-.114,.923,.84,court);
      panel(frame,doorX,y,-.127,.824,.733,court);
    }
    for (let j=0;j<5;j++) {
      const top=.8-j*.16;
      box(court,sill,doorX,(top-1.08)/2,-1-j*.325,1.52,top+1.08,.325);
    }
    box(court,sill,doorX,-.14,-.392,1.55,1.88,.8);
    box(court,plinth,side*4.40,-.075,-1.16,.33,2.33,2.31);
    box(court,iron,side*4.4,2.28,-2.14,.132,2.42,.146);
    const canopy=box(court,oldTile,side*5.39,3.826,-1.29,2.738,.147,2.975);
    canopy.rotation.z=side*.324;
    box(court,iron,side*5.39,3.746,-2.753,2.74,.148,.135).rotation.z=side*.324;
    chimney(court,side*5,10.57,4.61);
  }
  chimney(court,.44,10.57,4.61);
  box(court,bronze,2.82,1.29,-.175,.664,.732,.337);

  firstBlock(still,box,light,maps,{ panel,group,hipRoof,gable,chimney,glass,smoked,white,iron,
    frame,lime,plinth,sill,oldTile,putty,render,rose,pipe });

  // Opposite the park, 1259791705–07 and the pale gable at 576214087.
  // Keep the side elevations legible when looking up the curve (151°).
  const corner = block(-11.45, 39.16, west - 0.082, 15.43, 14.89, 8.78, 3.43, render, true);
  const end = group(corner, -7.715, 0, 7.445, -west);
  for (const x of [-2.7, 1.45]) windowAt(end, x, 6.4, 1.16, 1.74);
  box(end, lime, 0, 8.72, -0.085, 15.04, 0.14, 0.22);
  box(corner, lime, 0, 4.88, -0.085, 15.62, 0.15, 0.22);
  for (let i = 0; i < 6; i++) {
    const x = (i - 2.5) * 2.48;
    windowAt(corner, x, 6.81, 1.4, 1.82);
    if (i) windowAt(corner, x, 2.98, 1.38, 1.98);
    else panel(frame, x, 2.42, -0.06, 1.25, 2.82, corner);
  }
  chimney(corner, 2.8, 11.91, 7.56);
  const house = block(-11.18, 54.59, west + 0.035, 8.94, 10.83, 6.24, 3.18, lime);
  for (const x of [-2.22, 2.22]) windowAt(house, x, 4.36, 2.04, 1.36);
  windowAt(house, 0, 7.12, 1.72, 1.28);
  const depot = block(-4.42, 69.85, west + 0.35, 11.88, 10.56, 7.8, 0.68, rose, true);
  for (const x of [-2.78, 0.78]) panel(white, x, 1.74, -0.064, 3.32, 3.59, depot);
  for (const x of [-3.65, 0, 3.65]) windowAt(depot, x, 5.88, 1.64, 1.64);
  box(depot, rose, 1.8, 8.36, 5.2, 2.12, 4.38, 2.24);
  const bend = block(1.47, 77.47, 0.052, 10.34, 13.41, 6.64, 3.08, rose);
  box(bend, lime, 0, 3.42, -0.06, 10.54, 0.18, 0.24);
  for (const x of [-3.23, 0, 3.23]) {
    windowAt(bend, x, 5.11, 1.46, 1.78);
    windowAt(bend, x, 1.35, 1.57, 2.36);
  }
  panel(frame, 0, 7.78, -0.03, 0.62, 0.97, bend);
}

function park(still, plants, box, grade, light, maps, turf, compact, hall, deck, footY, shoulders) {
  function hedge(points,width,height) {
    for (let i=1;i<points.length;i++) {
      const [x,z,base]=points[i-1], [a,c,end]=points[i];
      const level=(grade(z)+base-elevation(x,z)+grade(c)+end-elevation(a,c))/2;
      clipped(plants,[x,z],[a,c],height,{ kind:'privet',width,level });
    }
  }

  // Street View, October 2025: AIqkJ_W4BkydDFXFwSRGBQ (316° and 151°)
  // and 4PmUtlbIpxUwtYYWhJUIew (80°). The hedge sits on a low stone
  // footing opposite the gallery and on a raised grass bank in the park.
  const rock = light ? null : fieldstone(128);
  if (rock) rock.repeat.set(1/3.2,1/1.82);
  const stone = matte(0x968872, rock, [.65,.55,.447]);
  const cap = matte(0xc0b8a6);
  function boundary(points, material, width, height) {
    for (let i = 1; i < points.length; i++) {
      const [x, z, base] = points[i - 1], [u, v, top] = points[i];
      const a = grade(z) + base, b = grade(v) + top;
      const span = Math.hypot(u - x, v - z);
      const wall = box(still, material, (x + u) / 2, (a + b + height) / 2, (z + v) / 2,
        width, height, Math.hypot(span, b - a) + 0.025);
      wall.rotation.set(-Math.atan2(b - a, span), Math.atan2(u - x, v - z), 0, 'YXZ');

    }
  }
  function wall(points, height) {
    boundary(points.map(([x, z]) => [x, z, -0.13]), stone, 0.39, height + 0.13);
    boundary(points.map(([x, z]) => [x, z, height]), cap, 0.46, 0.08);
  }
  wall([[-6.35, -25.7], [-6.35, 11.6], [-8.1, 11.6]], 0.414);
  hedge([[-6.97, -25.4, 0.27], [-6.97, 11, 0.28], [-9.94, 11, 0.28]],1.07,1.1);
  wall([[-8.75, 19.7], [-6.41, 19.7], [-6.24, 25.72]], 0.81);
  wall([[-5.97, 28.7], [-4.02, 46.9]], 1.26);
  wall([[13.02, -44.4], [11.84, -25.5]], 0.62);
  hedge([[14.21, -44.4, 0.38], [13.01, -25.5, 0.38]],1.04,1.31);

  // Follow the wooded edge of Gradski park (OSM 1498761264). Drop the
  // far side back into the lawn so the bank has no open back from above.
  // The pale cheek of the park flight sits in the turf, not above a
  // second pavement. Use its actual rotated toe and crest as the first row.
  const world = (u,y,w) => hall.localToWorld(new Vector3(u,y,w)).toArray();
  const toe=world(-9.28,footY-.035,-4.9);
  const crest=world(-9.28,deck-.08,-1);
  const bank = [[toe,crest]];
  for (const [x,a,z,h] of [[4.99,8.9,3.8,1.87],[4.99,8.34,7.8,1.42],
    [4.99,7.81,11.9,1.18],[5.06,7.39,21,1.02],[6.22,8.82,34.5,1.25],
    [7.89,11.68,48,1.14],[12.69,15.93,58.9,.92],[19.08,21.26,66.6,.07]]) {
    bank.push([[x,grade(z),z],[a,grade(z)+h,z]]);
  }
  ribbon(still,turf,bank);
  const ridge=bank.map(([,a])=>a);
  ribbon(still,turf,ridge.map(([x,y,z],i)=>[[x,y,z],[x+(i<3?7:3.8),grade(z)-.04,z]]));
  const row=ridge.map(([x,y,z])=>[x-.32,z,y-grade(z)-.37]);
  // The clipped hedge turns down the upper steps. Keep its leading
  // edge behind the concrete cheek and bury the roots along the slope.
  row.unshift([7.91,1.48,.96]);
  hedge(row,1.06,1.35);
  for (const [x,z,h] of [[7.92,1.7,.98],[8.46,1.48,1.39],[8.6,2.34,1.47]]) {
    shrub(plants,x,z,1.29,1.22,'box',{level:grade(z)+h-elevation(x,z),depth:1.04,detail:0});
  }
  // Raised landing at the park door. The path descends behind the hedge.
  const path = [[world(-9.12,deck,0),world(-7.5,deck,0)],
    [[12.2,grade(3.35)+1.62,3.35],[13.31,grade(2)+1.62,2]],
    [[18.4,grade(8.57)+.122,8.57],[19.51,grade(7.22)+.122,7.22]],
    [[38.7,grade(25.71)+.122,25.71],[39.81,grade(24.36)+.122,24.36]]];
  ribbon(still,shoulders,path);
  for (const i of [0,1]) ribbon(still,shoulders,path.map(row=>{
    const [x,y,z]=row[i];
    return [[x,y,z],[x,grade(z)-.12,z]];
  }));

  // The tall evergreen by the car park is OSM tree 13725011168.
  // Other crowns are estimates from the panoramas, grouped clear of the
  // street, Belostenca entrance, gallery stairs and the park path.
  for (const [x,z,h] of [[14.2, -44, 16.3], [-15.6, -62.9, 13.7], [-13, 23.8, 12.6],
    [18.8, 27.1, 13.8], [23, 28.7, 11.9], [-8, 49.7, 8.8]]) placeTree(plants,x,z,h,h*(x===14.2?.44:.37),'spruce',compact ? 0 : 1);
  for (const [x,z,h] of [[13.5, 7.6, 12.8], [16, 13, 10.4], [8, 18, 11.5], [16, 20, 8.4],
    [10.3, 34, 13.2], [15.1, 45, 10.6], [-8.4, 24, 7.2], [-8.1, 37, 7.7],
    [-8.45, -19.2, 4.5], [20.4, -43.3, 12.8]]) placeTree(plants,x,z,h,h*.72,'lime',compact ? 0 : 1);
  for (const [x, z, h] of [[30, 37, 11], [38, 45, 8], [27, 56, 12], [51, 56, 11],
    [40, 62, 13], [54, 72, 10], [-31, 30, 11], [-37, 44, 13], [-23, 65, 10],
    [-41, -16, 8], [-31, -8, 9], [-33, -29, 12]]) placeTree(plants,x,z,h,h*.65,'oak',0);
  plants.flush();
}
