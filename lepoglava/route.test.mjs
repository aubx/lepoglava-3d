import test from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Vector3, BufferGeometry, Float32BufferAttribute, Mesh, MeshStandardMaterial, Scene } from 'three';
import { hallPlan, hallWalls } from './src/hall-plan.js';
import { hallStairs } from './src/hall-stairs.js';
import { bendSections, roadEnds, roadPolyline, southBend, belostenca, elevation, localViews, churchStation, drivePoseAt, limitToMap, offsetAt, pavementEdge, roadStation, southStation, startX } from './src/route-data.js';
import { pavingCoordinates, churchParking, buildCorridor, corridorGround, crossings, streetSurface } from './src/corridor.js';
import { worldProfile } from './src/world-profile.js';
import { readFile } from 'node:fs/promises';

test('Temporary rails face outward and leave four metres of asphalt behind them', () => {
  const {x,z,dx,dz,length}=belostenca;
  const ends = [roadPolyline[0],southBend.at(-1),[x+dx*length,z+dz*length]];
  assert.equal(roadEnds.length,ends.length);
  for (const [i,{point:[x,z],dx,dz,span}] of roadEnds.entries()) {
    assert.ok(Math.hypot(x+dx*4-ends[i][0],z+dz*4-ends[i][1])<.001);
    assert.ok(Math.abs(Math.hypot(dx,dz)-1)<1e-6);
    assert.ok(Math.abs(span-(i===2?4.4:6.4))<.1);
  }
  for(const {x,z,dx,dz,station} of bendSections) {
    for(const d of [-3.28,3.28]) {
      const uv = pavingCoordinates(x+dz*d,z-dx*d);
      assert.ok(Math.abs(uv.lateral-d)<.001 && Math.abs(uv.station-station)<.001);
    }
  }
  assert.ok(pavingCoordinates(...ends[2]).station>66);
});

test('Lepoglava uses its own registration and Tour barrier without loading Pregrada roads', async () => {
  const profile = async name=>worldProfile(name,await readFile(new URL('../tour/tools/voznja/'+name,import.meta.url),'utf8'));
  assert.match(await profile('fico.js'),/registration='LP-1399AD'/);
  const roadblocks=await profile('roadblocks.js');
  assert.match(roadblocks,/function buildBarrier/);
  assert.doesNotMatch(roadblocks,/jugExits|mainKostel|plemenscina/);
});

test('The guide and both wheel paths stay in lane through the bends', () => {
  assert.ok(Math.abs(churchStation + 288.16) < .1);
  assert.equal(crossings.at(-1),churchStation);
  for (const sign of [-1,1]) {
    let last;
    for (let s=0; s>=churchStation; s-=.1) {
      const pose=drivePoseAt(s,sign);
      if(last)assert.ok(Math.abs(Math.sin(pose.yaw-last.yaw)) < .01);
      last=pose;
      for(const wheel of [-.58,.58]) {
        const d=wheel-sign*startX;
        const p=offsetAt(s,d);
        assert.ok(Math.abs(roadStation(p.x,p.z).lateral-d)<.005);
        if(s< -24)assert.ok(Math.abs(corridorGround(p.x,p.z).height-p.y-streetSurface.asphalt)<.009);
      }
    }
  }
});

test('Kerbs drop at the zebra crossings and meet the gallery walk', () => {
  const height=(s,d)=>{
    const p=offsetAt(s,d);
    return corridorGround(p.x,p.z).height-p.y;
  };
  for (const side of [-1,1]) {
    for(const s of crossings)assert.ok(height(s,side*3.28)<.04);
    assert.ok(Math.abs(height(-54,side*3.28)-streetSurface.kerb)<.003);
    for(const d of [3.8,4.9,5.9])assert.ok(Math.abs(height(-24,side*d)-streetSurface.paving)<.004);
  }
  for(const s of [-35,-121,-162,-193])assert.ok(height(s,3.28)<.04);
});

test('The banner wall and recessed wing keep their October silhouettes in both approach views', () => {
  // Same station and vertical field of view, looking along the street and across the bays.
  // Reference landmarks in 1024 x 640 images. Allow for the overhang and panorama stitching.
  const camera = new PerspectiveCamera(85.368, 1024/640, .1, 200);
  const position = (x,h,z) => new Vector3(x,h+elevation(x,z),z);
  camera.position.copy(position(1.388,2.891,-28.088));
  for (const [aim,corner,pipe,wing] of [
    [[7.018,1.769,-10.991],381,294,260],
    [[15.058,1.075,-16.378],580,508,482],
  ]) {
    camera.lookAt(position(...aim));
    camera.updateMatrixWorld();
    function screenX([x,z]) {
      const p=new Vector3(x,elevation(hallPlan.x,hallPlan.z)+10.55,z);
      return (1+p.project(camera).x)*512;
    }
    const [,front,turn,elbow,shoulder]=hallWalls.map(screenX);
    assert.ok(Math.abs(front-corner)<5 && Math.abs(turn-pipe)<7, 'Banner face '+[front,turn]);
    assert.ok(Math.abs(shoulder-wing)<10,'Auditorium shoulder '+shoulder);
    assert.ok(elbow>turn && turn>shoulder, 'The return must recede behind the pipe');
  }
});

test('Dom kulture steps match the street view and leave room beside the locker', () => {
  const {foot,front,inner,lower,upper,second,bottom,landing,lockerX,lockerZ,
    lockerWidth,lockerDepth,postX,postZ,postRadius}=hallStairs;
  assert.deepEqual([lower,upper],[12,6]);
  const lockerEdge=lockerZ-lockerDepth/2;
  assert.ok(postX-postRadius>foot && postX+postRadius<lockerX-lockerWidth/2);
  assert.ok(Math.min(postZ-postRadius,lockerEdge)-front>1.95);
  assert.ok(inner-front>3.9 && inner-front<4);
  // Fixed daylight camera. Bounds allow for perspective and uncertainty
  // in the October 2025 panorama, not a change to the original 8+8 split.
  const view=localViews['sv-prilaz'];
  const world=([x,h,z])=>new Vector3(x,elevation(x,z)+h,z);
  const camera=new PerspectiveCamera(view.fov,1024/640,.1,1000);
  camera.position.copy(world(view.at));
  camera.lookAt(world(view.to));
  camera.updateMatrixWorld();
  const yaw=Math.atan2(15.3,.8);
  function near(u,h,w,x,y) {
    const p=new Vector3(u,h,w).applyAxisAngle(new Vector3(0,1,0),yaw)
      .add(world([10.7,0,-8.35])).project(camera);
    const px=512*(1+p.x), py=320*(1-p.y);
    assert.ok(Math.abs(px-x)<12 && Math.abs(py-y)<14, 'Stair landmark at '+px+', '+py);
  }
  near(foot,bottom,front,358,435);
  near(lockerX-lockerWidth/2,bottom,lockerEdge,276,425);
  near(second,landing,inner,337,320);
});

test('Saving mode carries road coordinates across the gallery seam without texture maps', async () => {
  const scene=new Scene(), surfaces={};
  for(const layer of ['carriageway','pavers','grass']){
    const geometry=new BufferGeometry();
    geometry.setAttribute('position',new Float32BufferAttribute([-3.202,-1.057,-24,3.202,-1.057,-24],3));
    const material=new MeshStandardMaterial({vertexColors:true});
    material.userData.layer=layer;
    surfaces[layer]=new Mesh(geometry,material);
  }
  buildCorridor(scene,surfaces,true);
  const road=scene.children.find(o=>o.material===surfaces.carriageway.material);
  const {uv,position}=road.geometry.attributes;
  for(let i=0;i<uv.count;i++) {
    const p=offsetAt(-uv.getY(i),uv.getX(i));
    assert.ok(Math.hypot(position.getX(i)-p.x,position.getZ(i)-p.z)<.0001);
  }
  const near=surfaces.carriageway.geometry.attributes.uv;
  for(const [a,b] of [[0,uv.count-21],[1,uv.count-1]]){
    assert.ok(Math.abs(near.getX(a)-uv.getX(b))<.002);
    assert.equal(near.getY(a),uv.getY(b));
  }
  const source=await readFile(new URL('../tour/tools/voznja/weather-surfaces.js',import.meta.url),'utf8');
  assert.match(worldProfile('weather-surfaces.js',source),/abs\(paneUv\.x\).*1\.72\)-\.58/);
});

test('Static batching keeps the transparent gutter edge and indexed corners', async () => {
  const {batch}=await import('./src/visual-materials.js');
  const {PlaneGeometry,MeshBasicMaterial,Group}=await import('three');
  const material=new MeshBasicMaterial({transparent:true,vertexColors:true});
  const parent=new Group(),scene=new Scene(),geo=new PlaneGeometry();
  const colors=[1,1,1,0,1,1,1,.42,1,1,1,0,1,1,1,.42];
  geo.setAttribute('color',new Float32BufferAttribute(colors,4));
  for(const x of [-3.1,3.1]){
    const mesh=new Mesh(geo,material);
    mesh.position.x=x;
    parent.add(mesh);
  }
  batch(parent,scene);
  const merged=scene.children[0].geometry;
  assert.equal(merged.index.count,12);
  assert.equal(merged.attributes.position.count,8);
  assert.equal(merged.attributes.color.itemSize,4);
  assert.deepEqual(merged.attributes.color.array,new Float32Array([...colors,...colors]));
});

test('Static trim follows a rotated parent and preserves scaled normals', async () => {
  const {batch,staticPart}=await import('./src/visual-materials.js');
  const {BoxGeometry,Group}=await import('three');
  const source=new BoxGeometry(), material=new MeshStandardMaterial();
  function make(useMesh,phone=false) {
    const parent=new Group(), scene=new Scene();
    parent.position.set(1,-2,3);
    parent.rotation.y=1.48;
    for(const x of [-4,3]){
      const part=useMesh?new Mesh(source,material):staticPart(parent,source,material,x,1,2,1.8,.09,.16);
      if(useMesh){
        part.position.set(x,1,2);
        part.scale.set(1.8,.09,.16);
        parent.add(part);
      }
      part.rotation.set(-.19,.31,x*.01,'YXZ');
    }
    batch(parent,scene,false,phone);
    return scene.children[0].geometry.attributes;
  }
  const compact=make(false),reference=make(true),phone=make(false,true);
  assert.deepEqual(phone.position.array,reference.position.array);
  for(const [name,scale] of [['normal',127],['color',255]]){
    assert.equal(phone[name].normalized,true);
    assert.equal(phone[name].array.BYTES_PER_ELEMENT,1);
    for(const [i,v] of reference[name].array.entries())
      assert.ok(Math.abs(phone[name].array[i]/scale-v)<=.501/scale);
  }
  for(const name of ['position','normal','color']) assert.deepEqual(compact[name].array,reference[name].array);
});


test('Manual driving passes the guide endpoints and both sides of the street', () => {
  for(const s of [-7,-38,-61,-100,-144,-186,-232,-270]){
    for(const side of [-1,1]){
      const outer=pavementEdge(s,side);
      for(const d of [3.28,4.16,outer-.16,outer+1,outer+8,outer+22]){
        const {x,z}=offsetAt(s,side*d);
        assert.deepEqual(limitToMap(x,z),{x,z,end:false});
      }
      if(s < -24){
        const {x,z}=offsetAt(s,side*(outer-.35));
        assert.equal(corridorGround(x,z).soft,false);
      }
    }
  }
  for(const [station,extra] of [[churchStation,-4],[southStation,4]]){
    const p=offsetAt(station+extra,1.2);
    assert.deepEqual(limitToMap(p.x,p.z),{x:p.x,z:p.z,end:false});
  }
});

test('The uphill garden stays below the sill and plinth of the bend house', () => {
  for(const u of [-13.42,13.42]){
    for(let depth=0;depth<=11.42;depth+=.5){
      const x=-53.126+u*Math.cos(2.491)-depth*Math.sin(2.491);
      const z=-210.453-u*Math.sin(2.491)-depth*Math.cos(2.491);
      assert.ok(corridorGround(x,z).height<=-6.42);
    }
  }
});

test('Only the edge of mapped terrain limits a clear path, including the inside corner',()=>{
  for(const [x,z,u,v] of [[-90,-25,-90,-27],[-86,2,-81,2],[90,-55,80,-55],[2,113,2,106],[-245,-379,-245,-370]]) {
    const stop=limitToMap(x,z,u,v);
    assert.ok(stop.end);
    assert.ok(Math.hypot(stop.x-u,stop.z-v)<Math.hypot(x-u,z-v));
    assert.equal(limitToMap(u,v,stop.x,stop.z).end,false);
  }
});

test('The intro frames the church, follows the street and glides into the live chase camera',async()=>{
  const { build }=await import('esbuild');
  const { lepoglavaRoutes }=await import('./src/route-profile.mjs');
  const dir=new URL('../tour/tools/voznja/',import.meta.url).pathname;
  const result=await build({entryPoints:[dir+'flight.js'],bundle:true,format:'esm',write:false,plugins:[lepoglavaRoutes(dir)]});
  const {flightCamera,flightLength}=await import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].contents).toString('base64'));
  for(const aspect of [390/844,1,1.6,16/9,2.4]){
    const fly=flightCamera(),eye={x:1.72,y:2.99,z:6.34+Math.max(1.12-aspect,0)*2.1};
    const pitch=aspect<.5?-.018:-.179, fov=Math.max(53,Math.min(79,56.3+(1.6-aspect)*17));
    const frames=Math.round(flightLength*60);
    const at=i=>({...fly(i*flightLength/frames,aspect,eye,0,pitch,fov)});
    let last=at(0);
    const camera=new PerspectiveCamera(last.fov,aspect,.1,500);
    camera.position.set(last.x,last.y,last.z);
    camera.rotation.set(last.pitch,last.yaw,last.roll,'YXZ');
    camera.updateMatrixWorld();
    // Base and cross of the bell tower, in the church's local world grid.
    for(const y of [-11.2,44.1]){
      const point=new Vector3(-63.54,y,-297.08).project(camera);
      assert.ok(Math.abs(point.x)<.5&&Math.abs(point.y)<.94&&Math.abs(point.z)<1,'Tower in opening frame');
    }
    assert.ok(last.z < -240);
    for(let i=1;i<=frames;i++){
      const now=at(i);
      const step=Math.hypot(now.z-last.z,now.x-last.x,now.y-last.y);
      assert.ok(now.z>=last.z-1e-6&&now.y<=last.y+1e-6&&step<.55,'Continuous descent toward the car');
      if(now.z>=-200&&now.z<=-20)assert.ok(Math.abs(roadStation(now.x,now.z).lateral)<7,'Follow the street');
      assert.ok(Math.abs(now.yaw-last.yaw)<.014,'No sudden turns');
      assert.ok(Math.abs(now.roll)<.035&&Math.abs(now.pitch-last.pitch)<.005);
      assert.ok(Math.abs(now.fov-last.fov)<.4);
      if(i===frames)assert.ok(step<.002);
      last=now;
    }
    for(const [axis,value] of Object.entries({...eye,pitch,fov,roll:0,yaw:0}))assert.ok(Math.abs(last[axis]-value)<.00001,axis);
  }
});

test('Paved approaches meet the full bottom tread and run all the way to the parking aisle',async()=>{
  // Load the same local terrain, materials and vegetation as the game.
  const {build}=await import('esbuild');
  const {plugins}=await import('./profile.mjs');
  const result=await build({stdin:{resolveDir:new URL('./src/',import.meta.url).pathname,contents:
    "export {addApproachBuildings} from './approach-buildings.js';export {forecourts,porchGarden} from './frontages.js';"},
    bundle:true,format:'esm',write:false,plugins});
  const {addApproachBuildings,forecourts,porchGarden}=await import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].contents).toString('base64'));
  const {DoubleSide,Raycaster,Vector3}=await import('three');
  const vertices=[],turns=[],buildings=new Scene();
  const access=addApproachBuildings(buildings,{},corridorGround,true,false);
  forecourts({
    face(kind,[a,b,c,d]){
      if(kind==='solid'&&!d)turns.push(...a,...b,...c);
      if(kind==='forecourt')vertices.push(...a,...b,...c,...a,...c,...d);
    },
    quad(){},
  },access);
  const surface=new BufferGeometry();
  surface.setAttribute('position',new Float32BufferAttribute(vertices,3));
  const paving=new Mesh(surface,new MeshStandardMaterial({side:DoubleSide}));
  const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0));
  function paved([x,z]){
    ray.ray.origin.set(x,20,z);
    const y=ray.intersectObject(paving,false)[0]?.point.y;
    assert.ok(Number.isFinite(y),'Paving missing at '+[x,z]);
    return y;
  }
  // Inspect the actual triangulated turf. An analytical ground estimate
  // alone cannot tell whether interpolation covers a path between samples.
  const scene=new Scene(),layers={};
  for(const layer of ['carriageway','pavers','grass']){
    const geometry=new BufferGeometry();
    geometry.setAttribute('position',new Float32BufferAttribute([-3.202,-1.057,-24,3.202,-1.057,-24],3));
    const material=new MeshStandardMaterial({side:DoubleSide});
    material.userData.layer=layer;
    layers[layer]=new Mesh(geometry,material);
  }
  buildCorridor(scene,layers,true);
  const turf=scene.children.filter(m=>m.name.startsWith('grass '));
  assert.ok(turf.length);
  // Probe both sides of the actual walk/bay joint and both wheel paths
  // for every metre. A grade estimate can miss a coarse turf triangle.
  const slabs=scene.children.filter(m=>m.name.startsWith('pavers '));
  for(let s=churchParking.start+.18;s<churchParking.end;s+=.5){
    const edge=pavementEdge(s,-1);
    for(const d of [edge-.035,edge+.035,edge+1,7.85,churchParking.depth-.12]){
      const {x,z,y}=offsetAt(s,-d);
      ray.ray.origin.set(x,20,z);
      const top=ray.intersectObjects(slabs,false)[0]?.point.y;
      const soil=ray.intersectObjects(turf,false)[0]?.point.y;
      assert.ok(top>soil+.002,'Exposed turf at the church parking row '+[s,d,top,soil]);
      assert.ok(Math.abs(top-y-.04)<.024,'Discontinuous parking slab at '+[s,d,top,y]);
      const terrain=corridorGround(x,z);
      assert.equal(terrain.soft,false);
      assert.ok(Math.abs(terrain.height-top)<.02);
    }
  }
  function clearance(point) {
    const top=paved(point);
    const soil=ray.intersectObjects(turf,false)[0]?.point.y;
    assert.ok(top>soil+.012,'Grass above paving or insufficient clearance at '+point+' (paving '+top+', turf '+soil+')');
  }
  // Track both sides and centre of the monastery drive across the
  // transition from the road ribbon onto the coarse hillside grid.
  for(const s of [-247.6,-246,-244.4])for(let d=5.16;d<48;d+=.6) {
    const {x,z}=offsetAt(s,d);
    clearance([x,z]);
    assert.ok(paved([x,z])-corridorGround(x,z).height<.29,'Drive suspended at '+[x,z]);
  }
  for(const at of access.twins) {
    for(let i=0;i<=15;i++)for(const x of [-.94,0,.94])clearance(at(i*.2+.032,x));
  }
  // Clear the entire shrub crown, not just its trunk. Check both landings
  // and the connecting path whose corners join the stair approaches.
  for(const [s,d,,width,kind] of porchGarden){
    const {x,z}=offsetAt(s,d);
    const clear=([px,pz])=>assert.ok(Math.hypot(x-px,z-pz)>width/2+.18,
      kind+' encroaches on a porch approach at '+[px,pz]);
    for(const at of access.twins)for(let i=0;i<=16;i++)
      for(const side of [-1.05,0,1.05])clear(at(i*3.13/16,side));
    for(const k of [1.66,2.4,3.13]){
      const a=access.twins[0](k,1.05),b=access.twins[1](k,-1.05);
      for(let j=0;j<=40;j++)clear(a.map((v,i)=>v+(b[i]-v)*j/40));
    }
  }
  // Check in from both sides of each flight just above the actual grass.
  // A fixed-depth block beneath the landing used to float on the low side.
  const sides=buildings.children.filter(m=>m.name.startsWith('solid '));
  for(const mesh of sides)mesh.material.side=DoubleSide;
  for(const at of access.twins)for(const sign of [-1,1]){
    for(const d of [-1.65,-1.28,-1.02,-.73,-.435,-.145]){
      const [x,z]=at(d,sign*.98), [a,b]=at(d,sign*1.08);
      ray.ray.origin.set(x,20,z);
      const y=ray.intersectObjects(turf,false)[0].point.y;
      const probe=new Raycaster(new Vector3(a,y+.035,b),new Vector3(x-a,0,z-b).normalize(),0,.105);
      const hit=probe.intersectObjects(sides,false)[0];
      assert.ok(hit&&Math.abs(hit.distance-.1)<.002,'Floating riser at '+[x,z]);
    }
  }
  const joins=new BufferGeometry();
  joins.setAttribute('position',new Float32BufferAttribute(turns,3));
  const edging=new Mesh(joins,new MeshStandardMaterial());
  for(const [at,sign] of [[access.twins[0],-1],[access.twins[0],1],[access.twins[1],-1]]){
    const p=at(1.69,sign*1.02);
    const y=paved(p);
    assert.ok(ray.intersectObject(edging,false)[0]?.point.y>y+.015,'Missing inside corner at '+p);
  }
  // Sample the whole seam where the side parking spur meets the aisle.
  for(let i=1;i<49;i++)for(const dx of [-.035,.035]){
    clearance([-7.6+11.7*i/100+dx,-190.9-13.8*i/100]);
  }
  for(const at of [access.entry,...access.side,access.foyer,...access.twins,access.cottage,access.bend,access.inn]) {
    const narrow=[...access.twins,access.cottage,access.bend,access.inn].includes(at);
    const half=narrow ? .86 : 1.55;
    for(const d of [.04,.48,1.12])for(const x of [-half,0,half])paved(at(d,x));
  }
  // Sample both sides as well as the centre. Checking only the stair itself
  // would miss a disconnected path or a path into the side of the steps.
  for(const x of [-.93,0,.93]){
    let last;
    for(let i=0;i<99;i++){
      const y=paved(access.side[1](.05+i*.2,x));
      if(last!=null)assert.ok(Math.abs(y-last)<.08,'Unexpected step in the approach');
      last=y;
    }
  }
  for(const f of access.works)for(const u of [-1.76,0,1.76]){
    const [x,y,z]=f(u,.41,.035);
    assert.ok(Math.abs(paved([x,z])-y)<.03,'Ramp misses the workshop threshold');
    assert.ok(y>corridorGround(x,z).height,'Turf over workshop threshold');
  }
});

test('The guide stops before the stripes while manual driving and the minimap continue',async()=>{
  const {build}=await import('esbuild');
  const {lepoglavaRoutes}=await import('./src/route-profile.mjs');
  const dir=new URL('../tour/tools/voznja/',import.meta.url).pathname;
  const {churchStop,roadStations}=await import('./src/route-data.js');
  const result=await build({stdin:{resolveDir:dir,contents:
    "export {primaryTour} from './tour.js'; export {availableRoads} from './navigation.js';"},
    bundle:true,format:'esm',write:false,plugins:[lepoglavaRoutes(dir)]});
  const {primaryTour,availableRoads}=await import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].contents).toString('base64'));
  const {x,z}=primaryTour.pose(primaryTour.length);
  const {station}=roadStation(x,z);
  assert.ok(Math.abs(station-churchStop)<.01);
  assert.ok(station-crossings.at(-1)>1.49+2.6);
  const base=availableRoads.find(r=>!r.route&&r.points.length>3);
  assert.ok(Math.abs(roadStation(...base.points[0]).station-roadStations[0]-4)<.01);
  assert.deepEqual(base.ends,roadEnds.slice(0,2));
  assert.deepEqual(base.points.at(-1),roadEnds[1].point);
  const branch=availableRoads.find(r=>r.name.includes('Belostenca'));
  assert.deepEqual(branch.ends,[roadEnds[2]]);
  assert.deepEqual(branch.points[0],roadEnds[2].point);
  assert.ok(base.points.at(-1)[1]>80);
  assert.deepEqual(availableRoads.find(r=>r.route).ends,[]);
});

test('Photo links frame the decorated Fićo on the road in the normal game camera', () => {
  const photos=Object.entries(localViews).filter(([id])=>id.startsWith('foto-'));
  assert.equal(photos.length,6);
  for(const [id,shot] of photos){
    const {x,z,yaw}=shot.park??drivePoseAt(shot.z);
    const stage=([x,h,z])=>new Vector3(x,elevation(x,z)+h,z);
    const camera=new PerspectiveCamera(shot.fov,id==='foto-fico'?1.5:1.6,.1,1000);
    camera.position.copy(stage(shot.at));
    camera.lookAt(stage(shot.to));
    camera.updateMatrixWorld();
    // Wheel contacts, bumpers and roof must all stay inside the frame.
    for(const [width,length,h] of [[.62,.99,.02],[.53,1.66,.35],[.48,.88,1.35]]){
      for(const sign of [-1,1])for(const end of [-1,1]){
        const v=new Vector3(width*sign,h,length*end).applyAxisAngle(new Vector3(0,1,0),yaw);
        const point=stage([x+v.x,h+.024,z+v.z]);
        assert.ok(Math.abs(roadStation(point.x,point.z).lateral)<3.26,id+' on asphalt');
        point.project(camera);
        assert.ok(Math.abs(point.x)<.98 && Math.abs(point.y)<.98 && Math.abs(point.z)<1,id+' in frame');
      }
    }
  }
});
