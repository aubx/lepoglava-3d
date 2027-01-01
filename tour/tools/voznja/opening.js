import {livePreview} from './season-calendar.js';
import {loadingMeter} from './loading-meter.js';
import {linkedPreset,presetUrl} from './weather-params.js';
import {appleTouch,launchProfile,recoveryKey} from './graphics.js';
import {storageKey} from './storage-key.js';
import {savedSettings,saveSafeGraphics,saveSetting} from './preferences.js';

// Safari can zoom the page itself, including over the picker and dialogs.
for(const name of ['gesturestart','gesturechange']){
  document.addEventListener(name,event=>event.preventDefault(),{passive:false});
}

// Cover long presses before the drive loads and in dialogs outside #drive.
// The fallback share link needs native selection and Copy.
for(const name of ['selectstart','contextmenu','dragstart']){
  document.addEventListener(name,event=>{
    if(event.target.id!=='weather-link')event.preventDefault();
  },{capture:true});
}

const picker=document.getElementById('opening-weather');
const liveImage=picker.querySelector('[data-weather=live] img');
liveImage.dataset.src=liveImage.dataset[livePreview(Date.now()/1000)];
const progress=document.getElementById('opening-progress');
const entry=document.getElementById('drive-entry');
// Safari ran out of memory with all the side-road extensions loaded. Keep
// the Kunagora climb available on its own in the smaller phone scene.
const phone=/iPhone|iPod/.test(navigator.userAgent);
const loadModule=light=>{
  const allowSideRoads=root.dataset.sideRoads!=='off'&&params.get('sporedne')!=='ne';
  globalThis.__kunagoraRoads=allowSideRoads;
  globalThis.__sideRoads=allowSideRoads&&!(appleTouch&&light||phone&&params.get('sporedne')!=='da');
  globalThis.__sideScenery=!phone;
  return import(new URL(entry.dataset.drive,document.baseURI).href);
};
const retry=document.getElementById('retry');
const launchKey=storageKey('active-graphics');
// index.php gives Safari on an iPhone a page that runs on under the clock and
// the toolbar. Hold it at the scroll position that shows it there.
const root=document.documentElement;
if(root.classList.contains('under-bar')){
  history.scrollRestoration='manual';
  const settle=()=>{
    const top=parseFloat(getComputedStyle(root).getPropertyValue('--above'))||0;
    if(Math.abs(scrollY-top)>.5&&(visualViewport?.scale??1)<1.01)scrollTo(0,top);
  };
  settle();
  for(const event of ['load','pageshow','resize','scroll'])addEventListener(event,settle,{passive:true});
}
const reloading=appleTouch&&performance.getEntriesByType('navigation')[0]?.type==='reload';
const lastMode=storageKey('last-graphics');
const safe=savedSettings().safeGraphics;
// When a drive in this tab was last left, by a reload, another address or
// another season. Its memory comes back later than its graphics.
const leftKey=storageKey('left');
let previous=null,contextLost=false,activeGraphics=null,leftAt=0;
try{contextLost=sessionStorage.getItem(recoveryKey)==='on';}catch{}
if(appleTouch){
  try{
    leftAt=Number(sessionStorage.getItem(leftKey))||0;
    sessionStorage.removeItem(leftKey);
    previous=sessionStorage.getItem(launchKey);
    contextLost||=reloading&&safe!==false&&sessionStorage.getItem(lastMode)==='recovery';
    sessionStorage.removeItem(lastMode);
  }catch{}
  // A killed web process cannot clear its marker. Orderly navigation can,
  // including when this document moves into the back-forward cache.
  addEventListener('pagehide',()=>{
    if(activeGraphics)try{
      sessionStorage.setItem(lastMode,activeGraphics);
      sessionStorage.setItem(leftKey,String(Date.now()));
      sessionStorage.removeItem(launchKey);
    }catch{}
  });
  addEventListener('pageshow',event=>{
    if(event.persisted&&activeGraphics)markGraphics(activeGraphics);
  });
}
// iOS ends a page that holds a whole town while its driver is in another
// app, and Safari loads it again on return. That is no failed launch: the
// drive starts again as it was, without asking.
const awayKey=storageKey('away');
let away=false;
if(appleTouch){
  try{
    away=sessionStorage.getItem(awayKey)==='on'&&Boolean(previous)&&!contextLost;
    sessionStorage.removeItem(awayKey);
    // The place that page kept is where this one resumes, and only then.
    const place=sessionStorage.getItem(storageKey('away-place'));
    sessionStorage.removeItem(storageKey('away-place'));
    if(away&&place)sessionStorage.setItem(storageKey('resume'),place);
  }catch{}
  document.addEventListener('visibilitychange',()=>{
    try{
      if(document.hidden&&activeGraphics)sessionStorage.setItem(awayKey,'on');
      else sessionStorage.removeItem(awayKey);
    }catch{}
  });
}
const params=new URLSearchParams(location.search);
const initial=safe===true||params.get('grafika')==='sigurno'?'recovery':
  launchProfile({saving:params.get('grafika')==='stednja',previous,away,contextLost});
const safeLink=document.getElementById('safe-start');
safeLink.hidden=initial==='recovery';

function markGraphics(mode){
  if(!appleTouch)return;
  activeGraphics=mode;
  try{sessionStorage.setItem(launchKey,mode);}catch{}
}

async function loadDrive(profile=initial){
  const reduced=profile!=='normal';
  picker.hidden=!picker.dataset.selected;
  progress.hidden=false;
  retry.hidden=true;
  safeLink.hidden=profile==='recovery';
  if(profile==='recovery')saveSafeGraphics();
  markGraphics(profile);
  try{sessionStorage.removeItem(recoveryKey);}catch{}
  let meter;
  try{
    meter=loadingMeter(document.getElementById('progress'),document.getElementById('stage'),
      storageKey(profile==='saving'?'load-saving':reduced?'load-light':'load-full'),appleTouch,profile==='recovery');
    meter(0);
    // Show the choice and the loading bar before the town's code takes the
    // main thread. A hidden tab paints nothing, so the wait has a limit.
    await new Promise(resolve=>{
      const timer=setTimeout(resolve,250);
      requestAnimationFrame(()=>requestAnimationFrame(()=>{clearTimeout(timer);resolve();}));
    });
    // On reload let the outgoing document release its graphics before
    // importing the town. A tab restored from cache keeps its own renderer.
    // A drive left in this tab a moment ago held a whole town, whichever
    // way it was left. Two towns at once are more than a phone allows.
    const recent=Date.now()-leftAt<20000;
    if(reloading||recent){
      if(document.readyState!=='complete')await new Promise(resolve=>addEventListener('load',resolve,{once:true}));
      await new Promise(resolve=>setTimeout(resolve,recent?3000:750));
    }
    const drive=await loadModule(reduced);
    await drive.startDrive(profile,meter);
  }catch(error){
    meter?.stop();
    console.error(error);
    document.getElementById('progress').hidden=true;
    document.getElementById('stage').textContent='Učitavanje nije uspjelo. Provjeri vezu i pokušaj ponovno.';
    retry.href=location.pathname+location.search;
    retry.hidden=false;
    retry.focus();
  }
}

if(previous&&!away&&linkedPreset(params)){
  // Let the driver start deliberately after any interrupted launch.
  // A browser replaying the navigation must never start another crash loop.
  document.getElementById('progress').hidden=true;
  document.getElementById('stage').textContent='Došlo je do greške. Odaberi kako želiš nastaviti.';
  // Each choice says in a line what the driver gets and what it may cost.
  const choice=(link,title,note)=>{
    const name=document.createElement('strong'),line=document.createElement('small');
    name.textContent=title;
    line.textContent=note;
    link.className='choice';
    link.replaceChildren(name,line);
  };
  choice(retry,'Lakši prikaz','Vraća nižu rezoluciju i 30 fps. Ostaje uključen do promjene u postavkama.');
  retry.hidden=false;
  const full=retry.cloneNode(false);
  full.id='retry-full';
  choice(full,'Puni prikaz','Sve pojedinosti i uvodni prelet. Na nekim se mobitelima greška može ponoviti.');
  retry.after(full);
  // Where the interrupted launch stopped, for a driver to pass on.
  let trail=null;
  try{trail=sessionStorage.getItem(storageKey('trail'));}catch{}
  const mark=document.createElement('small');
  mark.id='trail';
  mark.textContent=trail?'Oznaka greške: '+trail:'';
  full.after(mark);
  // The steps before it and the device, for a driver to copy into a report.
  const copy=document.createElement('button');
  copy.id='trail-copy';
  copy.type='button';
  copy.textContent='Kopiraj podatke o grešci';
  copy.hidden=!trail;
  copy.addEventListener('click',async()=>{
    let list='';
    try{list=sessionStorage.getItem(storageKey('trail-list'))??'';}catch{}
    const version=new URL(entry.dataset.drive,document.baseURI).searchParams.get('v')??'';
    const text=['Pregrada, vožnja gradom: podaci o grešci',
      mark.textContent,
      'Izdanje: '+version+' '+location.pathname+location.search,
      'Vrijeme: '+new Date().toISOString(),
      'Uređaj: '+navigator.userAgent,
      `Zaslon: ${screen.width}x${screen.height} @${devicePixelRatio}, prozor ${innerWidth}x${innerHeight}`,
      'Koraci (prikaz i postotak, korak, sekunda; b međuspremnici, t teksture, r ciljevi: broj/MB; c platno):',
      list].join('\n');
    let done=false;
    try{
      await navigator.clipboard.writeText(text);
      done=true;
    }catch{
      // Without the clipboard, put the text where it can be selected by hand.
      const area=document.createElement('textarea');
      area.id='trail-text';
      area.readOnly=true;
      area.value=text;
      copy.after(area);
      area.select();
      try{done=document.execCommand('copy');}catch{}
      if(done)area.remove();
    }
    copy.textContent=done?'Kopirano':'Označi i kopiraj tekst ispod';
  });
  mark.after(copy);
  const choices=new AbortController();
  for(const button of [retry,full]){
    button.addEventListener('click',event=>{
      event.preventDefault();
      choices.abort();
      full.remove();
      mark.remove();
      copy.remove();
      document.getElementById('trail-text')?.remove();
      retry.className='';
      retry.textContent='Pokušaj ponovno';
      document.getElementById('progress').hidden=false;
      if(button===full)saveSetting('safeGraphics',false);
      loadDrive(button===retry?'recovery':'normal');
    },{signal:choices.signal});
  }
}else if(linkedPreset(params)){
  loadDrive();
}else{
  progress.hidden=true;
  picker.hidden=false;
  if(initial==='recovery')document.getElementById('opening-prompt').textContent='Lakši prikaz · 30 fps · Odaberi vrijeme';
  for(const image of picker.querySelectorAll('img[data-src]'))image.src=image.dataset.src;
  // Give the chooser a paint before decoding anything from the 3D scene.
  requestAnimationFrame(()=>requestAnimationFrame(()=>{
    if(picker.hidden||picker.dataset.selected||initial!=='normal'||reloading)return;
    if(appleTouch||matchMedia('(pointer:coarse)').matches){
      // Running the town's code holds a phone's main thread for seconds, and
      // a tap on a scene made meanwhile waited for it. A phone or tablet
      // only downloads the code here and runs it once a scene is chosen.
      const link=document.createElement('link');
      link.rel='modulepreload';
      link.href=new URL(entry.dataset.drive,document.baseURI).href;
      document.head.append(link);
      return;
    }
    markGraphics('normal');
    loadModule(false).then(drive=>{if(!picker.hidden&&!picker.dataset.selected)return drive.preloadDrive();}).catch(()=>{});
  }));
  picker.addEventListener('click',event=>{
    const button=event.target.closest('button[data-weather]');
    if(!button||picker.hidden||picker.dataset.selected)return;
    const key=button.dataset.weather;
    const url=presetUrl(location.href,key);
    picker.dataset.selected=key;
    button.setAttribute('aria-current','true');
    button.querySelector('use').setAttribute('href','#i-check');
    for(const choice of picker.querySelectorAll('button'))choice.disabled=true;
    document.getElementById('opening-prompt').textContent=button.textContent.trim();
    try{history.replaceState(history.state,'',url);}
    catch{location.replace(url);return;}
    loadDrive();
  });
  // Focus the group, because a ring on the first card reads as a selection.
  picker.focus({preventScroll:true});
}
