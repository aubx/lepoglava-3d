import {presets} from './climate.js';
import {linkedPreset,presetUrl,weatherFields as fields} from './weather-params.js';

const pad=v=>String(v).padStart(2,'0');
const flag=(s,fallback)=>s==='1'?true:s==='0'?false:fallback;

// A shared link is independent of the recipient's last local weather choice.
// Weather links from before the selector had two bare keys, ?sunce and ?bozic.
export function readWeatherLink(params){
  const key=linkedPreset(params);
  if(!key)return null;
  const values={...presets[key]||presets.sun};
  if(key==='snow'&&params.get('ponoc')==='1'&&!params.has('vrijeme'))Object.assign(values,{cloud:.22,haze:0,snow:.09});
  if(key!=='live'){
    const clock=params.get('sat')||'';
    if(/^([01]\d|2[0-3]):[0-5]\d$/.test(clock)){
      const [hour,minute]=clock.split(':').map(Number);
      values.minutes=hour*60+minute;
    }
    for(const [name,field] of Object.entries(fields)){
      const value=params.get(field);
      const max=name==='wind'?80:100;
      if(/^\d{1,3}$/.test(value)&&Number(value)<=max)values[name]=Number(value)/(name==='wind'?1:100);
    }
    values.winter=flag(params.get('zima'),values.winter);
  }
  return {key,values,decorations:flag(params.get('ukrasi'),key==='live'?null:key==='bozic')};
}

export function weatherLink(href,{key,values,decorations}){
  const url=presetUrl(href,key);
  const params=url.searchParams;
  if(key!=='live'){
    const base=presets[key];
    if(values.minutes!==base.minutes)params.set('sat',pad(Math.floor(values.minutes/60))+':'+pad(values.minutes%60));
    for(const [name,field] of Object.entries(fields)){
      const value=Math.round(values[name]*(name==='wind'?1:100));
      if(value!==Math.round(base[name]*(name==='wind'?1:100)))params.set(field,String(value));
    }
    if(values.winter!==base.winter)params.set('zima',values.winter?'1':'0');
  }
  if(decorations!=null&&(key==='live'||decorations!==(key==='bozic')))params.set('ukrasi',decorations?'1':'0');
  return url.href;
}
