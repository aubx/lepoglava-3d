const unavailable='Senzor nagiba nije dostupan. Koristi strelice.';
const denied='Pristup senzoru nije dopušten. Koristi strelice.';
const rad=Math.PI/180;

// Project gravity onto the screen's horizontal axis. This also handles a
// phone held at an incline, where gamma alone can jump at the vertical.
function roll(beta,gamma,angle){
  const x=Math.cos(beta*rad)*Math.sin(gamma*rad);
  const y=Math.sin(beta*rad);
  const side=x*Math.cos(angle*rad)+y*Math.sin(angle*rad);
  return Math.asin(Math.max(-1,Math.min(1,side)))/rad;
}

export function tiltControl(toggle,status,notify){
  // Desktop browsers may expose the orientation API without a motion sensor.
  if(!window.isSecureContext||!navigator.maxTouchPoints||!window.DeviceOrientationEvent){
    return {read:()=>0,reset:()=>{}};
  }
  document.getElementById('tilt-setting').hidden=false;
  let enabled=false,listening=false,neutral=null,rotation,steer=0,timer;
  function reset(){
    if(!listening)return;
    window.removeEventListener('deviceorientation',sample);
    clearTimeout(timer);
    listening=false;
    neutral=null;
    steer=0;
  }
  function disable(message){
    enabled=toggle.checked=false;
    reset();
    status.textContent=message;
  }
  toggle.checked=false;
  toggle.addEventListener('change',async()=>{
    if(!toggle.checked)return disable('');
    const sensor=window.DeviceOrientationEvent;
    if(!window.isSecureContext||!sensor)return disable(unavailable);
    toggle.disabled=true;
    try{
      // iOS requires the request inside the gesture, before any other await.
      if(sensor.requestPermission&&await sensor.requestPermission()!=='granted')return disable(denied);
      enabled=true;
      status.textContent='Kad nastaviš vožnju, drži mobitel ravno za vožnju bez skretanja.';
    }catch{
      disable(denied);
    }finally{
      toggle.disabled=false;
    }
  });

  function angle(){
    return window.screen.orientation?.angle??window.orientation??0;
  }
  function sample({beta,gamma}){
    if(!Number.isFinite(beta)||!Number.isFinite(gamma))return;
    const current=angle(),position=roll(beta,gamma,current);
    if(neutral===null||current!==rotation){
      clearTimeout(timer);
      neutral=position;
      rotation=current;
    }
    const delta=position-neutral;
    // Ignore small movements around neutral. Reach full lock at 25 degrees.
    steer=Math.abs(delta)<=3?0:Math.sign(delta)*Math.min(1,(Math.abs(delta)-3)/22);
  }
  function read(active){
    if(!enabled)return 0;
    if(!active||document.hidden||!document.hasFocus()){
      reset();
      return 0;
    }
    if(!listening){
      listening=true;
      window.addEventListener('deviceorientation',sample);
      // Some browsers expose the API without an actual sensor.
      timer=setTimeout(()=>{
        disable(unavailable);
        notify(unavailable);
      },3000);
    }
    return rotation===angle()?steer:0;
  }
  return {read,reset};
}
