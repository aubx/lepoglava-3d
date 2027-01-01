import {seasonal} from './season-calendar.js';
export {seasonal};
import {clamp,mix,smooth,TAU} from './site.js';

const deg=Math.PI/180;
const {sin,cos}=Math;
const timezone='Europe/Zagreb';
const localClock=new Intl.DateTimeFormat('en-GB',{timeZone:timezone,hour12:false,hour:'2-digit',minute:'2-digit'});
const localDate=new Intl.DateTimeFormat('en-GB',{timeZone:timezone,day:'2-digit',month:'2-digit',year:'numeric'});
export const clockText=seconds=>localClock.format(seconds*1000);
export const dateText=seconds=>localDate.format(seconds*1000).replaceAll('/','.')+'.';
export const presetLabels={live:'Trenutno',sun:'Ljeto',cloud:'Oblačno',fog:'Magla',rain:'Kiša',snow:'Zima',autumn:'Jesen',bozic:'Božić na trgu'};

// NOAA fractional-year approximation. Inputs are UTC instants, independent
// of the device's timezone. In the town coordinate system +Z faces south.
export function solar(seconds) {
  const d=new Date(seconds*1000),year=d.getUTCFullYear();
  const start=Date.UTC(year,0,1)/1000,end=Date.UTC(year+1,0,1)/1000;
  const g=TAU*(seconds-start-43200)/(end-start);
  const correction=229.18*(.000075+.001868*cos(g)-.032077*sin(g)-.014615*cos(2*g)-.040849*sin(2*g));
  const tilt=.006918-.399912*cos(g)+.070257*sin(g)-.006758*cos(2*g)+.000907*sin(2*g)-.002697*cos(3*g)+.00148*sin(3*g);
  const lat=46.165*deg;
  const hour=((seconds%86400)/240+15.7506+correction*.25-180)*deg;
  const height=sin(lat)*sin(tilt)+cos(lat)*cos(tilt)*cos(hour);
  return {x:-cos(tilt)*sin(hour),y:height,z:sin(lat)*cos(tilt)*cos(hour)-cos(lat)*sin(tilt),
    day:smooth(-.157,.13,height),night:1-smooth(-.133,.075,height)};
}

const compass='N NNE NE ENE E ESE SE SSE S SSW SW WSW W WNW NW NNW'.split(' ');
export function windHeading(value){
  const from=String(value||'').trim().toUpperCase();
  if(/^\d{1,3}(\.\d+)?$/.test(from))return (Number(from)%360)*deg;
  const index=compass.indexOf(from);
  return index>=0?index*TAU/16:4.71;
}

export const presets={
  sun:{minutes:675,cloud:.09,haze:0,rain:0,snow:0,depth:0,wind:6,wet:0,winter:false},
  cloud:{minutes:833,cloud:.96,haze:.08,rain:0,snow:0,depth:0,wind:11,wet:.08,winter:false},
  fog:{minutes:550,cloud:.94,haze:.83,rain:0,snow:0,depth:0,wind:1,wet:.35,winter:true},
  rain:{minutes:955,cloud:.99,haze:.29,rain:.72,snow:0,depth:0,wind:18,wet:1,winter:false},
  snow:{minutes:828,cloud:.92,haze:.31,rain:0,snow:.59,depth:.74,wind:6,wet:.51,winter:true},
  autumn:{minutes:945,cloud:.19,haze:.055,rain:0,snow:0,depth:0,wind:7,wet:0,winter:false,autumn:true},
  bozic:{minutes:1009,cloud:.51,haze:.12,rain:0,snow:.46,depth:.76,wind:3,wet:.49,winter:true,christmas:true}
};

// Fade the pasture back as snow settles. At .44 even the grass blades
// disappear. Keep foliage and the named weather presets independent.
export function liveWinterGrass(w){
  return w.live&&w.winter?1-smooth(.02,.44,w.depth):0;
}

export function sceneWeather(values) {
  const {winter,minutes}=values;
  const autumn=Boolean(values.autumn)&&!winter;
  const month=winter?11:autumn?9:5;
  const day=winter?24:autumn?15:13;
  const time=Date.UTC(2026,month,day,0,minutes-(winter?60:120))/1000;
  return {...values,autumn,windAngle:4.15,solar:solar(time),live:false};
}

const finite=value=>Number.isFinite(value);
function usable(data,key,now,ttl,fields) {
  const source=data?.[key];
  if(!source || !finite(source.at) || now-source.at>ttl || source.at-now>120 || fields.some(k=>!finite(source[k])))return null;
  return source;
}
// The station's light sensor stands in shade while the sun is low. Each pair is
// a compass bearing and the solar elevation, in degrees, at which direct sun
// reaches it, traced from two years of five-minute readings. In shade a clear
// day reads as low as an overcast one, so the reading then says nothing.
const sensorHorizon=[[60,8],[70,17],[75,12],[80,15],[85,19],[90,21],[95,25],[100,27],[105,31],[110,33],
  [115,35],[120,37],[130,39],[140,41],[145,30],[150,23],[155,15],[160,12],[195,12],[200,17],[205,19],
  [210,21],[215,25],[220,27],[225,28],[230,22],[235,19],[240,18],[245,19],[250,16],[255,14],[260,36],[265,37]];
export function sensorSunlight(sun) {
  const height=Math.asin(clamp(sun.y,-1,1))/deg,bearing=(Math.atan2(sun.x,-sun.z)/deg+360)%360;
  const next=sensorHorizon.findIndex(([at])=>at>=bearing);
  if(next<1)return 0;
  const [from,low]=sensorHorizon[next-1],[to,high]=sensorHorizon[next];
  const edge=mix(low,high,(bearing-from)/(to-from));
  return smooth(edge-1.5,edge+1.5,height);
}
const cameraFields=['light','blue','distanceContrast','nearContrast','whiteGround'];

// Temperature, humidity and precipitation rate are direct observations.
// Camera contrast and blue-to-red ratio are only proxies for fog and cloud.
// Flat terrain on a clear winter morning must not become fog just because
// relative humidity is high, or a full day's rain become a permanent shower.
export function observedWeather(data,now) {
  if(!finite(now))return null;
  const station=usable(data,'station',now,1200,['temperature','humidity','windKmh','rainRate','rainToday','uv']);
  const centar=usable(data,'centar',now,600,cameraFields);
  const klet=usable(data,'klet',now,600,cameraFields);
  if(!centar&&!klet&&!station)return null;
  const sun=solar(now);
  const light=smooth(-.028,.138,sun.y);
  const moist=smooth(74,99,station?.humidity??79);
  const rainRate=clamp(station?.rainRate??0,0,250);
  const precipitation=rainRate>0?.11+.89*clamp(Math.log1p(rainRate*1.95)/3.41):0;
  const snowPart=station?1-smooth(-.42,2.18,station.temperature-.025*(100-station.humidity)):0;
  const rain=precipitation*(1-snowPart),snow=precipitation*snowPart;
  // Klet looks across the valley, so its far view fades with the fog. The hill
  // behind Centar is flat even in sunshine and only pales in fog on the street.
  const centreFog=centar?1-smooth(8,17,centar.distanceContrast):0;
  const hillFog=klet?1-smooth(10,24,klet.distanceContrast):0;
  const cameraFog=Math.max(centreFog,.8*hillFog);
  const solarMax=Math.max(48,1030*sun.y-20);
  const solarRatio=finite(station?.solar)?clamp(station.solar/solarMax):null;
  const measured=solarRatio!==null?1-smooth(.16,.91,solarRatio):station?1-clamp(station.uv/(.17+Math.max(0,sun.y)*6)):.53;
  // A strong reading is sunshine wherever the sun stands.
  const direct=station?Math.max(sensorSunlight(sun),smooth(.45,.65,solarRatio??0)):0;
  // Sunshine draws hard shadows between the vines at Klet. Snow does the same
  // under any sky, so only the blue of the sky counts over white ground.
  const shadows=klet?smooth(28,37,klet.nearContrast)*(1-smooth(.25,.5,klet.whiteGround)):0;
  const cameraCloud=klet?1-Math.max(.9*shadows,smooth(.18,.28,klet.blue)):null;
  const sky=mix(cameraCloud??.53,measured,direct*(cameraCloud===null?1:.8));
  const nightCloud=.28+.38*moist+.31*precipitation;
  const cloud=Math.max(mix(nightCloud,sky,light),smooth(0,.35,precipitation)*.96);
  const mist=light*cameraFog*(.37+.35*moist+.28*cloud);
  const haze=clamp(.042*moist+mist*.86+precipitation*.22+moist*(1-light)*.13);
  const snowLight=centar&&klet?centar.whiteGround*.72+klet.whiteGround*.28:(centar??klet)?.whiteGround??0;
  const depth=station&&station.temperature<4.2?clamp(Math.max(snow*.37,light*smooth(.28,.88,snowLight))):0;
  const wet=clamp(.13*haze+.76*smooth(.02,.32,rain)+.17*moist+.17*smooth(0,5,station?.rainToday||0)+.28*snow);
  const season=seasonal(now);
  return {solar:sun,time:now,live:true,station,centar,klet,cloud,haze,rain,snow,depth,wet,
    wind:clamp(station?.windKmh??4,0,160),windAngle:windHeading(station?.windFrom),
    winter:season.winter||depth>.22,autumn:false,christmas:season.christmas};
}

export function weatherName(w){
  if(w.snow>.085)return 'Snijeg';
  if(w.rain>.07)return 'Kiša';
  if(w.haze>.48)return 'Magla';
  if(w.haze>.28)return 'Sumaglica';
  if(w.cloud>.76)return 'Oblačno';
  if(w.cloud>.43)return 'Promjenjivo';
  return w.solar.night>.55?'Vedro':'Sunčano';
}
