import {broken} from './wear.js';

// Wait for the dead car to stop, call the ambulance to that spot, then end the
// drive. A car the ambulance cannot reach must never leave the game hanging.
export function createBreakdown(ambulance){
  let phase='',since=0,arrivedAt=null;
  function reset(){
    phase='';arrivedAt=null;
    ambulance.dismiss();
  }
  function update(p,time){
    if(!broken(p)){
      if(phase)reset();
      return '';
    }
    if(!phase){phase='stopping';return 'broken';}
    if(phase==='stopping'&&Math.abs(p.speed)<.1){
      phase='waiting';since=time;
      ambulance.respond(p,time);
    }else if(phase==='waiting'){
      if(ambulance.arrived)arrivedAt??=time;
      if(arrivedAt!==null&&time-arrivedAt>=1.6||!ambulance.active&&time-since>=3||time-since>=20){
        phase='ended';
        return 'ended';
      }
    }
    return '';
  }
  return {update,reset,get ended(){return phase==='ended';},get active(){return phase!==''&&phase!=='ended';}};
}
