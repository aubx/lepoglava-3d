import {appleTouch} from './graphics.js';
import {tiltControl} from './tilt.js';
import {clamp} from './site.js';

const keyMap={
  KeyW:'forward',ArrowUp:'forward',KeyS:'back',ArrowDown:'back',
  KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right',
  Space:'stop',KeyX:'behind',ShiftLeft:'turbo',ShiftRight:'turbo'
};
const shortcuts={
  KeyC:'camera',KeyH:'hide',KeyR:'home',KeyU:'uturn',KeyT:'tour',KeyM:'points',
  KeyP:'pause',Escape:'pause',KeyQ:'signalLeft',KeyE:'signalRight',KeyL:'lights',KeyF:'fico',KeyV:'weather'
};
export function bindInput(scene,rig,action,paused,notify) {
  const tilt=tiltControl(document.getElementById('tilt'),document.getElementById('tilt-status'),notify);
  const keys=new Set(),tips=new Map(),drags=new Map(),fingers=new Set();
  const gasSlides=new Map();
  const buttons=[...document.querySelectorAll('[data-input]')];
  function light(){
    const down=new Set(tips.values());
    for(const b of buttons)b.classList.toggle('pressed',down.has(b.dataset.input));
  }
  function reset(){
    tilt.reset();
    keys.clear();tips.clear();drags.clear();fingers.clear();gasSlides.clear();
    light();
    rig.state.held=false;
    rig.state.behind=false;
  }
  window.addEventListener('keydown',event=>{
    if(event.altKey||event.metaKey||event.ctrlKey||paused())return;
    if(event.code==='Space'&&event.target.matches?.('button:focus-visible'))return;
    const cmd=shortcuts[event.code];
    if(!cmd&&!keyMap[event.code])return;
    event.preventDefault();
    if(cmd){
      if(!event.repeat)action(cmd);
    }else keys.add(event.code);
  });
  window.addEventListener('keyup',event=>{
    keys.delete(event.code);
    // macOS reports no other key that comes up while Command is down.
    if(event.key==='Meta')keys.clear();
    // Windows reports only the last of two Shift keys that come up.
    if(!event.shiftKey){keys.delete('ShiftLeft');keys.delete('ShiftRight');}
  });
  for (const button of buttons){
    button.addEventListener('pointerdown',e=>{
      if(paused())return;
      e.preventDefault();
      button.setPointerCapture(e.pointerId);
      tips.set(e.pointerId,button.dataset.input);
      if(e.pointerType==='touch'){
        fingers.add(e.pointerId);
        if(button.dataset.input==='forward')gasSlides.set(e.pointerId,{x:e.clientX,y:e.clientY,turbo:false});
      }
      light();
    });
    button.addEventListener('pointermove',e=>{
      const start=gasSlides.get(e.pointerId);
      if(!start||start.turbo)return;
      const dx=e.clientX-start.x,up=start.y-e.clientY;
      if(up>=28&&Math.abs(dx)<=up*.65)start.turbo=true;
    });
    function release(e){
      tips.delete(e.pointerId);
      fingers.delete(e.pointerId);
      gasSlides.delete(e.pointerId);
      light();
    }
    for(const name of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(name,release);
  }
  let lastTap=-1;
  scene.addEventListener('pointerdown',e=>{
    if(paused()||e.button!==0)return;
    scene.setPointerCapture(e.pointerId);
    drags.set(e.pointerId,{x:e.clientX,y:e.clientY,moved:0});
    if(e.pointerType==='touch')fingers.add(e.pointerId);
    // A pinch is neither a camera drag nor a pair of recenter taps.
    if(drags.size>1)for(const point of drags.values())point.moved=Infinity;
    rig.state.held=true;
  });
  scene.addEventListener('pointermove',e=>{
    const point=drags.get(e.pointerId);
    if(!point)return;
    const dx=e.clientX-point.x,dy=e.clientY-point.y;
    point.moved+=Math.abs(dx)+Math.abs(dy);
    if(drags.size===1)rig.drag(dx,dy);
    point.x=e.clientX;point.y=e.clientY;
  });
  function drop(e){
    const point=drags.get(e.pointerId);
    drags.delete(e.pointerId);
    fingers.delete(e.pointerId);
    rig.state.held=drags.size>0;
    if(!point||point.moved>8||e.type!=='pointerup')return;
    if(lastTap>0&&e.timeStamp-lastTap<340)rig.recenter();
    lastTap=e.timeStamp;
    action('reveal',e);
  }
  for(const name of ['pointerup','pointercancel','lostpointercapture'])scene.addEventListener(name,drop);
  // A phone can end a touch without telling the pedal that captured it, which
  // would leave the pedal held down with nobody pressing it. The fingers
  // still on the glass decide. Wait for the pointer events of the same touch
  // so that an ordinary release or tap is handled there first.
  let touching=[],settling=0;
  function settle(){
    settling=0;
    const still=new Map();
    for(const node of touching){
      const on=node===scene?scene:node?.closest?.('[data-input]')?.dataset.input;
      still.set(on,(still.get(on)||0)+1);
    }
    for(const id of fingers){
      const on=tips.get(id)??(drags.has(id)?scene:null);
      const left=still.get(on)||0;
      if(on&&left){still.set(on,left-1);continue;}
      fingers.delete(id);tips.delete(id);drags.delete(id);gasSlides.delete(id);
    }
    light();
    rig.state.held=drags.size>0;
  }
  for(const name of ['touchstart','touchend','touchcancel'])window.addEventListener(name,e=>{
    touching=[...e.touches].map(touch=>touch.target);
    settling||=setTimeout(settle);
  },{capture:true,passive:true});
  scene.addEventListener('wheel',e=>{
    e.preventDefault();
    if(appleTouch||e.ctrlKey)return;
    // macOS turns a mouse wheel sideways while Shift is held, as for turbo.
    const roll=e.deltaY||(e.shiftKey?e.deltaX:0);
    rig.state.zoom=clamp(rig.state.zoom*Math.exp(roll*.00075),.48,1.23);
  },{passive:false});

  let connected=false;
  window.addEventListener('gamepadconnected',()=>{connected=true;});
  window.addEventListener('gamepaddisconnected',()=>{
    connected=navigator.getGamepads().some(pad=>pad?.connected);
  });
  function read(manual){
    const lean=tilt.read(manual&&!paused());
    const down=new Set(tips.values());
    for(const slide of gasSlides.values())if(slide.turbo)down.add('turbo');
    for(const key of keys)down.add(keyMap[key]);
    const pad=connected?navigator.getGamepads().find(p=>p?.mapping==='standard'):null;
    const axis=pad?.axes[0]??0;
    const steer=down.has('left')||down.has('right')?Number(down.has('right'))-Number(down.has('left'))
      :Math.abs(axis)<.12?lean:Math.sign(axis)*(Math.abs(axis)-.12)/.88;
    rig.state.behind=down.has('behind');
    return {steer,turbo:down.has('turbo'),stop:down.has('stop')||pad?.buttons[0]?.pressed,
      forward:down.has('forward')?1:pad?.buttons[7]?.value||0,
      back:down.has('back')?1:pad?.buttons[6]?.value||0};
  }
  return {read,reset,get gamepad(){return connected;}};
}
