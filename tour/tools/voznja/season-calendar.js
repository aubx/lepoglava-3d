// Opening previews and the live scene follow the same local calendar.
const calendar=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Zagreb',day:'2-digit',month:'2-digit'});
const localDay=seconds=>calendar.format(seconds*1000).split('/').map(Number);

export function seasonal(seconds){
  const [day,month]=localDay(seconds);
  return {winter:month<=3||month>=12||month===11&&day>=17,christmas:month===12||month===1&&day<=6};
}

// A cloudy example, available before the driver opts into live observations.
export function livePreview(seconds){
  const {winter,christmas}=seasonal(seconds);
  if(winter)return christmas?'advent':'winter';
  return localDay(seconds)[1]>=10?'autumn':'summer';
}
