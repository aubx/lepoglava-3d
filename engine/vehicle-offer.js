import {broken,ficoHealth,health} from './wear.js';

// Decides when to ask whether the driver wants the tractor, and later the
// Fićo back. It only reads the pose: the caller shows the card and swaps the
// vehicle. One question is open at a time, and a refused one waits before it
// is asked again. A driver who picked the tractor in the settings or from the
// condition badge keeps it unasked until the Fićo is driven again.
const patience=16;
// Metres of road the tractor covers before the Fićo is offered back: at
// first, after a field, after a question that went unanswered and after a
// refusal. A battered Fićo needs the longest, while the neighbour mends it.
const first=40,afterField=30,missed=150,refused=500,mending=200;
export function createVehicleOffer(){
  let open=null,shown=0,quiet=0;
  let held=0,paved=0,firm=0;
  // Each reason is asked once until the situation that caused it has passed.
  let terrain=true,damage=true,stuckIn=0,road=first;
  let chosen=false;
  function close(){
    open=null;shown=0;
  }
  function ask(vehicle,reason){
    open={vehicle,reason};shown=0;
    if(reason==='terrain')terrain=false;
    if(reason==='damage')damage=false;
    if(reason==='stuck')stuckIn=24;
  }
  // `free` is false while a route drives, a viewpoint is shown or help is on
  // its way. Nothing is asked then and an open question is withdrawn.
  function update(p,input,dt,free=true){
    const farm=p.vehicle==='tractor',v=Math.abs(p.speed||0),soft=p.soft||0;
    if(!free||p.guide||broken(p)){
      close();
      held=paved=0;
      return open;
    }
    quiet=Math.max(0,quiet-dt);
    stuckIn=Math.max(0,stuckIn-dt);
    firm=soft?0:firm+dt;
    if(open){
      shown+=dt;
      const passed=open.vehicle==='tractor'?farm||open.reason==='terrain'&&firm>2
        :!farm||soft>=.5;
      if(passed||shown>patience){
        if(shown>patience){
          quiet=12;
          // The driver was busy. Ask again further down the road.
          if(open.vehicle==='fico'){paved=0;road=missed;}
        }
        close();
      }
      return open;
    }
    if(farm){
      held=0;
      if(chosen)return open;
      if(soft>=.5){
        // Back in the field: the next return to the road asks again.
        paved=0;road=afterField;
      }else paved+=v*dt;
      const worn=ficoHealth(p)<=30;
      if(!quiet&&paved>=(worn?Math.max(road,mending):road))ask('fico',worn?'mended':'road');
      return open;
    }
    paved=0;road=first;chosen=false;
    if(firm>2)terrain=true;
    const pushing=!input.stop&&!!(input.forward||input.back)&&!(input.forward&&input.back);
    held=pushing&&v<.35?held+dt:0;
    if(health(p)>30)damage=true;
    if(quiet)return open;
    if(damage&&health(p)<=30)ask('tractor','damage');
    else if(!stuckIn&&(held>1.6||(p.bog||0)>.8&&pushing))ask('tractor','stuck');
    // Crossing a verge or a small lawn is no trouble. Ask once the tyres have
    // sunk far enough to hold the car to a crawl.
    else if(terrain&&pushing&&(p.bog||0)>.5&&v<2.5)ask('tractor','terrain');
    return open;
  }
  // The driver pressed a button on the card.
  function answer(accepted){
    if(!accepted){
      quiet=12;
      if(open?.vehicle==='fico')road=refused;
    }
    close();
    held=paved=0;
  }
  // The driver picked a vehicle without being asked.
  function choose(vehicle){
    chosen=vehicle==='tractor';
    close();
    held=paved=0;
  }
  return {update,answer,choose,get open(){return open;},get chosen(){return chosen;}};
}
