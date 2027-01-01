import {startPacking,endPacking} from './packing.js';
import {Vector4,WebGLRenderer,Shape,ExtrudeGeometry,Mesh,ShaderMaterial,BufferGeometry,Float32BufferAttribute,Points,AdditiveBlending,Color,Vector3} from 'three';
import {driveRate,driveResolution,fixedRatio,framePacer,motionBudget,pixelRatio,targetRate} from './frame-budget.js';
import {advance,beginTour,faceBack,nearestRoad,parkingPose,pickWay,resumeTour,streetName,wayAhead} from './driving.js';
import {limitTextures} from './lean.js';
import {loadWorldAssets,makeWorld} from './world.js';
import {colours} from './fico.js';
import {coats} from './ferguson.js';
import {driveRoads,elevation} from './site.js';
import {kunagora} from './sopot-access.js';
import {valleyView} from './valley-view.js';
import {kletCamera} from './klet-camera.js';
import {makeMirrors,createRig,views,viewPose} from './camera.js';
import {flightLength} from './flight.js';
import {bindInput} from './controls.js';
import {createNavigation,destinations,mountDestinations,panoramaFrom} from './navigation.js';
import {mapZoom} from './map-zoom.js';
import {mapSearch} from './map-search.js';
import {randomTour} from './random-tour.js';
import {settingsTabs} from './settings.js';
import {savedSettings,saveSafeGraphics,saveSetting} from './preferences.js';
import {storageKey} from './storage-key.js';
import {soundControls} from './sound.js';
import {createConditions} from './conditions.js';
import {makeFinish} from './finish.js';
import {appleTouch,recoveryKey} from './graphics.js';
import {photoSpot} from './kunagora-plots.js';
import {settleArea} from './areas.js';
import {sideRoads} from './extras.js';
import {createEasterEggs} from './easter-eggs.js';
import {createPoliceResponse} from './police-response.js';
import {createAmbulanceResponse} from './ambulance-response.js';
import {createBreakdown} from './breakdown.js';
import {broken,ficoHealth,health,looseWheelSpeed,restore,safeCushionSpeed,switchVehicle,symptoms} from './wear.js';
import {smokeLevel} from './engine-smoke.js';
import {createVehicleOffer} from './vehicle-offer.js';
import {ranGajevaRed} from './traffic-signal.js';
import {wrongWayWatch} from './wrong-way.js';
import {orderBubble} from './waitress.js';
import {framePage} from './page-view.js';
import {speedReading} from './speed-camera.js';
import {createPoster} from './kolarija-poster.js';
import {createTicket,createTrapCamera,ticketStamp} from './speeding-ticket.js';
import {trail,trailFacts,trailNote,trailShare,trailStart} from './trail.js';
import {measureReserve} from './reserve.js';
import {gauge} from './gauge.js';
import {warmUp} from './warm.js';

const el=id=>document.getElementById(id);
const canvas=el('scene'),hud=el('hud'),menu=el('menu'),loading=el('loading');
const mobile=appleTouch||matchMedia('(pointer:coarse)').matches;
const compact=mobile||navigator.deviceMemory<=4;
const retry=el('retry'),intro=el('intro');
let assets;
function driveAssets(ahead){
  if(!assets){
    // The no-store Apple route downloaded another 2.55 MB without a
    // consistent startup gain in Safari. Keep a direct comparison URL.
    const setting=new URLSearchParams(location.search).get('priprema');
    const precomputed=setting==='da'||(!appleTouch&&setting!=='ne');
    assets=loadWorldAssets(compact,ahead,precomputed);
    // A failed download in the chooser can be retried on selection.
    assets.ready.catch(()=>{assets=null;});
  }
  return assets;
}
export function preloadDrive(){
  return driveAssets(true).ready;
}
let failed=false;
let loadingTimer;
// Carry the route and both vehicles' condition across the one reload
// used to recover from a lost WebGL context.
const resumeKey=storageKey('resume');
// The place of a page left for another app. opening.js hands it on as the
// place to resume only when the browser ended that page meanwhile, so a
// reload by the driver still starts afresh.
const awayPlaceKey=storageKey('away-place');
// A launch that an automatic reload started leaves the next one to the driver.
const reloadKey=storageKey('auto-reload');
function takeReload(){
  try{
    const at=Number(sessionStorage.getItem(reloadKey));
    sessionStorage.removeItem(reloadKey);
    return Date.now()-at<600000;
  }catch{}
  return false;
}
// Thrown through the progress report to stop building a town nobody can draw.
const interrupted=new Error('3D launch interrupted');
function takeResume(){
  try{
    const saved=JSON.parse(sessionStorage.getItem(resumeKey));
    sessionStorage.removeItem(resumeKey);
    // A driver who left for another app may be gone longer than a reload takes.
    if(saved&&Date.now()-saved.at<(saved.away?3600000:600000)&&[saved.x,saved.z,saved.yaw].every(Number.isFinite))return saved;
  }catch{}
  return null;
}
let abandon=false,updateMeter;
function report(progress) {
  if(abandon){
    // The town is half built. Its arrays must not outlive the reload. A
    // loader's callback may swallow this, so it stays armed for the build.
    assets=null;
    throw interrupted;
  }
  if(document.body.dataset.ready==='recovering')return;
  trailShare(progress);
  updateMeter(progress);
}
function graphicsMessage(text,state) {
  clearTimeout(loadingTimer);
  document.body.dataset.ready=state;
  if(menu.open)menu.close();
  loading.hidden=false;
  loading.classList.remove('out');
  canvas.inert=hud.inert=intro.inert=true;
  el('progress').hidden=true;
  el('stage').textContent=text;
  retry.href=location.pathname+location.search;
  retry.hidden=false;
  if(!document.hidden)retry.focus({preventScroll:true});
}
function fail(text) {
  failed=true;
  graphicsMessage(text,'error');
}
let noteTimer;
function notify(text,egg){
  clearTimeout(noteTimer);
  const elNote=el('notice');
  elNote.textContent=text;
  if(egg)hud.dataset.egg=egg;
  else delete hud.dataset.egg;
  elNote.classList.add('shown');
  noteTimer=setTimeout(()=>{
    elNote.classList.remove('shown');
    delete hud.dataset.egg;
  },egg?3400:2200);
}

function impactSpeed(speed){
  // The HUD already reflects the drop in speed. Report the approach speed
  // and avoid rounding a marginal overspeed down to the exact threshold.
  const kmh=speed*3.6,shown=Math.round(kmh*10)/10;
  const over=(shown===safeCushionSpeed*3.6||shown===looseWheelSpeed*3.6)&&kmh>shown;
  return (over?'>':'')+String(shown).replace('.',',')+' km/h · ';
}

async function start(profile) {
  const light=profile!=='normal',ahead=!light||appleTouch&&profile==='saving';
  trailStart(profile);
  // Saving and recovery both keep a small buffer without sun
  // shadows. Apple touch devices keep multisampling for readable edges.
  const antialias=!light||appleTouch;
  const resumed=takeResume(),reloaded=takeReload(),started=Date.now();
  const options={alpha:false,powerPreference:light?'low-power':'default'};
  const context=canvas.getContext('webgl2',{...options,antialias})||
    (appleTouch&&antialias?canvas.getContext('webgl2',{...options,antialias:false}):null);
  if(!context){
    fail('Za vožnju je potreban WebGL 2. Uključi grafičko ubrzanje ili otvori stranicu u novijem pregledniku.');
    return;
  }
  const statsMemory=el('stats-memory');
  // Browsers without heap reporting can still show the tracked WebGL allocations.
  const trackGraphics=appleTouch||statsMemory&&!Number.isFinite(performance.memory?.usedJSHeapSize);
  const graphicsMemory=trackGraphics?gauge(context,appleTouch):null;
  if(appleTouch)trailFacts(graphicsMemory.trail);
  const renderer=new WebGLRenderer({canvas,context});
  let contextLost=false,pose=null,departing=false,building=true,shownAt=0,lostAt=0;
  if(appleTouch)addEventListener('pagehide',event=>{
    if(event.persisted)return;
    departing=true;
    abandon=building;
    renderer.dispose();
    if(!context.isContextLost())renderer.forceContextLoss();
    canvas.width=canvas.height=0;
  });
  let pauseRendering=()=>{};
  // Where the drive is, for the page that takes over after this one is lost.
  const keepPlace=away=>{
    if(pose&&document.body.dataset.ready==='true')try{
      sessionStorage.setItem(away?awayPlaceKey:resumeKey,JSON.stringify({x:pose.x,z:pose.z,yaw:pose.yaw,
        route:pose.guide?pose.route:'',distance:pose.distance,vehicle:pose.vehicle||'',chosen:offers.chosen,at:Date.now(),
        fico:ficoHealth(pose),tractor:pose.vehicle==='tractor'?health(pose):pose.garage?.tractor,
        looseWheels:pose.looseWheels,...(away?{away:true}:{})}));
    }catch{}
  };
  canvas.addEventListener('webglcontextlost',event=>{
    if(departing)return;
    event.preventDefault();
    if(failed)return;
    // Let a manual retry request a smaller framebuffer allocation in this tab.
    saveSafeGraphics();
    try{sessionStorage.setItem(recoveryKey,'on');}catch{}
    contextLost=true;
    trailNote('x');
    lostAt=Date.now();
    abandon=building;
    keepPlace(false);
    pauseRendering();
    graphicsMessage('Prekinut je 3D prikaz. Čekamo vezu s grafičkim uređajem…','recovering');
  });
  // Static geometry and texture sources were released after upload, so a
  // restored context starts from a fresh page. A second loss shortly after a
  // resumed launch waits for the driver instead of reloading in a loop. So
  // does a launch that a reload from here started, until it has shown the
  // town for half a minute: Safari can drop the context on every attempt.
  canvas.addEventListener('webglcontextrestored',()=>{
    if(departing||failed||!contextLost)return;
    const settled=shownAt&&lostAt-shownAt>30000;
    let automatic=!(resumed&&Date.now()-started<30000)&&!(reloaded&&!settled);
    if(automatic)try{sessionStorage.setItem(reloadKey,String(Date.now()));}catch{automatic=false;}
    if(automatic)location.reload();
    else graphicsMessage('3D prikaz je ponovno prekinut. Pokušaj ponovno kad budeš spreman.','recovering');
  });
  const params=new URLSearchParams(location.search),initialView=params.get('pogled');
  const [frameX,frameZ,bearing]=photoSpot,yaw=-bearing*Math.PI/180;
  const greetingPark=params.get('ponoc')==='1'?
    {x:frameX+3*Math.sin(yaw),z:frameZ+3*Math.cos(yaw),yaw}:null;
  // An iPhone builds in full the area the drive starts in: the town, the
  // place a shared link opens on, or where the car was when graphics were
  // lost. The rest of the municipality is built in outline.
  if(appleTouch){
    const from=greetingPark??resumed??(initialView&&Object.hasOwn(views,initialView)?viewPose(views[initialView]):parkingPose());
    settleArea(from.x,from.z);
  }
  // A different graphics profile needs a new context and a rebuilt town.
  // Reuse the same place and route snapshot as a change of season.
  let switching=false;
  function restart(url){
    if(switching)return;
    switching=true;
    keepPlace(false);
    trailNote('S');
    graphicsMessage('Mijenjam prizor…','recovering');
    retry.hidden=true;
    pauseRendering();
    setTimeout(()=>url?location.replace(url):location.reload(),60);
  }
  const conditions=createConditions(appleTouch?restart:null);
  const shadowLimit=light?0:appleTouch?1536:undefined;
  const pending=driveAssets(ahead);
  // Bound painted sheets before the town is built, before upload can free them.
  limitTextures(appleTouch?(light?256:384):compact?768:2048);
  if(!compact&&!light){
    // Give the canvas its size while the driver is idle. Later that would have
    // to wait until the whole town is on the graphics card.
    const w=canvas.clientWidth||innerWidth,h=canvas.clientHeight||innerHeight;
    renderer.setDrawingBufferSize(w,h,pixelRatio(w,h,devicePixelRatio,compact,light));
  }
  const finish=makeFinish(renderer,compact);
  // Link street shaders during construction, even on iPhone. The low-memory
  // restart still builds only the programs needed by the current view.
  // Keep the low-memory retry independent of the optional Wasm module.
  if(appleTouch&&profile!=='recovery')startPacking();
  const world=await makeWorld(renderer,compact,report,pending,shadowLimit,ahead,finish,appleTouch);
  building=abandon=false;
  if(departing)return;
  // Distant geometry still has CPU copies awaiting its first draw. Safari
  // can keep the old heap around through the next page's peak allocation.
  if(appleTouch&&ArrayBuffer.prototype.transfer)addEventListener('pagehide',event=>{
    if(event.persisted)return;
    const discard=attribute=>{
      const buffer=attribute?.array?.buffer;
      if(buffer?.byteLength&&buffer.transfer)buffer.transfer(0);
    };
    world.scene.traverse(({geometry})=>{
      if(!geometry?.isBufferGeometry)return;
      discard(geometry.index);
      for(const name in geometry.attributes)discard(geometry.attributes[name]);
    });
  });
  world.releaseSources();
  // The world owns the textures it uses. Release the preloaded model sources
  // so their geometry and decoding data can be collected once construction ends.
  assets=null;
  const due=framePacer();
  const p=parkingPose(),rig=createRig(world.car,light),camera=rig.camera;
  const {cutaway}=world;
  const updateKlet=kletCamera(el('klet-camera'),camera);
  const updateOrder=orderBubble(el('order'),camera,world.waitress);
  let viewportWidth,viewportHeight;
  pose=p;
  const patrol=createPoliceResponse(world.scene,world.contact,matchMedia('(prefers-reduced-motion: reduce)'),camera,world.patrolLight,world.rescue?.police);
  const ambulance=createAmbulanceResponse(world.scene,world.contact,matchMedia('(prefers-reduced-motion: reduce)'),camera,world.patrolLight,world.rescue?.ambulance);
  const droveWrongWay=wrongWayWatch();
  const breakdown=createBreakdown(ambulance),ending=el('breakdown');
  const condition=el('condition');
  // The speed camera by Lidl. The ticket comes a moment after the picture.
  const ticket=createTicket(el('ticket')),photograph=createTrapCamera({renderer,world,finish});
  const posterDialog=el('poster'),posterMarker=el('poster-marker');
  const poster=createPoster({button:posterMarker,dialog:posterDialog,camera,canvas});
  let midnight=false,lastShow,caught=null;
  const stopped=()=>ending.open||ticket.open||poster.open||midnight;
  // Only test the parking spot after a full stop. Never interrupt a route.
  async function celebrate(){
    const visit=lastShow={x:p.x,z:p.z};
    try{
      const {play}=await import(new URL(__FLIGHT_URL__,import.meta.url).href);
      if(visit!==lastShow||stillTime<2||!valleyView(p,camera)||p.guide||menu.open||stopped()||document.hidden||unavailable())return;
      midnight=true;
      holdDrive();
      play(world,camera,finish,elevation,resumeDrive,{mobile,renderer,due,fps,Shape,ExtrudeGeometry,Mesh,ShaderMaterial,BufferGeometry,Float32BufferAttribute,Points,AdditiveBlending,Color,Vector3});
    }catch(error){
      if(midnight)resumeDrive();
      console.warn(error);
    }
  }
  let damageStage=0;
  const farming=()=>p.vehicle==='tractor';
  const vehicleName=()=>farming()?'Ferguson':'Fićo';
  // The question is put the way a neighbour in Zagorje would ask it.
  const offers=createVehicleOffer(),card=el('offer'),art=el('offer-art');
  const questions={
    stuck:['Kaj si zapel?','Niš se ne sekiraj, sused ima Fergusona. Bumo ti pomogli?'],
    terrain:['Kam si to zašel?','Fićek ti nije za travu i blato. Bi rajši traktora?'],
    damage:['Joj, kak si ga zdelal!','Fićek jedva još diha. Bi rajši sel na traktora?'],
    road:['Evo ceste!','Dost je bilo blata. Bi nazaj v Fićeka?'],
    mended:['Fićek je kak nov!','Sused ga je pokrpal dok si se ti vozil. Bi nazaj v njega?']
  };
  const answers={tractor:['Daj traktora!','Ne treba, sam bum'],fico:['Daj Fićeka','Ostanem na traktoru']};
  art.src=art.dataset.tractor;
  let asked=null;
  function showOffer(offer){
    asked=offer;
    card.hidden=!offer;
    if(!offer)return;
    const [title,question]=questions[offer.reason],[yes,no]=answers[offer.vehicle];
    art.src=art.dataset[offer.vehicle];
    el('offer-title').textContent=title;
    el('offer-text').textContent=question;
    el('offer-yes').firstChild.textContent=yes;
    el('offer-no').firstChild.textContent=no;
    card.dataset.vehicle=offer.vehicle;
  }
  // Quiet everything that would carry on behind an open dialog.
  function holdDrive(){
    controls.reset();
    sound.setPaused(true);
    ambulance.clearLights();patrol.clearLights();
    el('notice').classList.remove('shown');
  }
  const vehicles=[...el('vehicles').children];
  // The colour row belongs to whichever of the two is being driven.
  const paintRows={fico:[el('paints'),'Boja Fiće'],tractor:[el('coats'),'Boja Fergusona']};
  function drive(vehicle){
    if(!switchVehicle(p,vehicle))return false;
    damageStage=symptoms(p).stage;
    stillTime=0;
    const driven=farming()?'tractor':'fico';
    for(const button of vehicles)button.setAttribute('aria-pressed',String(button.dataset.vehicle===driven));
    for(const [name,[row,label]] of Object.entries(paintRows)){
      row.hidden=name!==driven;
      if(name===driven)el('paint-label').textContent=label;
    }
    return true;
  }
  function answerOffer(accepted){
    const offer=asked;
    if(!offer)return;
    offers.answer(accepted);
    showOffer(null);
    // The Fićo comes back from the neighbour's yard in one piece.
    if(accepted&&offer.reason==='mended')repair();
    if(accepted&&drive(offer.vehicle)){
      notify(offer.vehicle==='tractor'?'Ferguson je tu. Sad ga pelaj!':'Evo ti Fićeka. Pelaj dalje!');
      refreshHud();
    }
    canvas.focus({preventScroll:true});
  }
  // A phone sends no click to a second finger while the first holds a pedal.
  // Act as any finger lifts and ignore the click that may still follow.
  function onTap(button,run){
    let lifted=-Infinity;
    button.addEventListener('click',e=>{if(e.timeStamp-lifted>600)run();});
    button.addEventListener('pointerup',e=>{
      if(e.pointerType!=='touch')return;
      const {left,right,top,bottom}=button.getBoundingClientRect();
      if(e.clientX>=left&&e.clientX<=right&&e.clientY>=top&&e.clientY<=bottom){lifted=e.timeStamp;run();}
    });
  }
  for(const [id,accepted] of [['offer-yes',true],['offer-no',false]])onTap(el(id),()=>answerOffer(accepted));
  // The condition badge opens a short list of what can be done with the car.
  // The drive goes on underneath, so a tap elsewhere or a choice closes it.
  const carOptions=el('car-options'),swapLabel=carOptions.querySelector('[data-do=swap] span');
  function showOptions(open){
    if(carOptions.hidden!==open)return;
    carOptions.hidden=!open;
    condition.setAttribute('aria-expanded',String(open));
    if(open)swapLabel.textContent=farming()?'Vozi Fiću':'Vozi Ferguson';
  }
  onTap(condition,()=>showOptions(carOptions.hidden));
  for(const button of carOptions.children)onTap(button,()=>{
    if(carOptions.hidden)return;
    showOptions(false);
    const choice=button.dataset.do;
    if(choice==='repair'){
      repair();
      notify(vehicleName()+' je popravljen');
      refreshHud();
    }else if(choice==='swap'){
      drive(farming()?'fico':'tractor');
      offers.choose(p.vehicle);showOffer(null);
      notify(farming()?'Sad voziš Ferguson':'Sad voziš Fiću');
      refreshHud();
    }else action(choice);
    canvas.focus({preventScroll:true});
  });
  document.addEventListener('pointerdown',e=>{
    if(!condition.contains(e.target)&&!carOptions.contains(e.target))showOptions(false);
  },{capture:true});
  for(const button of vehicles)button.addEventListener('click',()=>{
    const changed=drive(button.dataset.vehicle);
    offers.choose(p.vehicle);showOffer(null);
    if(changed){preview();refreshHud();}
  });
  const mirror=makeMirrors(renderer,world.scene,world.car,compact);
  const navigation=createNavigation(el('locator'),el('overview'));
  const settings=savedSettings();
  if(profile==='recovery'){
    el('graphics-note').textContent='Lakši prikaz · 30 fps';
    el('resolution').parentElement.hidden=el('frame-rate').parentElement.hidden=true;
  }
  for(const button of el('graphics').querySelectorAll('button')){
    const choice=button.dataset.graphics;
    button.setAttribute('aria-pressed',String(choice===profile));
    button.addEventListener('click',()=>{
      if(choice===profile)return;
      const url=new URL(conditions.updateLink());
      if(choice==='saving')url.searchParams.set('grafika','stednja');
      else url.searchParams.delete('grafika');
      if(profile==='recovery')saveSetting('safeGraphics',false);
      restart(url);
    });
  }
  const resolutionKey=light?'savingResolution':'resolution';
  let resolution=driveResolution(profile,settings[resolutionKey]);
  const resolutions=el('resolution').querySelectorAll('button');
  for(const button of resolutions)button.addEventListener('click',()=>{
    const next=driveResolution(profile,button.dataset.resolution);
    if(next===resolution)return;
    resolution=next;
    saveSetting(resolutionKey,resolution);
    reshape();
  });
  // Keep the saving link independent of a 60 fps choice in the regular drive.
  const rateKey=profile==='saving'?'savingFps':'fps';
  let fps=driveRate(profile,mobile,settings[rateKey]);
  const rates=el('frame-rate').querySelectorAll('button');
  function showRate(){
    for(const button of rates)button.setAttribute('aria-pressed',String(Number(button.dataset.fps)===fps));
  }
  showRate();
  for(const button of rates)button.addEventListener('click',()=>{
    fps=driveRate(profile,mobile,Number(button.dataset.fps));
    saveSetting(rateKey,fps);
    showRate();
  });
  const sound=soundControls(el('sound'),el('sound-status'),settings.sound===true,on=>saveSetting('sound',on));
  // A touch on the loading screen may switch it on. The engine starts with the
  // first picture of the town.
  sound.setPaused(true);
  const unavailable=()=>failed||document.body.dataset.ready!=='true';
  const controls=bindInput(canvas,rig,action,()=>menu.open||stopped()||unavailable(),notify);
  const budget=motionBudget(compact,appleTouch);
  let last=0,time=0,mirrorMode=false,scale=1,stillTime=0,held=false;
  const tour=el('tour');
  const progress=el('flight-progress');
  let arrived=false;
  function beginFlight(){
    breakdown.reset();patrol.dismiss();
    caught=null;
    Object.assign(p,parkingPose(),{lights:p.lights});
    rig.flyover(p);
    if(menu.open)menu.close();
    intro.classList.remove('passed');
    intro.hidden=false;
    hud.hidden=true;
    stillTime=last=0;
  }
  function endFlight(){
    if(intro.hidden)return;
    rig.select('chase',p);
    arrived=true;
    intro.hidden=true;
    hud.hidden=false;
  }
  el('skip').addEventListener('click',endFlight);
  el('flyover').addEventListener('click',beginFlight);
  canvas.addEventListener('pointerdown',endFlight,{capture:true});
  canvas.addEventListener('wheel',endFlight,{capture:true,passive:true});
  window.addEventListener('keydown',e=>{
    if((e.key==='Enter'||e.key==='Escape')&&!intro.hidden&&!unavailable()){
      e.preventDefault();e.stopImmediatePropagation();endFlight();
    }else if(!carOptions.hidden&&e.key==='Escape'){
      e.preventDefault();e.stopImmediatePropagation();showOptions(false);
      condition.focus({preventScroll:true});
    }else if(asked&&(e.key==='Enter'||e.code==='KeyN')&&!e.repeat&&!menu.open&&!stopped()&&!hud.hidden&&!unavailable()){
      // Enter presses the button that a keyboard has moved to, such as the refusal.
      if(e.key==='Enter'&&e.target.matches?.(':is(a,button):focus-visible'))return;
      e.preventDefault();e.stopImmediatePropagation();answerOffer(e.key==='Enter');
    }
  },{capture:true});
  const street=el('street'),speed=el('speed'),gear=el('gear'),arc=el('arc');
  const eggs=createEasterEggs(notify);
  const eggTargets=[['location',hud.querySelector('.identity')],['speed',el('instrument')]];
  function tapEgg(event){
    for(const [target,element] of eggTargets){
      const {left,right,top,bottom}=element.getBoundingClientRect();
      if(event.clientX>=left&&event.clientX<right&&event.clientY>=top&&event.clientY<bottom){
        eggs.tap(target,{spot:rig.state.spot,weather:document.body.dataset.weather,speed:p.speed},event.timeStamp);
        return;
      }
    }
    eggs.tap(null,{},event.timeStamp);
  }
  p.contact=world.contact;
  function repair(){
    world.repair();
    restore(p);
    breakdown.reset();
    damageStage=0;
  }
  // The only way on from the end of a drive.
  el('restart').addEventListener('click',()=>{
    repair();
    drive('fico');
    ending.close();
    controls.reset();
    jump('square');
    notify('Fićo je popravljen');
    sound.setPaused(document.hidden);
  });
  ending.addEventListener('cancel',e=>e.preventDefault());
  ending.addEventListener('close',()=>{last=0;queue();});
  for(const dialog of [el('ticket'),posterDialog])dialog.addEventListener('close',resumeDrive);
  function resumeDrive(){
    midnight=false;
    last=0;
    if(!unavailable())canvas.focus({preventScroll:true});
    sound.setPaused(document.hidden||unavailable());
    queue();
  }
  function showPoster(){
    if(unavailable()||menu.open||stopped())return;
    showOptions(false);
    holdDrive();
    poster.show();
  }
  onTap(posterMarker,showPoster);
  // The hand over the board tells a mouse that it can be clicked.
  canvas.addEventListener('pointermove',e=>{
    canvas.style.cursor=e.pointerType==='mouse'&&!e.buttons&&poster.hit(e)?'pointer':'';
  });
  el('repair').addEventListener('click',()=>{
    repair();
    menu.close();
    notify(vehicleName()+' je popravljen');
  });
  const stops=el('stops');
  const people=el('people'),peopleStatus=el('people-status');
  let canViewCostume=false;
  async function changePeople(enabled){
    people.checked=enabled;
    canViewCostume=false;
    peopleStatus.textContent=enabled?'Učitavanje prolaznika…':'';
    const pending=world.setPeople(enabled);
    if(!enabled){
      if(rig.state.spot==='nosnja')rig.select('chase',p);
      const url=new URL(location.href);
      if(url.searchParams.get('pogled')==='nosnja'){
        url.searchParams.delete('pogled');
        history.replaceState(history.state,'',url);
      }
    }
    const available=await pending;
    if(!people.checked||!enabled)return;
    canViewCostume=available;
    peopleStatus.textContent=available?'':'Prikaz pregradske nošnje nije dostupan.';
    const button=stops.querySelector('[data-spot="nosnja"]');
    if(button)button.hidden=!available;
  }
  people.checked=false;
  people.addEventListener('change',()=>{
    saveSetting('people',people.checked);
    changePeople(people.checked);
  });
  // The lights follow dusk, fog and rain. The L key overrides them until it
  // brings them back in line with the conditions.
  function toggleLights(){
    const on=!p.lights;
    p.manualLights=on===conditions.autoLights?undefined:on;
    p.lights=on;
  }
  for(const [vehicle,palette] of [['fico',colours],['tractor',coats]]){
    const paints=[...paintRows[vehicle][0].children];
    for(const button of paints){
      const name=button.dataset.paint??button.dataset.coat,colour=palette[name];
      button.style.setProperty('--swatch','#'+colour.toString(16).padStart(6,'0'));
      const paint=()=>{
        world.finishes[vehicle].color.setHex(colour);
        for(const item of paints)item.setAttribute('aria-pressed',String(item===button));
      };
      button.addEventListener('click',()=>{
        paint();
        preview();
        saveSetting(vehicle,name);
      });
      if(settings[vehicle]===name)paint();
    }
  }
  const text=(node,value)=>{if(node.textContent!==value)node.textContent=value;};
  const statsFps=el('stats-fps'),statsResolution=el('stats-resolution');
  let statsSince=null,statsFrames=0;
  if(statsMemory){
    if(graphicsMemory)statsMemory.title='Procjena memorije grafičkih resursa';
    else if(performance.memory)statsMemory.title='Procjena zauzeća JavaScript memorije';
  }
  function sampleStats(){
    const now=performance.now();
    if(statsSince===null){statsSince=now;return;}
    statsFrames++;
    const elapsed=now-statsSince;
    if(elapsed<1000)return;
    text(statsFps,Math.round(statsFrames*1000/elapsed)+' FPS');
    const bytes=graphicsMemory?.bytes()??performance.memory?.usedJSHeapSize;
    if(Number.isFinite(bytes)){
      const mib=Math.round(bytes/1048576);
      text(statsMemory,'≈'+mib+' MiB '+(graphicsMemory?'GPU':'JS'));
    }
    statsSince=now;
    statsFrames=0;
  }
  // The tour button sets off from wherever the car is and picks its own
  // streets. One that is not on a through street starts from the square.
  const wander=pose=>randomTour(pose)??randomTour(parkingPose());
  let previousLocation='',lastTourLabel='';
  // The sign for the next junction: where its roads lead and which one the
  // drive is going to take. It appears for the last stretch before the
  // junction, and for a moment when the driver chooses earlier than that.
  const signReach=200,signFlash=4;
  // "Ulica Matije Gupca" reads "M. Gupca" on the sign, as on the map.
  const shortStreet=name=>name.replace(/ \u2013 .*/,'').replace(/ ulica$/,'')
    .replace(/^Ulica (.*)$/,(_,person)=>person.replace(/(\S)\S* (?=\S)/g,'$1. '));
  const sign=el('junction'),signs=[...sign.querySelectorAll('button')];
  const pedals=[...document.querySelectorAll('#touch [data-input=left],#touch [data-input=right]')];
  let signAt=-1,signUntil=-1,signGuide;
  function refreshSign(now=false){
    if(!now&&signGuide===p.guide&&Math.abs(time-signAt)<.2)return;
    signAt=time;signGuide=p.guide;
    const next=p.guide&&!rig.state.spot?wayAhead(p):null;
    const shown=!!next&&(next.gap<signReach||time<signUntil);
    if(sign.hidden===shown)sign.hidden=!shown;
    for(const button of signs){
      const way=shown?next.ways.find(item=>item.side===Number(button.dataset.side)):null;
      if(button.hidden===!!way)button.hidden=!way;
      if(!way)continue;
      const label=['Lijevo','Ravno','Desno'][way.side+1]+': '+way.street;
      if(button.getAttribute('aria-label')!==label){
        button.setAttribute('aria-label',label);
        button.lastElementChild.textContent=shortStreet(way.street);
      }
      if(button.getAttribute('aria-pressed')!==String(way.planned))button.setAttribute('aria-pressed',String(way.planned));
      if(button.disabled===way.open)button.disabled=!way.open;
    }
    for(const button of pedals){
      const side=button.dataset.input==='left'?-1:1;
      button.classList.toggle('leads',shown&&next.ways.some(way=>way.side===side&&way.open));
    }
  }
  function answerChoice(){
    const {choice}=p;
    if(!choice)return;
    p.choice=null;
    if(choice.late)notify('Prekasno za ovo raskrižje');
    else if(choice.far)notify('Još nema raskrižja');
    else if(choice.missing)notify('Ovdje nema skretanja '+(choice.turn<0?'lijevo':'desno'));
    else signUntil=time+signFlash;
    refreshSign(true);
  }
  for(const button of signs)button.addEventListener('click',()=>{
    if(unavailable()||!p.guide)return;
    pickWay(p,Number(button.dataset.side),true);
    answerChoice();
    canvas.focus({preventScroll:true});
    queue();
  });
  function refreshHud(){
    const spot=rig.state.spot;
    const location=spot==='fico'&&farming()?'IMT 539':spot?views[spot].name:streetName(p);
    if(previousLocation!==location){
      street.textContent=location;
      previousLocation=location;
    }
    const kmh=String(Math.round(Math.abs(p.speed)*3.6));
    if(kmh!==speed.textContent){
      speed.textContent=kmh;
      arc.style.strokeDasharray=Math.min(100,1+Number(kmh)*1.58)+' 101';
    }
    // The Fićo has four forward gears. The tractor's single range is plain D.
    text(gear,p.gear<0?'R':farming()?'D':'D'+(p.cog||1));
    const left=Math.ceil(health(p)),{stage}=symptoms(p);
    condition.hidden=left===100;
    if(condition.hidden)showOptions(false);
    if(condition.dataset.left!==String(left)){
      condition.dataset.left=left;
      condition.style.setProperty('--left',left+'%');
      text(condition.firstElementChild,'Stanje vozila '+left+' %');
    }
    const guided=!!p.guide;
    refreshSign();
    const tourLabel=guided?'Zaustavi obilazak':'Razgledavanje';
    if(tourLabel!==lastTourLabel){
      lastTourLabel=tourLabel;
      tour.setAttribute('aria-pressed',String(guided));
      tour.querySelector('use').setAttribute('href',guided?'#i-pause':'#i-go');
      tour.querySelector('span').textContent=tourLabel;
    }
    hud.classList.toggle('driving',!spot&&!arrived);
    hud.classList.toggle('viewing',!!spot&&spot!=='square');
    const state=document.body.dataset,camera=intro.hidden?(spot||rig.state.mode):'prelet';
    if(state.camera!==camera)state.camera=camera;
    if(state.tour!==(guided?'on':'off'))state.tour=guided?'on':'off';
    if(state.patrol!==(patrol.active?'on':'off'))state.patrol=patrol.active?'on':'off';
    const wearState=breakdown.ended?'ended':['ok','worn','critical','broken'][stage];
    if(state.condition!==wearState)state.condition=wearState;
    const vehicle=farming()?'tractor':'fico';
    if(state.vehicle!==vehicle)state.vehicle=vehicle;
  }

  function driveFrom(pose,id){
    if(id==='kostelgrad')return jumpFromMap(id);
    jumpFromMap(null,pose);
  }
  const showPins=mountDestinations(el('jumps'),driveFrom,el('other-starts'));
  const {redraw:redrawMap,focus:focusMap}=mapZoom(el,navigation,p,pins=>{
    if(appleTouch&&document.body.dataset.ready==='true')trailNote('M');
    showPins(pins);
  },pose=>jumpFromMap(null,pose));
  function refreshViewpoints(){
    for(const b of stops.children){
      if(b.dataset.spot==='nosnja')b.hidden=!canViewCostume;
      if(b.dataset.spot===rig.state.spot)b.setAttribute('aria-current','location');
      else b.removeAttribute('aria-current');
    }
  }
  let lastMapPanel='places';
  let lastSettingsPanel='conditions';
  const omittedViews=new Set(['balkon','portal','bocni','keglevica','kiosk','bridge','sopotstanice','sopotnica']);
  mapSearch(el,()=>{
    const starts=destinations.map(({id,label,pose})=>({
      label,alias:id==='trg'?views.square.name:id,
      go:()=>jump(id==='kostelgrad'?id:null,id==='kostelgrad'?null:pose,true)
    }));
    const viewpoints=Object.entries(views).filter(([id])=>
      !['square','fico','aerial','nosnja'].includes(id)&&!omittedViews.has(id)).map(([id,view])=>({
      label:view.name,
      go:()=>jump(id,null,true)
    }));
    return [...starts,...viewpoints];
  },entry=>{
    entry.go();
    focusMap(p);
    preview();
    el('places').scrollTop=0;
    el('overview').focus({preventScroll:true});
  });
  const selectTab=settingsTabs(menu,panel=>{
    lastSettingsPanel=panel;
    if(panel==='places'||panel==='views')lastMapPanel=panel;
    if(panel==='places')redrawMap();
    if(panel==='views'){
      if(!stops.childElementCount)for(const [id,view] of Object.entries(views)){
        if(omittedViews.has(id))continue;
        const button=document.createElement('button');
        const image=new Image();
        image.alt='';
        image.loading='lazy';
        image.decoding='async';
        image.src=new URL('./res/view-'+id+'.webp?v='+__GALLERY_VERSION__,import.meta.url).href;
        button.dataset.spot=id;
        button.append(image,view.name);
        button.onclick=()=>jumpFromMap(id);
        stops.append(button);
      }
      refreshViewpoints();
    }
    if(panel==='conditions')queue();
  });
  function showMenu(panel=lastSettingsPanel){
    showOptions(false);
    controls.reset();sound.setPaused(true);
    ambulance.clearLights();patrol.clearLights();
    el('repair').hidden=!world.damaged&&health(p)===100&&ficoHealth(p)===100;
    document.body.classList.add('adjusting');
    selectTab(panel);
  }
  const destination=el('jump-loading');
  const phoneMapLayout=matchMedia('(max-width: 550px), (max-height: 535px)');
  let jumping=false;
  function jumpFromMap(id,pose){
    const keepPanel=menu.open&&(!el('places').hidden||!el('views').hidden)&&!(mobile&&phoneMapLayout.matches);
    jump(id,pose,keepPanel);
    if(keepPanel){
      if(!el('places').hidden)redrawMap();
      if(!el('views').hidden)refreshViewpoints();
      preview();
    }
  }
  function jump(id,pose,keepMap=false){
    jumping=document.body.dataset.ready==='true';
    endFlight();arrived=false;
    breakdown.reset();patrol.dismiss();
    caught=null;
    stillTime=0;
    const target=pose?{...parkingPose(),...pose}:viewPose(views[id]);
    Object.assign(p,target,{lights:p.lights});
    if(pose)rig.select('chase',p);
    else rig.show(id);
    hud.hidden=false;
    if(menu.open&&!keepMap)menu.close();
    refreshHud();
  }
  function action(cmd,route){
    if(unavailable())return;
    endFlight();
    if(cmd==='camera'||cmd==='tour'||cmd==='start-tour')arrived=false;
    stillTime=0;
    if(cmd==='points')return showMenu(lastMapPanel);
    if(cmd==='map')return showMenu('places');
    if(cmd==='weather')return showMenu('conditions');
    if(cmd==='pause')return showMenu();
    if(cmd==='home')return jump('square');
    if(cmd==='fico')return jump('fico');
    if(cmd==='reveal'){
      if(poster.hit(route))return showPoster();
      if(!hud.hidden)tapEgg(route);
      hud.hidden=false;
      return;
    }
    if(cmd==='expand'){
      if(!document.fullscreenEnabled)return el('install').showModal();
      if(menu.open)menu.close();
      if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});
      else document.documentElement.requestFullscreen().catch(()=>notify('Cijeli zaslon nije dostupan'));
      return;
    }
    if(menu.open)menu.close();
    if(cmd==='hide')hud.hidden=!hud.hidden;
    if(cmd==='camera')notify(rig.cycle(p));
    if(cmd==='uturn'){
      faceBack(p);
      rig.select(rig.state.mode,p);
      notify('Vozilo okrenuto');
    }
    if(cmd==='tour'||cmd==='start-tour'){
      if(broken(p))notify(vehicleName()+' je u kvaru');
      else if(p.guide&&!route) {
        p.guide=0;p.speed=0;p.brake=1;
        notify('Obilazak zaustavljen');
      }else{
        let path;
        if(route==='current'){
          path=randomTour(p);
          route='random';
          if(!path){
            // The climb is a dead end for random rides but has its own downhill guide.
            const road=nearestRoad(p.x,p.z,p.yaw);
            if(driveRoads[road.index]===kunagora)route='map/kunagora';
            else path=randomTour(parkingPose());
          }
        }
        if(route?.startsWith('map/')){
          path=panoramaFrom(route.slice(4));
          if(!path)return;
        }
        const fixed=route&&route!=='random';
        const first=rig.state.spot==='square'&&(!fixed||route==='loop');
        patrol.dismiss();
        caught=null;
        if(fixed)beginTour(p,route,path);
        else beginTour(p,'random',path??wander(p));
        if(first)rig.drive(p);
        else rig.select('chase',p);
        notify('Razgledavanje · strelicama biraš ulicu');
      }
    }
    if(cmd==='lights') {
      toggleLights();
      notify(p.lights?'Svjetla uključena':'Svjetla isključena');
    }
    if(cmd==='signalLeft'||cmd==='signalRight'){
      const dir=cmd==='signalLeft'?-1:1;
      p.indicator=p.indicator===dir?0:dir;
      p.indicatorTurn=false;
    }
    refreshHud();
  }
  for(const button of menu.querySelectorAll('[data-route]')){
    button.addEventListener('click',()=>action('start-tour',button.dataset.route));
  }
  for(const name of ['home','uturn','camera','hide','expand','pause','points','map','tour']){
    el(name).addEventListener('click',()=>action(name));
  }
  // A browser can suppress the click from the first tap after a map drag.
  for(const name of ['close','resume'])onTap(el(name),()=>action(name));
  el('street-map').addEventListener('click',()=>action('map'));
  el('help').addEventListener('click',()=>action('pause'));
  // An iPhone gives a page no fullscreen of its own. Opened from the Home
  // Screen it runs without the browser's bars, so show how to put it there.
  el('expand').hidden=!document.fullscreenEnabled&&(!appleTouch||navigator.standalone===true||matchMedia('(display-mode: standalone)').matches);
  el('install-close').addEventListener('click',()=>el('install').close());
  document.addEventListener('fullscreenchange',()=>{
    // The page rises above a dialog that was already open, which would then
    // block every control from out of sight. Losing focus on the way into
    // fullscreen can open the menu again.
    if(document.fullscreenElement&&menu.open)menu.close();
    el('expand').lastChild.textContent=document.fullscreenElement?'Izađi iz cijelog zaslona':'Cijeli zaslon';
  });
  menu.addEventListener('click',e=>{
    if(e.target!==menu)return;
    const rect=menu.getBoundingClientRect();
    if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)menu.close();
  });
  // Safari on an iPhone has no backdrop here. A tap beside the panel lands on
  // the inert page, and WebKit sends no click for it.
  document.addEventListener('touchend',e=>{
    const panel=poster.open?poster:menu;
    if(!panel.open||e.target!==document.documentElement&&e.target!==document.body||document.querySelector('dialog[open]:not(#menu,#poster)'))return;
    e.preventDefault();
    panel.close();
  },{passive:false});
  menu.addEventListener('close',()=>{
    document.body.classList.remove('adjusting');
    previewPending=false;
    if(!unavailable())canvas.focus({preventScroll:true});
    last=0;
    statsSince=null;
    statsFrames=0;
    sound.setPaused(document.hidden||unavailable());
    queue();
  });

  let pageTopAt=0;
  function resize(reset=true) {
    const w=canvas.clientWidth||innerWidth,h=canvas.clientHeight||innerHeight;
    let density;
    if(resolution==='auto'){
      density=pixelRatio(w,h,devicePixelRatio,compact,light);
      if(light)density=Math.min(density,Math.sqrt(780000/(w*h)));
      if(reset){
        const start=budget.reset(w*h*density*density,light);
        scale=light?1:start;
      }
    }else{
      density=fixedRatio(w,h,devicePixelRatio,resolution);
      scale=1;
    }
    if(reset)world.setDetail(!light&&resolution==='auto'?budget.detail:1);
    renderer.setDrawingBufferSize(w,h,density*scale);
    el('resolution-size').textContent=canvas.width+' × '+canvas.height;
    if(statsResolution)text(statsResolution,context.drawingBufferWidth+'×'+context.drawingBufferHeight);
    for(const button of resolutions){
      const choice=button.dataset.resolution;
      button.setAttribute('aria-pressed',String(choice===resolution));
      button.hidden=choice==='max'&&resolution!=='max'&&fixedRatio(w,h,devicePixelRatio,'high')>=devicePixelRatio;
    }
    viewportWidth=w;
    viewportHeight=framePage(camera,canvas,w,h);
    pageTopAt=scrollY;
  }
  resize();
  let resizePending=false;
  // The picture behind an open dialog takes the new shape too.
  function reshape(){
    resizePending=true;
    if(menu.open||stopped())preview();
  }
  window.addEventListener('resize',reshape);
  // Safari may settle the page's position only after the first frame.
  window.addEventListener('scroll',()=>{if(Math.abs(scrollY-pageTopAt)>1)reshape();},{passive:true});
  canvas.addEventListener('wheel',()=>{stillTime=0;},{passive:true});
  function blur(){
    controls.reset();
    if(!unavailable()&&!menu.open&&!stopped()&&(p.speed||p.guide))showMenu();
  }
  window.addEventListener('blur',blur);
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)blur();
    // iOS may end this page while its driver is in another app. Keep the
    // place for the page Safari loads on return, and drop it if this one lives.
    if(appleTouch&&!contextLost){
      if(document.hidden)keepPlace(true);
      else try{sessionStorage.removeItem(awayPlaceKey);}catch{}
      trailNote(document.hidden?'h':'');
    }
    last=0;
    statsSince=null;
    statsFrames=0;
    sound.setPaused(document.hidden||menu.open||stopped()||unavailable());
    if(!document.hidden)queue();
  });

  let frame=0,idleTimer=0,previewPending=false,prepared=false;
  pauseRendering=()=>{
    cancelAnimationFrame(frame);
    clearTimeout(idleTimer);
    frame=idleTimer=last=0;
    previewPending=false;
    due(0,0);
    controls.reset();
    sound.setPaused(true);
    ambulance.clearLights();patrol.clearLights();
    // The dialog would cover the recovery screen. The next frame reopens it.
    if(ending.open)ending.close();
    caught=null;
    ticket.close();poster.close();
  };
  // A paint or headlight change needs one redraw while paused. Only the
  // weather controls keep a running preview for moving rain and snow.
  const paused=()=>stopped()||menu.open&&el('conditions').hidden;
  function preview(){
    previewPending=true;
    queue();
  }
  // A parked scene can sleep between its wind and weather updates. Wake on
  // input so the first pedal press never has to wait for the next idle frame.
  for(const name of ['keydown','pointerdown','wheel','resize','gamepadconnected']){
    window.addEventListener(name,()=>{if(idleTimer)queue();},{capture:true,passive:true});
  }
  let drawn=0,waiting=false;
  // A sudden change of viewpoint can outrun the scenery prefetch. Keep the
  // previous frame on screen and leave the wait out of the driving clock.
  async function holdView(pending){
    waiting=true;
    const delay=jumping?setTimeout(()=>{destination.hidden=false;},180):undefined;
    try{await pending;}
    finally{
      clearTimeout(delay);
      destination.hidden=true;
      waiting=false;
      last=0;
    }
  }
  function queue(){
    if(idleTimer){clearTimeout(idleTimer);idleTimer=0;}
    if(prepared&&!waiting&&!frame&&!document.hidden&&!failed&&!contextLost&&(previewPending||!paused())){
      frame=requestAnimationFrame(async now=>{
        frame=0;
        try{
          // The first frames draw the sun map and the opening view.
          if(drawn<3)trail('d'+drawn);
          await render(now);
          if(drawn<3)trail('e'+drawn);
          if(++drawn%600===0)trail('t'+drawn/600);
        }
        catch(error){
          if(context.isContextLost())return;
          console.error(error);
          pauseRendering();
          fail('3D prikaz je prekinut. Pokušaj ponovno.');
        }
      });
    }
  }
  async function render(now) {
    if(failed||contextLost)return;
    if(document.hidden||paused()&&!previewPending){
      last=0;
      due(now,0);
      return;
    }
    if(resizePending){resize();resizePending=false;last=0;stillTime=0;}
    if(menu.open||stopped()){
      if(previewPending||due(now,12)){
        previewPending=false;
        time+=last?Math.min(.2,(now-last)/1000):0;
        last=now;
        conditions.apply(world,p);
        world.update(p,time,rig.state.mode);
        rig.update(p,0,time);
        const pending=world.prepare(camera);
        if(pending)await holdView(pending);
        cutaway(camera,world.car.root,rig.orbiting,0);
      }
      queue();
      return;
    }
    const input=controls.read(!p.guide&&intro.hidden);
    const moving=input.steer||input.forward||input.back||input.stop;
    if(moving||rig.state.behind){endFlight();arrived=false;}
    // A guided drive that the driver has stopped waits like a parked car.
    const active=moving||p.guide&&p.pace>0||p.speed||rig.state.held||rig.state.behind||!intro.hidden||rig.state.spot==='nosnja'||patrol.active||breakdown.active;
    const rate=targetRate(light,active||world.waitress.walking,stillTime,
      people.checked||conditions.animated||smokeLevel(p)>0||farming()||p.afloat>0||world.waitress.present,fps);
    if(!due(now,rate)){queue();return;}
    conditions.apply(world,p);
    if(rig.state.flight==null&&!p.speed)world.linkNext(p.x,p.z,now);
    // A key pressed during the lower parked cadence was not held for the
    // whole idle interval. Avoid a sudden jump on that first steering input.
    const dt=last?Math.min(active&&stillTime>=.85?1/rate:.2,Math.max(0,(now-last)/1000)):0;
    last=now;time+=dt;
    stillTime=active?0:stillTime+dt;
    if(moving&&rig.state.spot)rig.drive(p);
    const previousX=p.x,previousZ=p.z,previousYaw=p.yaw,previousClock=p.clock??0;
    const guide=p.guide;
    const event=advance(p,input,dt);
    answerChoice();
    const holding=!!p.guide&&!p.pace&&!p.speed;
    if(holding&&!held)notify(vehicleName()+' čeka · dodaj gas za nastavak');
    held=holding;
    let incident,wrongWay=false;
    if(event==='bump')sound.bump(p.impact);
    else if(p.cushionImpact)sound.bump(p.cushionImpact);
    else if(p.thud)sound.bump(p.thud,true);
    if(event==='home'){jump('square');notify('Povratak na trg');}
    else if(event==='centre'){arrived=true;notify('Povratak do crkve');}
    else if(event==='panorama'){
      arrived=true;
      // The tower is high on the driver's left, outside the windscreen.
      // Show the entire court only after a completed climb. Keep the car
      // at its actual stop so the next pedal press resumes free driving.
      if(guide?.arrival){
        const end=guide.pose(guide.length);
        if(Math.hypot(p.x-end.x,p.z-end.z)<.2)rig.show(guide.arrival);
      }
      notify('Panoramska vožnja završena');
    }
    else {
      const crash=event==='bump'&&p.impact>=4.5;
      wrongWay=droveWrongWay(previousX,previousZ,p);
      if(crash||wrongWay||ranGajevaRed(previousX,previousZ,previousYaw,previousClock,p)){
        incident=crash?'Policija: stanite sa strane. '+vehicleName()+' ide u zapisnik.'
          :wrongWay?'Policija: zabranjen smjer vrijedi i za '+(farming()?'traktor.':'Fiću.')
          :farming()?'Policija: crveno vrijedi i za traktor.':'Policija: crveno vrijedi i za Fiću.';
      }
    }
    // Saving, recovery and explicit pixel budgets keep a single buffer size.
    const adaptive=!light&&resolution==='auto';
    const nextScale=adaptive?budget.update(dt,active,fps):1;
    world.setDetail(adaptive?budget.detail:1);
    if(scale!==nextScale){
      scale=nextScale;
      resize(false);
    }
    const free=intro.hidden&&!rig.state.spot&&!patrol.active&&!breakdown.active&&!(p.afloat>.5);
    const offer=offers.update(p,input,dt,free&&carOptions.hidden);
    if(offer!==asked)showOffer(offer);
    const cockpit=rig.state.mode==='cockpit'&&!rig.state.behind;
    const mode=rig.state.behind&&rig.state.mode==='cockpit'?'road':rig.state.mode;
    world.update(p,time,mode);
    world.waitress.update(p,time,dt,free&&!broken(p));
    rig.update(p,dt,time);
    if(breakdown.active)caught=null;
    else if(!caught&&intro.hidden){
      const reading=speedReading({x:previousX,z:previousZ},p);
      if(reading){
        const stamp=ticketStamp();
        trailNote('T');
        const picture=photograph(ticket.photo,p,reading,stamp);
        if(picture)await holdView(picture);
        caught={reading,stamp,vehicle:vehicleName(),farm:farming(),at:time+1.1};
        notify('Kamera: '+reading.speed+' km/h, ograničenje '+reading.limit,'camera');
      }
    }
    if(incident&&!broken(p)&&patrol.respond(p,time,wrongWay))notify(incident,'police');
    else incident=null;
    patrol.update(time,p,world.night);
    if(intro.hidden){
      const {stage}=symptoms(p);
      if(breakdown.update(p,time)==='broken'){
        p.indicator=0;
        const cause=p.cushionImpact?impactSpeed(p.cushionImpact)+'Puknuo je ovjes.':vehicleName()+' je stao.';
        notify(cause+' Hitna je na putu.','ambulance');
      }else if(p.cushionImpact&&!incident){
        notify(impactSpeed(p.cushionImpact)+(p.cushionImpact>looseWheelSpeed?'Kotači se odvajaju!':'Oštećen je ovjes!'));
      }else if(stage>damageStage&&stage<3&&!incident){
        notify(vehicleName()+(stage===1?' je oštećen i slabije vuče':' je teško oštećen i jedva ide'));
      }
      damageStage=stage;
      ambulance.update(time,p,world.night);
    }
    if(!intro.hidden){
      if(rig.state.flight==null)endFlight();
      else{
        intro.classList.toggle('passed',rig.state.flight>3.9);
        progress.style.strokeDasharray=(rig.state.flight/flightLength*100)+' 101';
      }
    }
    const pending=world.prepare(camera);
    if(pending)await holdView(pending);
    jumping=false;
    if(!hud.hidden)navigation(p);
    sound.update(p,input,cockpit);
    refreshHud();
    // The open tractor has no mirrors to fill.
    const mirrors=cockpit&&!farming();
    if(mirrors)mirror(p,time,!mirrorMode,patrol.active||ambulance.active);
    mirrorMode=mirrors;
    cutaway(camera,world.car.root,rig.orbiting,dt);
    if(statsFps&&!hud.hidden)sampleStats();
    if(lastShow&&(p.x!==lastShow.x||p.z!==lastShow.z))lastShow=null;
    if(!lastShow&&!caught&&stillTime>=2&&stillTime-dt<2&&!p.guide&&!asked&&!p.afloat&&
      valleyView(p,camera))celebrate();
    poster.update(viewportWidth,viewportHeight);
    if(!hud.hidden){
      updateKlet(viewportWidth,viewportHeight);
      updateOrder(viewportWidth,viewportHeight);
    }
    if(unavailable()){
      // Keep the cover up until Safari finishes the first full-size picture.
      if(appleTouch&&profile==='saving')context.finish();
      if(context.isContextLost())return;
      // Whether this drive has the side roads of Kostel and Plemenšćina.
      document.body.dataset.sideRoads=sideRoads?'on':'off';
      document.body.dataset.ready='true';
      shownAt=Date.now();
      report(1);
      canvas.inert=hud.inert=intro.inert=false;
      retry.hidden=true;
      sound.setPaused(false);
      loading.classList.add('out');
      loadingTimer=setTimeout(()=>{loading.hidden=true;},500);
      canvas.focus({preventScroll:true});
      // The models follow the first view, so they never delay the start. A
      // launch after lost graphics goes without them to spare memory.
      if(settings.people===true&&!light&&!people.checked)changePeople(true);
    }
    if(breakdown.ended){
      // Hold this last frame behind the dialog.
      controls.reset();
      sound.setPaused(true);
      text(ending.querySelector('p'),(ambulance.arrived?'Hitna je stigla. ':'')+vehicleName()+' više ne može dalje.');
      ending.showModal();
      return;
    }
    if(caught&&time>=caught.at&&intro.hidden){
      const {reading,vehicle,farm,stamp}=caught;
      caught=null;
      holdDrive();
      ticket.show(reading,vehicle,farm,stamp);
      return;
    }
    // Gamepads need polling. Otherwise wake just before the target repaint.
    if(rate<=20&&!controls.gamepad){
      idleTimer=setTimeout(queue,Math.max(0,1000/rate-22-(performance.now()-now)));
    }else queue();
  }
  if(greetingPark){
    // Shared greetings always begin at the overlook, even on a return visit.
    Object.assign(p,greetingPark);
    rig.select('chase',p);
  }else if(resumed){
    if(Number.isFinite(resumed.fico)&&resumed.fico>=0&&resumed.fico<100){
      p.health=resumed.fico;
      p.looseWheels=resumed.looseWheels===true;
    }
    if(Number.isFinite(resumed.tractor)&&resumed.tractor>=0&&resumed.tractor<100)p.garage={tractor:resumed.tractor};
    if(resumed.vehicle==='tractor'){
      drive('tractor');
      if(resumed.chosen)offers.choose('tractor');
    }
    damageStage=symptoms(p).stage;
    const fromMap=typeof resumed.route==='string'&&resumed.route.startsWith('map/');
    const guide=fromMap?panoramaFrom(resumed.route.slice(4)):null;
    // A random drive carries on from where it was, along streets of its
    // own choosing.
    if(resumed.route==='random')beginTour(p,'random',wander(resumed));
    else if(resumed.route&&(!fromMap||guide))resumeTour(p,resumed.route,resumed.distance,guide);
    else Object.assign(p,{x:resumed.x,z:resumed.z,yaw:resumed.yaw});
    rig.select('chase',p);
  }else if(initialView&&Object.hasOwn(views,initialView)){
    // The dedicated costume close-up is an explicit, one-visit opt-in.
    if(initialView==='nosnja')await changePeople(true);
    if(initialView!=='nosnja'||canViewCostume)jump(initialView);
  }else if(!light&&!matchMedia('(prefers-reduced-motion: reduce)').matches&&!params.has('bozic'))beginFlight();
  hud.hidden=!intro.hidden;
  report(.96);
  const painted=()=>new Promise(resolve=>requestAnimationFrame(resolve));
  let launchViews=[];
  if(!contextLost&&!context.isContextLost()){
    conditions.apply(world,p);
    trail('c');
    if(appleTouch){
      // Winter meshes and festive decorations are built by apply(). Give
      // the browser a frame before submitting the first batch of uploads.
      await painted();
      // Hand the town's arrays and sheets to the graphics card now. Safari
      // ends a page that holds them, and sending them on the move stalls it.
      let portion=0;
      await world.sendStatic(()=>{trail('u'+ ++portion);return painted();});
      trail('s');
      if(contextLost||context.isContextLost())return;
      // Link what the opening shows: the flight from above the town, a few
      // moments apart, and the view the drive starts in.
      const scout=createRig(world.car),aspect=canvas.clientWidth/canvas.clientHeight;
      const look=(from,dt)=>()=>{
        from.update(p,dt);
        if(from===scout&&aspect>0){scout.camera.aspect=aspect;scout.camera.updateProjectionMatrix();}
        return from.camera;
      };
      const shots=[];
      world.update(p,0,'chase');
      if(rig.state.flight!=null){
        scout.flyover(p);
        for(let t=0;t<flightLength;t+=.6)shots.push(look(scout,t?.6:0));
        shots.push(()=>{scout.select('chase',p);return look(scout,0)();});
      }else{
        // The shared midnight link skips the normal introductory flight.
        // Warm the square and tower approach behind its loading screen.
        if(greetingPark){
          const eye=camera.clone();
          eye.position.set(-80,42,-62);
          eye.lookAt(-14,10,89);
          eye.fov=94;
          eye.updateProjectionMatrix();
          shots.push(()=>eye);
        }
        shots.push(look(rig,0));
        // The saving link skips the flight, so its opening camera never
        // sees the street behind the car until the first tap on Tour or Gas.
        if(profile==='saving'&&rig.state.spot==='square'){
          scout.select('chase',p);
          shots.push(look(scout,0));
        }
      }
      await world.linkViews(shots.map((shot,index)=>()=>{trail('l'+index);return shot();}));
      // The first turn out of the square reveals the valley fields just
      // beyond both opening views. Prepare their shared shader before moving.
      if(profile==='saving'&&rig.state.spot==='square'){
        const crops=world.scene.getObjectByName('Valley crops');
        if(crops?.visible&&crops.parent.visible)await finish.prepare(world.scene,camera,crops);
      }
      trail('k');
      launchViews=shots.length>1?[shots.at(-1),shots[0]]:shots;
    }else{
      world.update(p,0,'chase');
      rig.update(p,0);
      world.prepare(camera);
      await finish.prepare(world.scene,camera);
    }
  }
  // A crash can introduce dented bodywork on both cars and a response
  // vehicle in one frame. Link just these programs in small batches, with
  // the same lights and render target as the drive. Keep recovery lean.
  if(!light){
    let model=0;
    for(const models of [world.impactModels,patrol.prepare,ambulance.prepare]){
      if(contextLost||context.isContextLost())break;
      trail('i'+ ++model);
      await finish.prepare(world.scene,camera,models());
    }
  }
  report(.98);
  // An iPhone draws its launch views a few meshes at a time under the
  // loading screen, sun map included, so the first frame of the drive has
  // nothing left for the graphics process to prepare. See warm.js.
  if(appleTouch&&ahead&&launchViews.length&&!contextLost&&!context.isContextLost()){
    const viewport=renderer.getViewport(new Vector4()),warmed=new Set();
    try{
      renderer.setViewport(0,0,1,1);
      for(const view of launchViews){
        const eye=view();
        await world.prepare(eye);
        await warmUp({scene:world.scene,done:warmed,pause:painted,lost:()=>contextLost||context.isContextLost(),
          draw(){
            renderer.shadowMap.needsUpdate=true;
            finish(world.scene,eye);
          },
          // Both calls return only when the graphics process has caught up.
          settle(){
            context.finish();
            context.getError();
          },
          mark:at=>trail('w'+at)});
      }
    }finally{
      renderer.setViewport(viewport);
      renderer.shadowMap.needsUpdate=true;
    }
    trail('v');
  }
  // Starting from the square can introduce a hundred textures and a full
  // street of geometry in one frame. Upload the starting chase view under
  // the loading screen with a tiny viewport. The real first camera
  // still decides what goes in the cached sun map.
  if(compact&&!light&&!contextLost&&!context.isContextLost()&&
      (rig.state.flight!=null||rig.state.spot==='square')){
    const chase=createRig(world.car);
    chase.camera.copy(camera);
    chase.select('chase',p);
    chase.update(p,0);
    world.update(p,0,'chase');
    await world.prepare(chase.camera);
    const viewport=renderer.getViewport(new Vector4());
    const shadow=renderer.shadowMap.needsUpdate;
    trail('f');
    try{
      renderer.shadowMap.needsUpdate=false;
      renderer.setViewport(0,0,1,1);
      finish(world.scene,chase.camera);
    }finally{
      renderer.setViewport(viewport);
      renderer.shadowMap.needsUpdate=shadow;
    }
  }
  trail('r');
  prepared=true;
  queue();
  // `zaliha` in the address measures how much room the drive has left.
  const reserve=new URLSearchParams(location.search).get('zaliha');
  if(reserve!==null){
    const board=document.createElement('p');
    board.id='reserve';
    document.body.append(board);
    measureReserve(renderer.getContext(),trailNote,{kind:reserve,show:(total,end)=>{
      board.textContent=end==='limit'?`Zaliha je veća od ${total} MB.`:end==='lost'?`Prikaz je prekinut na ${total} MB.`:`Mjerenje zalihe: ${total} MB`;
    }});
  }
}

export function startDrive(profile,meter){
  updateMeter=meter;
  return start(profile).finally(endPacking).catch(error=>{
    // The recovery screen is already up, or the page is leaving.
    if(error===interrupted){abandon=false;return;}
    console.error(error);
    if(!failed)fail('Učitavanje nije uspjelo. Provjeri vezu i pokušaj ponovno.');
  });
}
