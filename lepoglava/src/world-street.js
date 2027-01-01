import { hallPlan } from './hall-plan.js';
import { hallStairs } from './hall-stairs.js';
import { cameraEdges, footprint, wallContact } from './obstacles.js';
import { frame } from '../../tour/tools/voznja/mesh.js';
import { addRoadEnds } from './road-ends.js';
import { addRidges } from './ridges.js';
import * as T from 'three';
import { leafMaterial } from '../../tour/tools/voznja/foliage.js';
import { contactField, groundIndex } from '../../tour/tools/voznja/contact.js';
import { addChurch } from './church.js';
import { buildCorridor, corridorGround, corridorSeamZ, streetSurface } from './corridor.js';
import { addFrontages } from './frontages.js';
import { staticPart } from './visual-materials.js';
import { addScenery } from './scenery.js';
import { elevation } from './route-data.js';
import { animatePlants } from './vegetation.js';

// The detailed Dom frontage retains the same cross-section at the seam.
const grade = z => elevation(0, z);
const { asphalt, kerb, paving } = streetSurface;

export function groundRotation(x, z, yaw) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  return [Math.atan((elevation(x-s,z-c) - elevation(x+s,z+c)) * .5), yaw,
    Math.atan((elevation(x+c,z-s) - elevation(x-c,z+s)) * .5), 'YXZ'];
}

function ground(x, z) {
  if (z < corridorSeamZ) return corridorGround(x, z);
  const side = Math.abs(x), junction = x < 0 && z > 12.75 && z < 19;
  const walk = x < 0 ? 6.11 : z < .08 ? 6.58 : z < .88 ? 5.36 : 5;
  let height = 0;
  if (side < 3.202) height = asphalt;
  else if (junction && side < 5.93) height = .022;
  else if (side < 3.368) height = kerb;
  else if (side < walk) height = paving;
  return { height:grade(z) + height, soft:height === 0 };
}

// Only the dimensions and transform vary. The static batch reads the
// same indexed corners for every lintel, sill and railing.
const unitBox = new T.BoxGeometry();
function sceneryBoxes(contact) {
  return (parent, material, x, y, z, width, height, depth) => {
    // The Dom, its wings and the first block use ground-level boxes for
    // foundations. Take their actual nested frames before the static batch
    // discards them. Eaves, upper floors, road strips and lintels stay clear.
    if (y-height/2 < 0 && height >= 3 && width >= 2 && depth >= .5) {
      parent.updateWorldMatrix(true,false);
      const m = parent.matrixWorld.elements;
      const at = frame(m[12],0,m[14],Math.atan2(m[8],m[0]));
      footprint(contact,at,x,z,width,depth);
    }
    return staticPart(parent,unitBox,material,x,y,z,width,height,depth);
  };
}

function strip(parent, material, x, width, from, to, clearance = 0) {
  const rise = grade(to) - grade(from);
  const mesh = new T.Mesh(new T.PlaneGeometry(width, Math.hypot(to - from, rise)), material);
  mesh.rotation.x = -Math.PI / 2 - Math.atan2(rise, to - from);
  mesh.position.set(x, (grade(from) + grade(to)) / 2 + clearance, (from + to) / 2);
  // Preserve distinct weather receivers when saving mode batches by finish
  // with no diffuse images. The tarmac is smoother than either verge.
  if (!clearance) {
    material.roughness = 1;
    material.userData.layer = 'grass';
  } else if (clearance === asphalt) {
    material.roughness = .82;
    material.userData.layer = 'carriageway';
  } else if (clearance === paving) {
    material.roughness = .88;
    material.userData.layer = 'pavers';
  }
  parent.add(mesh);
  return mesh;
}

function streetContact() {
  const contact = contactField();
  contact.ground = ground;
  // The roadside guard ends at the stair apron. Preserve the open
  // pavement and the gap between the stone walls at Belostenca.
  contact.line(3.47,-20.4,3.47,-6.9);
  contact.post(-5.85,-.91,.05);
  const hall = frame(hallPlan.x,0,hallPlan.z,hallPlan.rotation);
  wallContact(contact,hall,hallPlan.turn,hallPlan.elbow);
  wallContact(contact,hall,hallPlan.park,hallPlan.heel);
  const {start,foot,front,depth,second,landingWidth,lockerX,lockerZ,postX,postZ,
    lockerWidth,lockerDepth,postRadius}=hallStairs;
  const rampEdge=second-landingWidth;
  // Only solid edges block a vehicle. Leave the far end of the ramp
  // approach open to the yard and keep the bank beside the steps drivable.
  for(const [a,b] of [[[rampEdge,-.1],[rampEdge,6.11]],[[rampEdge,6.11],[12.05,11.58]],
    [[7.56,6.52],[10.24,12.41]],[[10.24,12.41],[10.24,14.4]],
    [[foot,-.1],[20.3,-.1]]]) wallContact(contact,hall,a,b,false);
  footprint(contact,hall,(start+foot)/2,front+depth/2,foot-start,depth);
  footprint(contact,hall,-8.415,-2.45,1.83,4.9);
  footprint(contact,hall,lockerX,lockerZ,lockerWidth,lockerDepth);
  const [px,,pz]=hall(postX,0,postZ);
  contact.post(px,pz,postRadius);
  contact.post(6.04,6.68,.088);

  // Exposed masonry under the hedges (scenery.js, park). Both faces
  // matter when the player approaches through the garden.
  for (const [x,z,u,v] of [
    [-6.35,-25.7,-6.35,11.6],[-6.35,11.6,-8.1,11.6],
    [-8.75,19.7,-6.41,19.7],[-6.41,19.7,-6.24,25.72],
    [-5.97,28.7,-4.02,46.9],[13.02,-44.4,11.84,-25.5],
  ]) {
    const at = frame((x+u)/2,0,(z+v)/2,Math.atan2(u-x,v-z));
    footprint(contact,at,0,0,.39,Math.hypot(u-x,v-z));
  }
  // Trunks only. Keep the low garden planting and overhanging crowns clear.
  for (const [x,z] of [
    [14.2,-44],[-15.6,-62.9],[-13,23.8],[18.8,27.1],[23,28.7],[-8,49.7],
    [13.5,7.6],[16,13],[8,18],[16,20],[10.3,34],[15.1,45],[-8.4,24],[-8.1,37],
    [-8.45,-19.2],[20.4,-43.3],[30,37],[38,45],[27,56],[51,56],[40,62],
    [54,72],[-31,30],[-37,44],[-23,65],[-41,-16],[-31,-8],[-33,-29],
  ]) contact.post(x,z,.19);
  return contact;
}

// A local strand along the gallery terrace takes the place of the display in
// Pregrada's square. It is built only when the Christmas setting is selected.
export function createChristmas(scene) {
  const points = [];
  for (let i = 0; i <= 96; i++) {
    const t = i / 96;
    points.push(5.37 + .79 * t, grade(-8.35) + 3.71 - .23 * Math.abs(Math.sin(6*Math.PI*t)), -1.11 - 15*t);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(points, 3));
  const bulbs = new T.PointsMaterial({ color:0xffcc79, size:.115, transparent:true,
    depthWrite:false, blending:T.AdditiveBlending, toneMapped:false });
  const root = new T.Points(geometry, bulbs);
  root.name = 'Božićne lampice na terasi';
  scene.add(root);
  return {
    root,
    show(enabled) { root.visible = enabled; },
    update(time, night) { bulbs.opacity = .32 + .65 * night; },
  };
}

export async function buildStreet(scene, compact, light, maps, pause) {
  const contact=streetContact();
  addScenery(scene, sceneryBoxes(contact), strip, grade, light, maps, compact || light);
  // Tour tests ground and glass by material identity. Resolve the merged
  // materials once, before it predicts programs or releases source arrays.
  const m = { compact, leaves:leafMaterial() };
  const surfaces = {};
  scene.traverse(mesh => {
    if (!mesh.isMesh) return;
    mesh.geometry.userData.batch = true;
    const mat = mesh.material;
    const layer = mat.userData.layer;
    if (layer) {
      m[layer] = mat;
      surfaces[layer] = mesh;
      mesh.name = layer + ' Lepoglava';
    } else if (mat.isMeshStandardMaterial && mat.map) {
      if (mat.map === maps.clay_roof_tiles_02 || mat.map === maps.white_plaster_02) {
        const kind = mat.map === maps.clay_roof_tiles_02 ? 'tiles' : 'plaster';
        m[kind] = mat;
        mat.userData.patina = true;
        mesh.name = kind + ' Lepoglava';
      } else if (mat.roughness === .28) {
        m.glass = mat;
        mesh.name = 'glass Lepoglava';
      }
    }
  });
  if(pause)await pause();
  buildCorridor(scene, surfaces, light);
  addRidges(scene,maps.white_plaster_02);
  // Only building envelopes occlude the chase camera. Exclude steps,
  // short walls, posts, parking spaces and the hedge bank.
  cameraEdges.length=0;
  contact.cameraEdge=(...edge)=>cameraEdges.push(edge);
  addFrontages(scene, maps, ground, compact, !light, contact);
  if(pause)await pause();
  addChurch(scene, maps, ground, compact || light, light, contact);
  delete contact.cameraEdge;
  // Contact follows the actual triangles, including parking bays, courtyards
  // and grass beyond the road. Build before the renderer releases the meshes.
  contact.ground=groundIndex(scene);
  addRoadEnds(scene,contact,compact || light);
  // Compact light pools at the entrance and along the walk. No per-lamp
  // shadow map or per-fragment light loop is needed.
  const lamps = [[5.47,-12.35],[5.29,-3.6],[-10.75,-7]].map(([x,z]) => ({
    type:'led', x, y:grade(z) + 2.23, z, radius:12, power:.82,
  }));
  return { m, animateTrees:animatePlants, lamps, contact };
}
