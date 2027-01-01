import {resource} from './materials.js';
import {clamp,smooth} from './site.js';
import {broken} from './wear.js';
import {engineState,tourThrottle,tractorEngine} from './engine.js';
import {dieselLoop} from './diesel.js';
import {splashSound,washLoop} from './water-sound.js';

export {engineState};

// All channels play local recordings or effects. The initial download and
// AudioContext creation wait for the user to explicitly turn sound on, or for
// the first touch or key of a visit that remembers it on.
export function soundControls(button,status,remembered,remember) {
  let context,buffers,filter,loops,muted=true,paused=false;
  let gear=1,shiftUntil=0,crankUntil=0,lastImpact=-1,farming=null,wet=false;
  button.checked=false;
  const row=button.closest('label'),icon=row.querySelector('use');
  if(!window.AudioContext)row.hidden=true;
  async function load(name) {
    const response=await fetch(resource(name+'.wav'));
    if(!response.ok)throw Error('Missing audio');
    return [name,await context.decodeAudioData(await response.arrayBuffer())];
  }
  function channel(buffer,loop=false,volume=0,rate=1){
    const src=context.createBufferSource(),gain=context.createGain();
    gain.gain.value=volume;
    src.buffer=buffer;src.loop=loop;
    src.playbackRate.value=rate;
    src.connect(gain);gain.connect(filter);
    if(!loop)src.onended=()=>{src.disconnect();gain.disconnect();};
    src.start();
    return {gain:gain.gain,rate:src.playbackRate};
  }
  // A refused resume is tried again on the next touch.
  const resume=()=>context.resume().catch(()=>{});
  function setPaused(value){
    paused=value;
    if(!context)return;
    if(muted||paused)context.suspend().catch(()=>{});
    else resume();
  }
  // An iPhone plays Web Audio as a ringtone-like effect, which its silent mode
  // mutes. Playback is heard regardless, as in a video. It also stops other
  // apps' music, so it is claimed only while the sound is on.
  function claimSpeaker(){
    if(navigator.audioSession)navigator.audioSession.type=muted?'auto':'playback';
  }
  async function change(){
    button.disabled=true;
    status.textContent=buffers||!button.checked?'':'Učitavanje zvuka…';
    try{
      muted=!button.checked;
      claimSpeaker();
      if(!muted){
        context??=new AudioContext();
        // The switch sits in a menu that pauses the sound, and closing the menu
        // is no gesture to an iPhone. Ask to play during this touch, even if
        // the next line suspends the sound until the drive goes on.
        resume();
      }
      // A browser that wants a gesture first leaves resume() pending, so the
      // recordings load without waiting for it.
      setPaused(paused);
      if(!buffers&&!muted) {
        const continuous=['motor','drive','road','brake','scrape','tyre-skid'];
        const files=await Promise.all([...continuous,'bump','crunch','ignite'].map(load));
        filter=context.createBiquadFilter();
        filter.type='lowpass';filter.frequency.value=14200;filter.Q.value=-3;
        const limiter=context.createDynamicsCompressor();
        limiter.threshold.value=-9;limiter.knee.value=6;limiter.ratio.value=5;
        filter.connect(limiter);limiter.connect(context.destination);
        buffers=Object.fromEntries(files);
        loops=Object.fromEntries(continuous.map(name=>[name,channel(buffers[name],true)]));
        if(!Number(document.getElementById('speed').textContent)){
          channel(buffers.ignite,false,.88);
          crankUntil=context.currentTime+1.24;
        }
      }
      status.textContent='';
    }catch{
      muted=true;
      claimSpeaker();
      status.textContent='Zvuk nije dostupan';
    }finally{
      button.checked=!muted;
      showIcon();
      button.disabled=false;
    }
  }
  function showIcon(){icon.setAttribute('href',button.checked?'#i-sound':'#i-muted');}
  let waiting=remembered&&!!window.AudioContext;
  button.addEventListener('change',async ()=>{
    waiting=false;
    const wanted=button.checked;
    await change();
    // A failed download is no choice of the driver's.
    if(button.checked===wanted)remember(wanted);
  });
  if(waiting){
    button.checked=true;
    showIcon();
  }
  // Browsers keep a page silent until it is touched, and an iPhone silences it
  // again after a call or a locked screen. Which of these events counts differs
  // between browsers, so each one tries whenever the sound should be running.
  const wake=event=>{
    // The switch itself is handled by its own change.
    if(waiting&&!row.contains(event.target)){waiting=false;change();}
    else if(context&&!muted&&!paused&&context.state!=='running')resume();
  };
  for(const name of ['pointerdown','pointerup','touchend','keydown','click'])
    window.addEventListener(name,wake,{capture:true,passive:true});
  function recording(samples){
    const buffer=context.createBuffer(1,samples.length,22050);
    buffer.copyToChannel(samples,0);
    return buffer;
  }
  // Synthesised on the first drive in the tractor, at an idle and a working speed.
  function diesel(){
    for(const [name,rpm,work] of [['idle',650,0],['work',1500,1]])
      loops[name]=channel(recording(dieselLoop(22050,rpm,12,work)),true);
  }
  // Synthesised when a car first goes into the lake.
  function lake(){
    loops.wash=channel(recording(washLoop(22050)),true);
    buffers.splash=recording(splashSound(22050));
  }
  function update(p,input,cockpit) {
    if(!loops||muted||paused)return;
    const t=context.currentTime,v=Math.abs(p.speed);
    const throttle=p.guide?tourThrottle(p,input):p.brake?0:input.forward||input.back||0;
    const farm=p.vehicle==='tractor';
    if(farm!==farming){
      const swapped=farming!==null;
      farming=farm;
      if(farm&&!loops.idle)diesel();
      // Either engine is started again after a swap.
      if(swapped&&!broken(p)){
        channel(buffers.ignite,false,farm?.8:.7,farm?.74:1);
        crankUntil=t+(farm?1.5:1.1);
      }
    }
    // Spinning wheels let a bogged engine rev without moving the car.
    const engine=engineState(p.speed+(p.gear<0?-1:1)*(p.slip||0),throttle,gear);
    if(gear!==engine.gear && gear>0 && engine.gear>0)shiftUntil=t+.16;
    gear=engine.gear;
    const loaded=clamp((engine.rpm-935)/710);
    const stalled=broken(p);
    const running=stalled?0:v>.45?1:clamp((t-crankUntil+.45)/.45);
    const ignition=farm?0:running;
    const clutch=1-.6*clamp((shiftUntil-t)/.12);
    const rollingBrake=.17*p.brake*smooth(.6,5,v);
    const gripNoise=(p.brakeSlip||0)*smooth(.2,1.3,v)*(1-.65*(p.depth||0))*(1-.45*(p.soft||0));
    const speedFraction=clamp(v/14);
    const tyreScrub=.16*smooth(.45,1.35,Math.abs(p.lateralSpeed))*(1-.65*(p.depth??0));
    const grip=(1-.8*smooth(.1,.65,p.soft))*(1-.8*clamp((p.depth??0)+(p.wet??0)*.35));
    const skid=(p.brakeSkid??0)*grip;
    const water=p.afloat||0,dry=1-water;
    if(water&&!loops.wash)lake();
    // One splash as the car goes in.
    if((p.splash||0)>.5){
      if(!wet)channel(buffers.splash,false,clamp(.12+.09*v,.2,.85),1.12-.03*Math.min(9,v));
      wet=true;
    }else if((p.splash||0)<.1)wet=false;
    // The tractor has no cab to muffle its engine. The Fićo's exhaust runs
    // under water.
    filter.frequency.setTargetAtTime(cockpit&&!farm?3850:water>.5&&!farm?5400:14200,t,.16);
    function mix(name,gain,rate,attack,release=attack){
      const ch=loops[name];
      ch.gain.setTargetAtTime(gain,t,gain>ch.gain.value?attack:release);
      ch.rate.setTargetAtTime(rate,t,.085);
    }
    // Keep the running engine audible on lift-off. Road speed still drives
    // its pitch, and closing the throttle eases off the exhaust volume.
    mix('motor',ignition*(1-loaded)*.36,clamp(engine.rpm/865,.9,1.9),.09);
    mix('drive',ignition*loaded*clutch*(.235+.22*throttle+.07*speedFraction),
      clamp(engine.rpm/1570,.66,2.4),.065,.13);
    if(loops.idle){
      const rpm=tractorEngine(p.speed,throttle),work=clamp((rpm-720)/620);
      const level=farm?running:0;
      mix('idle',level*Math.sqrt(1-work)*.62,clamp(rpm/650,.92,1.75),.07,.14);
      mix('work',level*Math.sqrt(work)*(.5+.24*throttle),clamp(rpm/1500,.5,1.38),.07,.14);
    }
    if(loops.wash)mix('wash',water*(.13+.2*clamp(v/3)+.1*throttle),.88+.07*v,.12,.35);
    mix('road',dry*speedFraction*(.27+.11*p.soft)*(1-.12*skid),.7+.036*v,.07,.15);
    const brakeGain=dry*Math.max(tyreScrub,rollingBrake+.64*gripNoise);
    mix('brake',brakeGain*(1-.38*skid),.73+.57*smooth(1.5,25,v),.022,.115);
    mix('tyre-skid',.40*skid,.82+.16*speedFraction,.036,.10);
    mix('scrape',clamp((p.scrape||0)/8)*.68,.74+.42*speedFraction,.016,.115);
  }
  function bump(speed,tyres=false) {
    if(!buffers||muted||paused)return;
    const t=context.currentTime;
    if(!tyres&&t-lastImpact<.105)return;
    if(!tyres)lastImpact=t;
    channel(buffers.bump,false,tyres?clamp(.15*speed,0,.58):clamp(speed/8,.18,.81),
      tyres?.72:1.09-.21*clamp(speed/10));
    if(!tyres&&speed>3.2)channel(buffers.crunch,false,clamp(speed/11,.35,.92),1.09-.28*clamp(speed/14));
  }
  return {update,setPaused,bump};
}
