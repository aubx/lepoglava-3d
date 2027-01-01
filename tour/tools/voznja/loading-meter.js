// Inputs are build milestones, not fractions of elapsed time. The long graphics
// wait begins at .90 on phones and can block the main thread for many seconds.
export function loadingPlan(phone,light,history){
  const valid=Array.isArray(history)&&history.length===2&&history.every(ms=>Number.isFinite(ms)&&ms>0&&ms<180000);
  const [build,graphics]=valid?history:phone&&!light?[26000,32000]:[20000,6000];
  const split=Math.min(.83,Math.max(.32,build/(build+graphics)));
  const points=[
    [0,.02], [.24,.10*split], [.4,.19*split], [.7,.31*split],
    [.77,.53*split], [.8,.74*split], [.87,.93*split], [.9,split],
    [.92,split+(1-split)*.78], [.96,split+(1-split)*.84],
    [.98,split+(1-split)*.94], [1,1]
  ];
  return milestone=>{
    if(milestone>=1)return {value:1,limit:1,ms:0};
    const i=points.findIndex(([at])=>at>milestone);
    const [a,low]=points[i-1],[b,high]=points[i];
    const value=low+(high-low)*(milestone-a)/(b-a);
    const ms=(high-value)*(milestone<.9?build/split:graphics/(1-split));
    return {value,limit:high,ms};
  };
}

// Use the work reported by makeWorld, never the interpolated percentage.
// buildSquare reports fractions inside the .704–.77 interval. Group adjacent
// operations so each building doesn't trigger a separate status announcement.
const square=fraction=>.704+.066*fraction;
const stages=[
  [0,'Učitavanje grada…'],
  [.24,'Priprema terena…'],
  [.4,'Učitavanje krajolika…'],
  [.7,'Oblikovanje cesta…'],
  [square(0),'Izgradnja gradskog trga…'],
  [square(.36),'Izgradnja gradskih ulica…'],
  [square(.6),'Uređenje raskrižja…'],
  [square(.69),'Oblikovanje riječnih obala…'],
  [square(.78),'Izgradnja crkve i muzeja…'],
  [square(.91),'Postavljanje rasvjete…'],
  [.77,'Uređenje pročelja…'],
  [.8,'Uređenje uz cestu…'],
  [.83,'Sadnja drveća…'],
  [.87,'Priprema vozila…'],
  [.9,'Priprema 3D prikaza…'],
  [.96,'Priprema kamere…'],
  [.98,'Pokretanje vožnje…'],
  [1,'Spremno za vožnju']
];
export function loadingStage(milestone){
  return stages.findLast(([at])=>milestone>=at)[1];
}

// Use the same threshold when an exact percentage is also a checkpoint.
// For example, .29 * 100 can round just below 29.
function percent(value){
  const n=Math.floor(value*100);
  return (n+1)/100<=value?n+1:n;
}

const clockLimit=180;
const etaStops=[0,.24,.4,.7,.77,.8,.87,.9,.92,.96,.98,1];
const lastStop=etaStops.length-1;
const graphicsStop=etaStops.indexOf(.9);
const buildFractions=[0,.06,.13,.27,.56,.71,.87];
const graphicsRemaining=[1,.83,.66,.33,0];

function savedRuns(value){
  if(!Array.isArray(value))return [];
  return value.filter(run=>Array.isArray(run)&&run.length===etaStops.length&&
    run[0]===0&&run[lastStop]>0&&run[lastStop]<360000&&
    run.every(ms=>ms===null||Number.isFinite(ms)&&ms>=0&&ms<=run[lastStop])).slice(-5);
}

function median(values){
  if(!values.length)return;
  const sorted=values.toSorted((a,b)=>a-b);
  const mid=Math.floor(sorted.length/2);
  return sorted.length%2?sorted[mid]:(sorted[mid-1]+sorted[mid])/2;
}

function buildEnd(run){
  return run[graphicsStop]??run[graphicsStop+1];
}

function typicalPhases(runs){
  const phases=runs.map(run=>{
    const build=buildEnd(run);
    return [build,run[lastStop]-build];
  }).filter(pair=>pair.every(ms=>ms>0&&ms<180000));
  if(!phases.length)return;
  return [median(phases.map(([build])=>build)),median(phases.map(([,graphics])=>graphics))];
}

// Estimate the unfinished build from the pace observed at this checkpoint.
// Keep graphics separate because its first upload can outlast the town build.
export function estimateLoadingTime(milestone,elapsed,phone,light,runs=[],buildStarted){
  const checkpoint=etaStops.indexOf(milestone);
  if(checkpoint<0)return;
  const [build,graphics]=typicalPhases(runs)??(phone&&!light?[29000,6000]:[20000,4000]);
  const comparable=runs.filter(run=>Number.isFinite(run[checkpoint]));
  if(checkpoint>=graphicsStop){
    return median(comparable.map(run=>run[lastStop]-run[checkpoint]))
      ??graphics*graphicsRemaining[checkpoint-graphicsStop];
  }
  const built=buildFractions[checkpoint];
  const spent=median(comparable.map(run=>run[checkpoint]))??build*built;
  const left=median(comparable.filter(run=>Number.isFinite(buildEnd(run)))
    .map(run=>Math.max(0,buildEnd(run)-run[checkpoint])))??build*(1-built);
  // Once terrain starts, exclude the initial module download from build pace.
  const baselineStart=buildStarted===undefined?0:median(runs.map(run=>run[1]).filter(Number.isFinite))??build*buildFractions[1];
  const typical=spent-baselineStart;
  const pace=milestone>=.4&&typical>0?Math.max(.6,Math.min(1.7,(elapsed-(buildStarted??0))/typical)):1;
  const weight=milestone<.77?.25:.7;
  return left*(1+weight*(pace-1))+graphics;
}

const countdownLabels=['Učitavanje još traje…'];
for(let seconds=1;seconds<=clockLimit;seconds++){
  countdownLabels.push('Još oko '+Math.max(5,Math.round(seconds/5)*5)+' s');
}

function animateClock(strip,from,to,started){
  const shift=row=>'translateY('+(-20*row)+'px)';
  const steps=Math.abs(from-to);
  strip.style.transform=shift(from);
  const animation=strip.animate([{transform:shift(from)},{transform:shift(to)}],{
    duration:steps*1000,easing:'steps('+steps+',end)',fill:'both'
  });
  animation.startTime=started;
  return animation;
}

export function loadingMeter(bar,stage,key,phone,light){
  let history;
  try{history=JSON.parse(localStorage.getItem(key));}catch{}
  const runs=savedRuns(history?.runs);
  const plan=loadingPlan(phone,light,typicalPhases(runs)??history);
  const fill=bar.nextElementSibling.firstElementChild;
  const numbers=document.querySelector('#loading-percent span');
  const eta=document.getElementById('loading-eta');
  const etaText=document.getElementById('loading-remaining');
  etaText.textContent=countdownLabels.join('\n');
  eta.hidden=false;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const start=performance.now();
  const trace=Array(etaStops.length).fill(null);
  let previous=-1,motion,began,etaAnimation,frame,displayed=-1;
  let backgrounded=document.hidden;
  const hide=()=>{if(document.hidden)backgrounded=true;};
  document.addEventListener('visibilitychange',hide);
  function paint(value){
    const digit=percent(value);
    if(digit===displayed)return;
    displayed=digit;
    bar.value=digit/100;
    fill.style.transform='translateX('+(digit-100)+'%)';
    numbers.textContent=digit+'%';
  }
  // Paint both from the same integer in one frame. Separate compositor
  // animations can get out of step while Safari is building the scene.
  function tick(now){
    const elapsed=now-began;
    paint(motion.at(elapsed));
    if(elapsed<motion.duration)frame=requestAnimationFrame(tick);
  }
  const report=milestone=>{
    if(milestone<=previous)return;
    previous=milestone;
    const now=performance.now();
    const checkpoint=etaStops.indexOf(milestone);
    if(checkpoint!==-1)trace[checkpoint]=checkpoint===0?0:now-start;
    const estimate=plan(milestone);
    const current=motion?motion.at(now-began):estimate.value;
    bar.dataset.milestone=milestone;
    const message=loadingStage(milestone);
    if(stage.textContent!==message)stage.textContent=message;
    cancelAnimationFrame(frame);
    if(milestone===1){
      etaAnimation?.cancel();
      eta.style.visibility='hidden';
    }else if(checkpoint!==-1){
      const seconds=Math.max(1,Math.min(clockLimit,Math.round(estimateLoadingTime(milestone,now-start,phone,light,runs,trace[1]??undefined)/1000)));
      etaAnimation?.cancel();
      etaAnimation=animateClock(etaText,seconds,0,now);
    }
    if(reduced)paint(estimate.value);
    else{
      began=now;
      motion=meterMotion(current,estimate);
      tick(now);
    }
    if(milestone===1)document.removeEventListener('visibilitychange',hide);
    if(milestone===1&&!backgrounded&&!document.hidden){
      try{localStorage.setItem(key,JSON.stringify({runs:savedRuns([...runs,trace])}));}catch{}
    }
  };
  report.stop=()=>{
    document.removeEventListener('visibilitychange',hide);
    cancelAnimationFrame(frame);
    etaAnimation?.cancel();
  };
  return report;
}

// A report can skip several stages, especially when shaders are cached.
// Bridge the gap without snapping to the new estimate, then ease towards
// the next checkpoint. Finish inside the existing cover fade.
export function meterMotion(current,{value,limit,ms}){
  const target=Math.max(current,value);
  const catchUp=value===1?220:Math.min(1600,(target-current)*12000);
  const travel=limit>target?Math.max(ms,300):0;
  const duration=Math.max(1,catchUp+3*travel);
  const frames=[{offset:0,fraction:current,digit:percent(current)}];
  function line(time,end){
    const from=frames.at(-1),offset=time/duration;
    if(offset<=from.offset)return;
    for(let n=from.digit+1;n/100<end;n++){
      const part=(n/100-from.fraction)/(end-from.fraction);
      frames.push({offset:from.offset+part*(offset-from.offset),fraction:n/100,digit:n});
    }
    frames.push({offset,fraction:end,digit:percent(end)});
  }
  if(catchUp)line(catchUp,target);
  if(travel)line(catchUp+travel,target+.8*(limit-target));
  line(duration,target+.985*Math.max(0,limit-target));
  function at(elapsed){
    const t=Math.max(0,elapsed/duration);
    for(let i=1;i<frames.length;i++){
      const a=frames[i-1],b=frames[i];
      if(t<=b.offset)return a.fraction+(b.fraction-a.fraction)*(t-a.offset)/(b.offset-a.offset);
    }
    return frames.at(-1).fraction;
  }
  return {frames,duration,at};
}

// A checkpoint reached on time needs just the forward part of the curve.
export function meterFrames(value,limit){
  return meterMotion(value,{value,limit,ms:1000}).frames;
}
