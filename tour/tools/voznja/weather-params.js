const names={live:'uzivo',sun:'sunce',cloud:'oblacno',fog:'magla',rain:'kisa',snow:'snijeg',autumn:'jesen',bozic:'bozic'};
export const weatherFields={cloud:'oblaci',haze:'magla',rain:'kisa',snow:'snijeg',depth:'pokrivac',wet:'mokro',wind:'vjetar'};

export function linkedPreset(params){
  return Object.keys(names).find(key=>names[key]===params.get('vrijeme'))??
    (params.has('bozic')?'bozic':params.has('sunce')?'sun':params.get('ponoc')==='1'?'snow':null);
}

export function presetUrl(href,key){
  const url=new URL(href);
  for(const name of ['vrijeme','bozic','sunce','ponoc','sat','ukrasi','zima',...Object.values(weatherFields)])url.searchParams.delete(name);
  url.searchParams.set('vrijeme',names[key]);
  return url;
}
