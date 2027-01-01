import { decorateFico } from './lace.js';
import * as T from 'three';
import { installAir } from '../../tour/tools/voznja/air.js';
import { createAmbulanceModel } from '../../tour/tools/voznja/ambulance-model.js';
import { setTown, startPlace } from '../../tour/tools/voznja/areas.js';
import { atmosphere } from '../../tour/tools/voznja/atmosphere.js';
import { createCutaway } from '../../tour/tools/voznja/cutaway.js';
import { createDamage } from '../../tour/tools/voznja/damage.js';
import { createEngineSmoke, exhaustLevel } from '../../tour/tools/voznja/engine-smoke.js';
import { createFerguson, engineTop, stack } from '../../tour/tools/voznja/ferguson.js';
import { createFico } from '../../tour/tools/voznja/fico.js';
import { createLean, phoneVertices } from '../../tour/tools/voznja/lean.js';
import { joinBatches } from '../../tour/tools/voznja/mesh.js';
import { forgetTexels } from '../../tour/tools/voznja/texture-noise.js';
import { loadSky } from '../../tour/tools/voznja/materials.js';
import { createPatrolCar } from '../../tour/tools/voznja/police-car.js';
import { shaderLinks } from '../../tour/tools/voznja/shader-links.js';
import { portableSky } from '../../tour/tools/voznja/skylight.js';
import { runningGear } from '../../tour/tools/voznja/suspension.js';
import { createTracks } from '../../tour/tools/voznja/tyre-tracks.js';
import { createTyreSpray } from '../../tour/tools/voznja/tyre-spray.js';
import { vehicleShade, reflectSquare, squareFilter } from '../../tour/tools/voznja/vehicle-light.js';
import { townDetail } from '../../tour/tools/voznja/visibility.js';
import { addFleet, loadFleet } from './fleet.js';
import { preparePlants } from './vegetation.js';
import { surfaceMaps } from './visual-materials.js';
import { buildStreet, createChristmas } from './world-street.js';
export { groundRotation } from './world-street.js';

// The chooser can fetch these before the graphics profile is known. Decode
// the local finishes and fleet after main.js has selected a graphics profile.
export function loadWorldAssets() {
  return { ready:Promise.all([loadSky(), portableSky().catch(() => null)]) };
}

// Keep the full fade inside the cached projection even just before it moves.
// The last two metres leave room for the filter and rounding to whole texels.
const shadowNear = 28, shadowEnd = 54, shadowTravel = 24;
const shadowHalf = shadowEnd + shadowTravel + 2;

function installShadowFade() {
  // Use the existing view-space position in Three's lighting chunk so leaves,
  // parked cars and weathered surfaces share the same falloff. Skip distant
  // PCF samples entirely. The moving vehicle's contact mask is independent.
  const chunk = T.ShaderChunk.lights_fragment_begin;
  const sample = 'directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap';
  const faded = `directionalLightShadow.shadowIntensity *= 1.0 - smoothstep(
    ${shadowNear ** 2}.0, ${shadowEnd ** 2}.0, dot(geometryPosition, geometryPosition));
    directLight.color *= ( directLight.visible && receiveShadow && directionalLightShadow.shadowIntensity > 0.0 ) ? getShadow( directionalShadowMap`;
  if (chunk.includes(faded)) return;
  if (!chunk.includes(sample)) throw new Error('Lepoglava: review directional shadow sampling');
  T.ShaderChunk.lights_fragment_begin = chunk.replace(sample, faded);
}

function followSunShadow(renderer, sun) {
  const target = sun.target.position;
  const texel = 2 * shadowHalf / sun.shadow.mapSize.x;
  const right = new T.Vector3(), up = new T.Vector3();
  function snap(axis) {
    const distance = target.dot(axis);
    target.addScaledVector(axis, Math.round(distance / texel) * texel - distance);
  }
  return eye => {
    if (sun.intensity <= 0 || (!renderer.shadowMap.needsUpdate &&
        eye.distanceToSquared(target) <= shadowTravel ** 2)) return;
    // Translate both ends of the same sun ray. Snap in the light's plane,
    // not world X/Z, so a refresh keeps the old samples in the overlap.
    sun.position.sub(target);
    right.crossVectors(sun.shadow.camera.up, sun.position).normalize();
    up.crossVectors(sun.position, right).normalize();
    target.copy(eye);
    snap(right);
    snap(up);
    sun.position.add(target);
    renderer.shadowMap.needsUpdate = true;
  };
}

function lightScene(renderer, scene, sky, environment, shadowLimit, compact, phone) {
  installAir(renderer, compact);
  renderer.toneMappingExposure = .966;
  Object.assign(renderer.shadowMap, {
    enabled:shadowLimit > 0, type:T.PCFShadowMap, autoUpdate:false, needsUpdate:true,
  });
  scene.background = sky;
  scene.environment = environment;
  scene.backgroundIntensity = 1.94;
  scene.environmentIntensity = .299;
  scene.environmentRotation.y = scene.backgroundRotation.y = -.468;
  scene.fog = new T.FogExp2(0xb3c6d9, .00162);
  const sun = new T.DirectionalLight(0xfff0de, 4.43);
  sun.position.set(208,287,145);
  sun.castShadow = renderer.shadowMap.enabled;
  if (sun.castShadow) {
    installShadowFade();
    const extent = Math.min(renderer.capabilities.maxTextureSize, shadowLimit);
    sun.shadow.mapSize.set(extent, extent);
    // Tour's iOS shadow target keeps one colour byte and two depth bytes.
    if (phone) {
      const map = sun.shadow.map = new T.WebGLRenderTarget(extent, extent, {format:T.RedFormat});
      const depth = map.depthTexture = new T.DepthTexture(extent, extent, T.UnsignedShortType);
      depth.name = sun.name + '.shadowMap';
      depth.format = T.DepthFormat;
      depth.compareFunction = renderer.state.buffers.depth.getReversed() ? T.GreaterEqualCompare : T.LessEqualCompare;
      depth.minFilter = depth.magFilter = T.LinearFilter;
    }
  }
  // Retain the 335 m sun distance, depth precision and texture budget.
  Object.assign(sun.shadow.camera, {near:245, far:425,
    left:-shadowHalf, right:shadowHalf, top:shadowHalf, bottom:-shadowHalf});
  sun.shadow.camera.updateProjectionMatrix();
  Object.assign(sun.shadow, {bias:-.000074, normalBias:.018, radius:compact ? .94 : 1.15, intensity:.86});
  scene.add(sun, sun.target, new T.HemisphereLight(0xcfe8ff,0xd7b88d,.93));
  return sun;
}

const nextFrame = () => new Promise(resolve => {
  requestAnimationFrame(resolve);
  if (!document.hidden) setTimeout(resolve, 50);
});

export async function makeWorld(renderer, compact, report, assets = loadWorldAssets(),
    shadowLimit = compact ? 1024 : 2048, ahead = !compact, finish = null, phone = false) {
  phoneVertices(phone);
  renderer.localClippingEnabled = true;
  const scene = new T.Scene();
  setTown(scene);
  const light = shadowLimit === 0;
  const portable = compact || !renderer.extensions.has('EXT_color_buffer_float');
  if (!ahead) await assets.ready;
  const loaded = Promise.all([assets.ready, surfaceMaps(light), phone ? null : loadFleet(compact, light)]);

  report(.24);
  await preparePlants(compact || light);
  const [[sky, environment], maps, earlyFleet] = await loaded;
  if (phone) {
    // The full-resolution dome is immutable. Upload once before allocating
    // building meshes and free the 4 MiB half-float staging array on success.
    // Tour rebuilds the scene from the original assets after context loss.
    sky.userData.once=true;
    const onUpdate=sky.onUpdate;
    sky.onUpdate=texture=>{
      sky.onUpdate=onUpdate;
      onUpdate?.(texture);
      const {width,height,data}=texture.image;
      texture.source.data={width,height};
      data?.buffer.transfer?.(0);
    };
    renderer.initTexture(sky);
  }
  const sun = lightScene(renderer, scene, sky, environment ?? (portable ? null : sky), shadowLimit, compact, phone);
  const followShadow = sun.castShadow ? followSunShadow(renderer, sun) : null;
  const filter = ahead && !compact ? squareFilter(renderer) : undefined;
  if (ahead) finish?.link?.();
  report(.56);
  await nextFrame();

  const {m, animateTrees, lamps, contact} = await buildStreet(scene, compact, light, maps, compact ? nextFrame : null);
  // Finish Tour's build phase before uploading the town. Its reusable
  // geometry pieces and texture lookup tables are startup-only.
  await joinBatches(scene);
  forgetTexels();
  // The street never reads a vehicle while generating its terrain.
  // Finish the temporary batches before allocating both vehicle models.
  if(compact)await nextFrame();
  // On iOS send the finished static meshes and release their source
  // buffers before constructing the vehicle meshes. The list is consumed
  // later, when the drive freezes static rows and keeps the car movable.
  const keep=[];
  const lean = createLean(renderer, scene, {
    compact, keep, own:phone,
    squeeze:phone && new URLSearchParams(location.search).get('teksture') !== 'pune',
  });
  const detail = townDetail(scene, compact, !!lean.approach);
  async function sendPortions(rest, last) {
    while (lean.send(undefined, undefined, last)) {
      const pending = lean.wait(last);
      if (pending) await pending;
      else await rest();
    }
  }
  report(.7);
  await nextFrame();
  if (phone) {
    const finished = scene.children.filter(o => o.geometry?.userData.batch);
    lean.portion(finished, () => false, () => {});
    await sendPortions(nextFrame, false);
  }

  // On phones decode the parked vehicles only after releasing the town
  // buffers. Avoid overlapping GLB staging arrays with the terrain build.
  const models = earlyFleet ?? await loadFleet(compact, light);
  // The actual Tour vehicles share their root, finishes and wheel stations.
  // Swapping models must also transfer the cockpit and smoke to the new one.
  const car = createFico(compact);
  decorateFico(car.finish, compact || light);
  keep.push(car.root);
  const ficoParts = car.root.children.slice(), ficoEye = car.eye.clone();
  const tractor = createFerguson(compact, car.materials);
  tractor.root.visible = false;
  car.root.add(tractor.root);
  car.root.traverse(object => {
    if (!object.isMesh) return;
    object.castShadow = false;
    object.receiveShadow = !light;
  });
  const rescue = ahead ? {police:createPatrolCar(), ambulance:createAmbulanceModel()} : null;
  const linkHome = phone ? startPlace() : null;
  const links = ahead ? shaderLinks(renderer, scene, m, compact, car, Object.values(rescue).map(v => v.root), linkHome) : null;
  links?.start();
  const fleet = addFleet(scene, sun, contact, models);
  // Weather attaches the moving silhouette and contact shading to the
  // pavement itself. Neither vehicle participates in the static shadow pass.
  const shade = vehicleShade(renderer, car, sun, compact, tractor.root);
  const air = atmosphere({scene,renderer,sky,sun,animateTrees,lamps,createChristmas,compact,m,car,contact,shade,detail});
  if (!compact) {
    await links?.finish(shade.link);
    reflectSquare(renderer, scene, car, compact, filter);
  }
  air.configureCar();
  const damage = createDamage(car);
  const tracks = createTracks(scene, contact.ground, compact);
  const spray = createTyreSpray(scene, contact.ground, compact);
  const smoke = createEngineSmoke(scene, car.root, compact);
  const rearLid = smoke.vent.clone();
  const exhaust = createEngineSmoke(scene, car.root, compact, Math.random,
    {vent:stack,level:exhaustLevel,spread:.05,puff:.5,jet:2.1,name:'Dim ispuha'});
  const engineTopAt = new T.Vector3(...engineTop);
  let farming = false;
  contact.damage = (x,z,v) => {
    if (!farming && damage.hit(x,z,v)) shade.invalidate();
  };
  scene.add(car.root);
  function impactModels() {
    const models = new T.Group();
    damage.prepare(models);
    models.add(new T.Points(smoke.mesh.geometry, smoke.mesh.material));
    return models;
  }
  const cutaway = finish && createCutaway(renderer, scene, finish);
  const tiered = Boolean(links && linkHome);
  if (links) {
    const dents = impactModels();
    if (compact) await links.finish(shade.link, [dents]);
    if (!tiered) links.release(dents);
  }
  let linkRest = null, leanPending = false, leanEnabled = false;
  report(.92);
  await nextFrame();

  function update(p, time, mode) {
    const {x,z,yaw} = p;
    const {height:ground,pitch,bank,wheels,contact:support} = runningGear(p, contact.ground);
    car.root.position.set(x, ground + .011 - .045 * (p.bog || 0), z);
    car.root.rotation.set(pitch, yaw, bank, 'YXZ');
    car.root.visible = mode !== 'road';
    const swapped = p.vehicle === 'tractor';
    if (swapped !== farming) {
      farming = swapped;
      for (const part of ficoParts) part.visible = !farming;
      tractor.root.visible = farming;
      car.eye.copy(farming ? tractor.eye : ficoEye);
      smoke.vent.copy(farming ? engineTopAt : rearLid);
      smoke.clear();
      exhaust.clear();
      shade.select(farming);
      car.root.updateMatrixWorld(true);
      if (farming) exhaust.burst(compact ? 9 : 14);
    }
    if (!farming) {
      car.exterior.visible = mode !== 'cockpit';
      car.interior.visible = mode === 'cockpit';
    }
    car.update({...p,time,wheels});
    const rearMud = tracks.update(p,time);
    if (farming) tractor.update({...p,time,wheels,tyreMud:tracks.tyreMud,load:exhaustLevel(p),running:(p.health ?? 100) > 0});
    air.update(p, ground, time);
    shade.update(p, support, car.root.visible);
    spray.update(p, time, rearMud);
    smoke.update(p, time);
    exhaust.update(p, time);
  }
  function releaseStatic() {
    if (!leanPending) return;
    leanPending = false;
    lean();
  }
  function prepare(camera, temporary = false) {
    if (!temporary) followShadow?.(camera.position);
    detail(camera);
    fleet.updateLOD(camera);
    const pending = lean.approach?.(temporary);
    releaseStatic();
    return pending;
  }
  return {
    scene, air, car, rescue, cutaway, prepare, update, contact, impactModels,
    setDetail:detail.setScale, streaming:!!lean.approach, patrolLight:air.patrolLight,
    finishes:{fico:car.finish, tractor:tractor.materials.paint},
    // No Pregrada café or folk-costume viewpoint on this segment.
    waitress:{walking:false, present:false, line:0, update() {}},
    async setPeople() { return false; },
    get night() { return air.night; },
    weather(w) {
      air.set(w);
      tracks.set(w);
      spray.set(w);
      smoke.set(w);
      exhaust.set(w);
      leanPending = leanEnabled;
    },
    releaseSources() { leanEnabled = leanPending = true; },
    async sendStatic(pause) {
      releaseStatic();
      await sendPortions(pause, true);
    },
    async linkViews(views) {
      if (!tiered) return;
      for (const view of views) {
        const camera = view();
        await prepare(camera);
        links.see(camera);
        await links.settle();
      }
      links.near();
      await links.settle();
      links.release();
      linkRest = links.rest();
    },
    linkNext(x,z,now) { linkRest?.(x,z,now); },
    get damaged() { return damage.damaged; },
    repair() { damage.repair(); smoke.clear(); shade.invalidate(); },
  };
}
