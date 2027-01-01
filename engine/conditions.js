import {readWeatherLink,weatherLink} from './weather-link.js';
import {presets,presetLabels,sceneWeather,observedWeather,weatherName,clockText} from './climate.js';
import {makeRoom} from './driving.js';
import {resource} from './materials.js';

const byId=id=>document.getElementById(id);
const pad=value=>String(value).padStart(2,'0');
const percent=v=>Math.round(v*100)+' %';
const controls=[
  ['minutes','Doba dana',1439,1,v=>pad(Math.floor(v/60))+':'+pad(v%60)],
  ['cloud','Oblaci',1,.01,percent],['haze','Magla',1,.01,percent],
  ['rain','Kiša',1,.01,percent],['snow','Snijeg',1,.01,percent],
  ['depth','Snježni pokrivač',1,.01,percent],['wet','Mokra cesta',1,.01,percent],
  ['wind','Vjetar',80,1,v=>Math.round(v)+' km/h']
];

// Live mode has no image feed in the browser. The portal makes a small set
// of light measurements on its existing local Centar and Klet frames.
// `restart` starts the page again for a device that holds one season's town.
export function createConditions(restart=null) {
  const toolbar=byId('weather'),kinds=byId('weather-kinds'),sliders=byId('sliders');
  const winter=byId('winter'),christmas=byId('christmas');
  const summary=byId('sky-summary'),readings=byId('measurements'),sources=byId('weather-sources');
  // The opening choice and shared links use the same weather parameters.
  const config=readWeatherLink(new URLSearchParams(location.search))??
    {key:'sun',values:{...presets.sun},decorations:false};
  const fields=[];
  let observations=null,receivedAt=0,pending=false,nextCheck=0,dirty=true,asked=false,season=null;
  const manual=()=>config.key!=='live';
  function measure(){
    if(!observations)return null;
    const now=observations.now+(Date.now()-receivedAt)*.001;
    return observedWeather(observations,now);
  }
  function displayWeather(w){
    const station=w.station;
    document.body.dataset.weather=manual()?config.key:w.live?'live':'unavailable';
    document.body.dataset.christmas=w.christmas?'on':'off';
    toolbar.title=(manual()?presetLabels[config.key]:w.live?'Uživo':'Vrijeme uživo nije dostupno')+' · '+weatherName(w)+' (V)';
    toolbar.querySelector('use').setAttribute('href',manual()?'#i-'+config.key:'#i-weather');
    // Old weather links still load their exact settings. Show the season
    // they use, including Christmas with the winter trees enabled.
    const selected=!manual()?'live':w.winter?'snow':w.autumn?'autumn':'sun';
    for(const tab of kinds.children)tab.setAttribute('aria-pressed',String(tab.dataset.preset===selected));
    byId('weather-readings').hidden=manual();
    byId('season-setting').hidden=sliders.hidden=!manual();
    for(const [name,input,out,show] of fields){
      input.value=String(config.values[name]);
      out.textContent=show(config.values[name]);
      input.setAttribute('aria-valuetext',out.textContent);
    }
    winter.checked=w.winter;
    christmas.checked=w.christmas;
    if(manual())return;
    if(!w.live) {
      summary.textContent=pending?'Provjera uvjeta…':'Nema svježih mjerenja';
      readings.textContent='Privremeno je uključeno sunčano vrijeme.';
      sources.textContent='Podaci se osvježavaju automatski.';
      return;
    }
    const number=(x,n=1)=>x.toFixed(n).replace('.',',');
    summary.textContent=[weatherName(w),station?number(station.temperature)+' °C':'',clockText(w.time)].filter(Boolean).join(' · ');
    readings.textContent=station?'Vlaga '+station.humidity+' % · Vjetar '+number(w.wind,0)+' km/h · Oborine '+number(station.rainRate)+' mm/h':'Podaci meteorološke postaje nisu dostupni.';
    const list=[];
    for(const [name,data] of [['Meteo',station],['Centar',w.centar],['Klet',w.klet]])if(data)list.push(name+' '+clockText(data.at));
    sources.textContent=list.join(' · ')+(w.centar||w.klet?' · Vidljivost je procijenjena iz snimaka.':'');
  }
  const share=byId('share-weather'),copy=byId('weather-link');
  let linkTimer;
  function updateLink(){
    clearTimeout(linkTimer);
    const url=weatherLink(location.href,config);
    if(url!==location.href){
      try{history.replaceState(history.state,'',url);}catch{}
    }
    return url;
  }
  share.onclick=async()=>{
    const url=updateLink();
    if(navigator.share){
      try{
        await navigator.share({title:'Lepoglava · '+presetLabels[config.key],url});
        return;
      }catch(error){if(error.name==='AbortError')return;}
    }
    try{
      await navigator.clipboard.writeText(url);
      share.querySelector('span').textContent='Kopirano';
    }catch{
      copy.value=url;copy.hidden=false;copy.focus();copy.select();
    }
  };
  function change(sliding=false) {
    dirty=asked=true;
    copy.hidden=true;
    share.querySelector('span').textContent='Podijeli';
    // Keep History API calls under Safari's limit while a slider is dragged.
    clearTimeout(linkTimer);
    if(sliding)linkTimer=setTimeout(updateLink,180);
    else updateLink();
  }
  async function refresh(){
    if(document.hidden||manual()||pending||Date.now()<nextCheck)return;
    pending=true;
    nextCheck=Date.now()+60000;
    const abort=new AbortController();
    const timeout=setTimeout(()=>abort.abort(),4800);
    try{
      const response=await fetch('./vrijeme.php',{signal:abort.signal,cache:'no-store',credentials:'omit'});
      if(!response.ok)throw Error('Weather service unavailable');
      const data=await response.json();
      if(Number.isFinite(data?.now)&&data.now>1e9&&data.now<1e10){
        observations=data;
        receivedAt=Date.now();
      }
    }catch{
      // The client continues aging the last sample until each source expires.
    }finally{
      clearTimeout(timeout);
      pending=false;
      if(!manual())dirty=true;
    }
  }
  for(const key of ['live','sun','autumn','snow']){
    const tab=document.createElement('button');
    const preview=document.createElement('span'),image=new Image(384,192);
    preview.className='weather-preview';
    image.alt='';
    image.loading='lazy';
    image.decoding='async';
    image.src=key==='live'?byId('opening-weather').querySelector('[data-weather=live] img').dataset.src:resource('weather-'+key+'.webp');
    preview.append(image);
    const label=document.createElement('span');
    label.className='weather-label';
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    const use=document.createElementNS(svg.namespaceURI,'use');
    use.setAttribute('href','#i-'+key);
    svg.setAttribute('aria-hidden','true');
    svg.append(use);
    label.append(svg,presetLabels[key]);
    tab.append(preview,label);
    tab.dataset.preset=key;
    tab.onclick=()=>{
      config.key=key;
      config.decorations=key==='live'?null:key==='snow';
      if(key!=='live')config.values={...presets[key]};
      else refresh();
      change();
    };
    kinds.append(tab);
  }
  for(const [name,label,max,step,show] of controls){
    const row=document.createElement('label');
    const input=document.createElement('input'),out=document.createElement('output');
    input.type='range';input.min='0';input.max=String(max);input.step=String(step);
    input.id='sky-'+name;
    input.setAttribute('aria-label',label);
    out.setAttribute('for',input.id);
    input.oninput=()=>{
      config.values[name]=Number(input.value);
      if(name==='rain'&&config.values.rain>.01)config.values.wet=Math.max(config.values.wet,Math.round(100*Math.sqrt(config.values.rain))*.01);
      out.textContent=show(config.values[name]);
      change(true);
    };
    input.onchange=updateLink;
    row.append(label,input,out);
    sliders.append(row);
    fields.push([name,input,out,show]);
  }
  winter.onchange=()=>{config.values.winter=winter.checked;change();};
  christmas.onchange=()=>{
    config.decorations=christmas.checked;
    if(!christmas.checked&&config.key==='bozic'){
      config.key='snow';delete config.values.christmas;
    }
    change();
  };
  document.addEventListener('visibilitychange',()=>{
    if(!document.hidden){dirty=true;refresh();}
  });
  refresh();
  let animated=false,autoLights=false;
  return {
    updateLink,
    get autoLights(){return autoLights;},
    get animated(){return animated;},
    // The time of day in the scene, unless it follows the real clock.
    get minutes(){return manual()?config.values.minutes:undefined;},
    apply(world,p){
      if(!manual()&&!pending&&Date.now()>=nextCheck)refresh();
      if(!dirty)return;
      dirty=false;
      const w=manual()?sceneWeather(config.values):measure()??sceneWeather(presets.sun);
      w.christmas=config.decorations??Boolean(w.christmas);
      // Winter trees and decorations are built when first shown, beside the
      // summer ones. A phone has no room for both, so a season its driver
      // asks for starts the page again with that season alone.
      const next=(w.winter?1:0)+(w.christmas?2:0),chosen=asked;
      asked=false;
      if(restart&&chosen&&season!==null&&next!==season){restart();return;}
      season=next;
      animated=w.snow>.005||w.rain>.005;
      p.wet=w.wet;
      p.depth=w.depth;
      autoLights=w.solar.night>.24||w.haze>.49||w.rain>.45||w.snow>.4;
      p.lights=p.manualLights??autoLights;
      displayWeather(w);
      world.weather(w);
      makeRoom(p);
    }
  };
}
