// Use a steady cadence on both 60 Hz and high-refresh displays. Keeping the
// fractional remainder avoids missing every other frame on a 59.94 Hz panel.
// After a stall or a new user interaction, resume without a burst of catch-up.
export function framePacer() {
  let due=0,previousRate=0;
  return (now,rate)=>{
    if(!rate){previousRate=0;return false;}
    if(previousRate!==rate){previousRate=rate;due=now;}
    if(now<due-.8)return false;
    const period=1000/rate;
    due=now-due>=period?now+period:due+period;
    return true;
  };
}

export function driveRate(profile,mobile,stored){
  if(profile==='recovery')return 30;
  if(stored===30||stored===60)return stored;
  return mobile||profile==='saving'?30:60;
}

export function targetRate(saving,active,still,animated,limit=60) {
  if(active||still<.85)return limit;
  if(animated)return saving?15:20;
  return saving?6:12;
}

export function pixelRatio(w,h,dpr,compact,saving) {
  const budget=compact?(saving?1030000:1280000):(saving?1710000:3150000);
  return Math.min(dpr||1,compact?2:1.75,Math.sqrt(budget/(w*h)));
}

// Manual resolution uses the display's pixels up to a fixed budget. Leave
// the normal adaptive and low-power budgets alone unless explicitly chosen.
export function driveResolution(profile,value){
  return profile!=='recovery'&&(value==='high'||value==='max')?value:'auto';
}
export function fixedRatio(w,h,dpr,resolution){
  return Math.min(dpr||1,Math.sqrt((resolution==='max'?6000000:3150000)/(w*h)));
}

// Adjust the 3D view only. The map, controls and labels stay at screen
// resolution. Save the last sustainable scale through short stops instead of
// testing a full-size allocation at every intersection.
export function motionBudget(compact,appleTouch=false) {
  const minimum=appleTouch?.75:compact?.54:.62;
  // Safari allocates a new multisampled buffer for every size, and the driver
  // sees each as a stall of its own. An iPhone changes size in a few large
  // steps: down after two slow periods in a row, up after twelve steady seconds.
  const [slight,severe,gain,patience,strikes]=appleTouch?[.125,.25,.125,12,2]:[.075,.14,.04,4,1];
  const details=[1,.8,.65];
  let ceiling=1,scale=1,rendered=1,elapsed=0,frames=0,longest=0,stable=0,settled=0,slow=0;
  let detailIndex=0,beforeCut=null;
  function reset(pixels,saving){
    const limit=compact?(saving?780000:1130000):(saving?1170000:2510000);
    ceiling=Math.min(1,Math.sqrt(limit/pixels));
    // An iPhone keeps the size it has settled on when the screen turns or
    // Safari's toolbar moves, and shows the parked car at that size too.
    // A sharper still picture would cost it a new buffer at every stop and
    // another as the car pulls away.
    scale=appleTouch?Math.min(ceiling,scale):ceiling;
    elapsed=frames=longest=stable=settled=slow=0;
    detailIndex=0;
    beforeCut=null;
    return rendered=appleTouch?scale:1;
  }
  let previousLimit=60;
  function update(dt,active,limit=60) {
    // Don't count a deliberate switch to 30 fps as a slow graphics device.
    if(limit!==previousLimit){
      previousLimit=limit;
      elapsed=frames=longest=stable=slow=0;
      beforeCut=null;
    }
    if(!active){
      settled+=dt;
      elapsed=frames=longest=stable=slow=0;
      beforeCut=null;
      if(settled>=.85&&!appleTouch)rendered=1;
      return rendered;
    }
    settled=0;
    if(dt>0){
      elapsed+=dt;
      frames++;
      longest=Math.max(longest,dt);
    }
    if(elapsed>=.68){
      const fps=frames/elapsed;
      // One slow upload shouldn't trigger a second stall reallocating the
      // drawing buffer. Trim only the longest frame when deciding to shrink.
      // The drive caps dt at .2 s, so each window has several frames.
      const sustained=(frames-1)/(elapsed-longest);
      const ratio=limit/60;
      if(sustained<44*ratio){
        stable=0;
        if(++slow>=strikes){
          // Try pixels first. When a cut buys at most 10% more frames,
          // try a cheaper batch of triangles before resizing again.
          if(beforeCut!==null&&sustained<=beforeCut*1.1&&detailIndex<details.length-1)detailIndex++;
          else scale=Math.max(minimum,scale-(sustained<32*ratio?severe:slight));
          beforeCut=sustained;
          slow=0;
        }
      }else{
        slow=0;
        beforeCut=null;
        if(fps>56*ratio){
          stable+=elapsed;
          if(stable>=patience){
            if(detailIndex>0)detailIndex--;
            scale=Math.min(ceiling,scale+gain);
            stable=0;
          }
        }else stable=0;
      }
      elapsed=frames=longest=0;
    }
    return rendered=scale;
  }
  return {reset,update,get detail(){return details[detailIndex];}};
}
