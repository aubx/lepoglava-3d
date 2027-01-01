import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const variants = new Set(['main', 'camera', 'driving', 'flight', 'navigation', 'tour']);
const siteReaders = new Set([...variants, 'suspension', 'swimming']);
const dryReaders = new Set(['contact', 'cutaway', 'swimming', 'tyre-spray']);

// Deliberately fail the profile build after a conflicting upstream edit.
// These boundaries replace place data and wording, leaving the engine intact.
function change(code, before, after) {
  if (!code.includes(before)) throw Error(`Missing Tour profile marker: ${before}`);
  return code.replace(before, () => after);
}
function section(code, begin, end, replacement = '') {
  const a = code.indexOf(begin);
  const b = code.indexOf(end, a + begin.length);
  if (a < 0 || b < 0) throw Error(`Missing Tour profile section: ${begin}`);
  return code.slice(0, a) + replacement + code.slice(b);
}

function driving(code) {
  code = section(code, 'import {jugMainAt', 'import {clamp',
    "import {drivePoseAt,limitToMap,streetLabel} from 'lepoglava:route';\n");
  code = change(code, "import {startZ,briskPace,topSpeed,turboSpeed,primaryTour,schoolTour,centreTour} from './tour.js';\nimport {southernTour} from './panorama.js';",
    "import {startZ,briskPace,topSpeed,turboSpeed,primaryTour,centreTour} from './tour.js';");
  code = change(code, "import {bankDistance,islandDistance} from './gorica-shore.js';\n", '');
  code = section(code, 'export function mainPose(', 'export function parkingPose(',
    'export function mainPose(station=startZ,sign=-1){return drivePoseAt(station,sign);}\n');
  code = change(code, 'export function parkingPose(z=startZ,sign=1){', 'export function parkingPose(z=startZ,sign=-1){');
  // The Vinagora gate uses a different body clearance and stair grade.
  code = change(code, 'p.contact?.hit(x,z,yaw,farming(p)?0:gateClearance(x,z))',
    'p.contact?.hit(x,z,yaw)');
  code = section(code, '    // The stone court bridges', '      nearLake(p)?wheelGrade',
    '    const slope=p.suspension?clamp(wheelGrade(p,axle),-.177,.177):');
  code = change(code,'if(side!==p.steered)p.picking=!!side&&pickWay(p,side);','p.picking=false;');
  code = section(code, 'export function streetName(p)', 'function speedTowards',
    'export function streetName(){return streetLabel;}\n\n');
  code = section(code, '  const guide=selected??', '  Object.assign(p,parkingPose(),guide.pose(distance)',
    '  const guide=selected??primaryTour,distance=0;\n');
  code = change(code, '  const x=p.x-Math.sin(mid)*travel+Math.cos(yaw)*lateral;\n  const z=p.z-Math.cos(mid)*travel-Math.sin(yaw)*lateral;',
    `  const {x,z,end:limited}=limitToMap(
    p.x-Math.sin(mid)*travel+Math.cos(yaw)*lateral,
    p.z-Math.cos(mid)*travel-Math.sin(yaw)*lateral,p.x,p.z);
  const entering=limited&&!p.atRouteLimit;
  p.atRouteLimit=limited;
  if(limited){p.speed=p.lateralSpeed=0;p.brake=1;}`);
  code = change(code, '  p.x=x;p.z=z;p.yaw=radians(yaw);p.distance+=travel;\n  return event;',
    "  p.x=x;p.z=z;p.yaw=radians(yaw);p.distance+=limited?0:travel;\n  return entering?'route-limit':event;");
  return code;
}

function tour(code) {
  code = section(code, 'import {clamp', '// A pace of 1',
    "import {clamp,mix} from './site.js';\nimport {startZ,churchStop,southStation,startX,routePoints} from 'lepoglava:route';\nexport {startZ};\nconst gajevaSignalStage=()=>0;\n");
  code = change(code, 'const home=[roadX(startZ)-1.72*Math.hypot(1,(roadX(startZ+2.6)-roadX(startZ-2.6))/5.2),startZ];\n', '');
  code = section(code, '// In the roundabout', '// A brisk drive');
  code = section(code, 'function centrePlan(', 'export function createPath(');
  const marker = code.indexOf('function buildTour(');
  if (marker < 0) throw Error('Missing Tour route constructor');
  return code.slice(0, marker) + `export function routeFrom(station=startZ,towardsChurch=true){
  const end=towardsChurch?churchStop:southStation;
  const from=clamp(station,churchStop,southStation);
  if(Math.abs(end-from)<.15)return routeFrom(from,!towardsChurch);
  const path=createPath(routePoints(from,end,towardsChurch?startX:-startX));
  return {...path,panorama:true,arrival:towardsChurch?'crkva':null,speed(p){
    return Math.min(cruisePace(8.3,p.pace??1),Math.sqrt(4.12*Math.max(0,path.length-p.distance)));
  }};
}
export const primaryTour=routeFrom();
export const schoolTour=primaryTour,centreTour=primaryTour;
export const {length:tourLength,pose:tourPose,speed:tourSpeed,station}=primaryTour;
`;
}

function camera(code) {
  code = section(code, 'import {southernViews}', 'import {flightCamera',
    "import {localViews,localWalls,cameraEdges} from 'lepoglava:route';\n");
  code = change(code, "import {footprints} from './footprints.js';\n", '');
  code = change(code, "import {horizonFar} from './horizon.js';", 'const horizonFar=3200;');
  code = section(code, 'export const views={', 'export function viewPose', 'export const views=localViews;\n\n');
  code = section(code, 'function squareView(', '// Clip the chase arm', `function pose(id,aspect){
  const {at,to,fov,width}=views[id];
  const dx=to[0]-at[0],dz=to[2]-at[2];
  const dy=to[1]+elevation(to[0],to[2])-at[1]-elevation(at[0],at[2]);
  return {at,yaw:Math.atan2(-dx,-dz),pitch:Math.atan2(dy,Math.hypot(dx,dz)),
    fov:clamp(Math.max(fov,byWidth(width,aspect)),fov,108)};
}

`);
  code = change(code, "    const intro=state.spot==='square'&&camera.aspect>=1.12;", "    const intro=['polaziste','square'].includes(state.spot)&&camera.aspect>=1.12;");
  // The shared camera module normally indexes static rings at import time.
  // Local building envelopes become available when the street is built.
  code = section(code,'const rings=footprints.concat(', '  const x=sin(yaw),z=cos(yaw),full=arm;', `let wallCells,walls,indexed=-1;
function indexWalls(){
  const edges=localWalls.flatMap(ring=>ring.map((p,i)=>[...p,...ring[(i+1)%ring.length]])).concat(cameraEdges);
  walls=new Float64Array(edges.length*4);
  const spans=new Int32Array(walls.length);
  for(const [i,edge] of edges.entries()){
    const [x,z,a,b]=edge;
    walls.set(edge,i*4);
    spans.set([cell(Math.min(x,a)-9),cell(Math.max(x,a)+9),cell(Math.min(z,b)-9),cell(Math.max(z,b)+9)],i*4);
  }
  wallCells=new TileTable(spans);
  indexed=cameraEdges.length;
}
export function armLength(p,yaw,arm){
  if(indexed!==cameraEdges.length)indexWalls();
`);
  code = section(code, '      const through=churchChase(', '    }else {\n      const cockpit=mode');
  code = section(code, "    if(spot==='nosnja'){", '      const elevationAngle=', "    if(spot==='fico'){\n");
  return code;
}

function flight(code) {
  code = "import {localFlight as keys,localFlightLength as flightLength} from 'lepoglava:route';\nexport {flightLength};\n" + code;
  return section(code, '// Times and absolute positions', 'export function flightCamera');
}

function navigation(code) {
  code = section(code, 'import {hallRoad,eastKostel}', 'const width=',
    "import {startZ,churchStop,southStation,southBend,roadEnds,belostenca,roadStations,roadHalfWidth,streetLabel,localWalls,localPark,centreAt,drivePoseAt,roadStation,routePoints} from 'lepoglava:route';\nimport {routeFrom} from './tour.js';\n\n");
  code = section(code, 'const barriers=', 'function bounds(', `export const availableRoads=[
  {name:streetLabel,points:[...routePoints(roadStations[0]+4,19),...southBend.slice(1,-1),roadEnds[1].point],width:roadHalfWidth,ends:roadEnds.slice(0,2)},
  {name:'Ulica Ivana Belostenca',points:[roadEnds[2].point,[belostenca.x,belostenca.z],[0,belostenca.z]],width:belostenca.width/2,ends:[roadEnds[2]]},
  {name:streetLabel,points:routePoints(churchStop,southStation),width:roadHalfWidth,route:true,ends:[]},
];

`);
  code = change(code, 'const followScale=height/550;', 'const followScale=height/95;');
  code = section(code, 'const greens=', 'function compass(');
  code = change(code, '  ctx.beginPath();ctx.moveTo(116.5,6.6);ctx.lineTo(119,11);ctx.lineTo(114,11);ctx.fill();',
    `  ctx.save();ctx.translate(116.5,11);ctx.rotate(.74);
  ctx.beginPath();ctx.moveTo(0,-4.4);ctx.lineTo(2.5,0);ctx.lineTo(-2.5,0);ctx.fill();ctx.restore();`);
  code = section(code, '// Each destination picks', '// Labels are real buttons', `export const destinations=[
  {id:'dom-kulture',label:'Dom kulture',station:startZ,pose:drivePoseAt(startZ),left:74,top:84},
  {id:'crkva',label:'Crkva i samostan',station:churchStop,pose:drivePoseAt(churchStop,1),left:54,top:15},
  {id:'belostenca',label:'Belostenca',station:southStation,pose:drivePoseAt(southStation),left:46,top:92},
];
export const landmarks=destinations;
export function panoramaFrom(id){
  const destination=destinations.find(d=>d.id===id);
  return destination?routeFrom(destination.station,id!=='crkva'):null;
}

`);
  code = change(code, "  return id==='kostelgrad'?project(-477,-2226):project(pose.x,pose.z);", '  return project(pose.x,pose.z);');
  code = change(code, '      hit={x:px,z:pz,yaw:Math.atan2(-dx,-dz)};', '      hit=road.route?drivePoseAt(roadStation(px,pz).station):{x:px,z:pz,yaw:Math.atan2(-dx,-dz)};');
  code = section(code, 'function detailedRoads(', 'function roadPoint(', 'const detailedRoads=features=>features.roads;\n\n');
  code = section(code, '  if(detail>.62){\n    drawSurveyWoods', '  for(const [color,areas]');
  code = section(code, '  // Only the overview needs an enlarged roundabout symbol.', '  if(large&&view.scale>=4*features.full.scale)');
  code = change(code, '  if(detail>.62)drawSurveyTowers(ctx,project,west,north,east,south);\n', '');
  code = section(code, '  const roads=[...availableRoads]', '  const update=panel(', `  const features={
    extent:bounds(availableRoads.map(r=>r.points)),
    roads:availableRoads.map(road=>({...road,...bounds([road.points])})),
    river:[],areas:[['#23483f',mapFeatures(localPark)],['#2d4956',mapFeatures(localWalls)]],
  };
`);
  return change(code, 'full,ring:located({points:ring,route:true,ends:[]}),pins:landmarks', 'full,pins:landmarks');
}

function main(code) {
  // Keep the driver's explicit choices and Tour's 30 fps recovery cap.
  code = change(code, 'driveRate(profile,mobile,settings[rateKey])',
    'driveRate(profile,mobile,settings[rateKey]??60)');
  code = change(code, 'settings.sound===true', 'settings.sound!==false');
  // The guide and physics retain their clock. A stalled upload must not
  // advance the intro by several visible frames in a single paint.
  code = change(code, '    rig.update(p,dt,time);',
    '    rig.update(p,rig.state.flight==null?dt:Math.min(dt,.05),time);');
  code = change(code,'rig.state.flight>3.9','rig.state.flight>flightLength*.68');
  code = "import {roadStation} from 'lepoglava:route';\n"+code;
  code = change(code, "guided?'Zaustavi obilazak':'Razgledavanje'", "guided?'Preuzmi vožnju':'Razgledavanje'");
  code = change(code, "notify('Obilazak zaustavljen')", "notify('Ručna vožnja')");
  code = change(code, "      notify('Razgledavanje · strelicama biraš ulicu');", "      notify('Razgledavanje · Ulica hrvatskih pavlina');");
  code = change(code, "    if(event==='home'){jump('square');notify('Povratak na trg');}",
    "    if(event==='route-limit')notify('Rub karte');\n    if(event==='home'){jump('square');notify('Povratak do Doma kulture');}");
  code = code.replaceAll("jump('square')", "jump('polaziste')");
  code = change(code, "    hud.classList.toggle('viewing',!!spot&&spot!=='square');",
    "    hud.classList.toggle('viewing',!!spot&&!['polaziste','square'].includes(spot));");
  code = change(code,
    "  const omittedViews=new Set(['balkon','portal','bocni','keglevica','kiosk','bridge','sopotstanice','sopotnica']);",
    "  const omittedViews=new Set([...Object.keys(views).filter(id=>id.startsWith('foto-')),'polaziste','sv-prilaz','sv-povratak','sv-crkva','sv-crkva-2025','sv-north','sv-trijem','sv-izlozi','sv-parkiranje','sv-samostan','sv-istok','sv-natpis','sv-stube','rub-trijem-1','rub-trijem-2','rub-spoj','rub-stube','rub-predvorje','rub-zivica','rub-travnjak','rub-ulaz','rub-kuca','rub-zavoj','rub-trgovina','naslovnica-mobitel','naslovnica']);");
  code = change(code, "  }else if(!light&&!matchMedia('(prefers-reduced-motion: reduce)').matches&&!params.has('bozic'))beginFlight();",
    "  }else if(!light&&!matchMedia('(prefers-reduced-motion: reduce)').matches&&!params.has('bozic'))beginFlight();\n  else rig.show('polaziste');");
  code = code.replaceAll("rig.state.spot==='square'", "['polaziste','square'].includes(rig.state.spot)");
  return change(code, "    const state=document.body.dataset,camera=intro.hidden?(spot||rig.state.mode):'prelet';",
    `    const state=document.body.dataset,camera=intro.hidden?(spot||rig.state.mode):'prelet';
    const localPoint=roadStation(p.x,p.z),lateral=localPoint.lateral.toFixed(2);
    const position=p.z.toFixed(2),station=localPoint.station.toFixed(2),yaw=p.yaw.toFixed(3);
    if(state.lepoglavaLateral!==lateral)state.lepoglavaLateral=lateral;
    if(state.lepoglavaZ!==position)state.lepoglavaZ=position;
    if(state.lepoglavaStation!==station)state.lepoglavaStation=station;
    if(state.lepoglavaYaw!==yaw)state.lepoglavaYaw=yaw;`);
}

const patches = { camera, driving, flight, navigation, tour, main };

export function lepoglavaRoutes(tourDir) {
  const directory = resolve(tourDir);
  const route = join(here, 'route-data.js');
  const original = name => join(directory, name + '.js');
  return {
    name: 'lepoglava-route-profile',
    setup(builder) {
      builder.onResolve({ filter: /^lepoglava:route$/ }, () => ({ path: route }));
      builder.onResolve({ filter: /^\.\/site\.js$/ }, ({ importer }) => {
        if ([...siteReaders].some(name => original(name) === importer)) return { path: 'lepoglava-site', namespace: 'lepoglava-route' };
      });
      builder.onResolve({ filter: /^\.\/gorica-shore\.js$/ }, ({ importer }) => {
        if ([...dryReaders].some(name => original(name) === importer)) return { path: join(here, 'dry-shore.js') };
      });
      builder.onResolve({ filter: /^\.\/random-tour\.js$/ }, ({ importer }) => {
        if (importer === original('main') || importer === original('driving')) return { path: 'lepoglava-rides', namespace: 'lepoglava-route' };
      });
      builder.onLoad({ filter: /.*/, namespace: 'lepoglava-route' }, async ({ path }) => {
        if (path === 'lepoglava-site') {
          const site = await readFile(original('site'), 'utf8');
          const begin = site.indexOf('export const site =');
          const end = site.indexOf('function sampleGrid', begin);
          if (begin < 0 || end < 0) throw Error('Missing shared Tour math helpers');
          const definitions = site.slice(begin, end);
          return { contents: `${definitions}\nexport {driveRoads,elevation,roadX} from 'lepoglava:route';`, resolveDir: directory };
        }
        return {
          contents: "import {routeFrom} from './tour.js';import {roadStation} from 'lepoglava:route';export const randomTour=p=>{const road=roadStation(p.x,p.z);return routeFrom(road.station,Math.cos(p.yaw)*road.dz+Math.sin(p.yaw)*road.dx>0);};export const shadowRide=()=>({path:null});",
          resolveDir: directory,
        };
      });
      builder.onLoad({ filter: /[/\\](camera|driving|flight|main|navigation|tour)\.js$/ }, async ({ path }) => {
        if (dirname(path) !== directory) return;
        const name = path.slice(directory.length + 1, -3);
        return { contents: patches[name](await readFile(path, 'utf8')), resolveDir: directory };
      });
    },
  };
}
