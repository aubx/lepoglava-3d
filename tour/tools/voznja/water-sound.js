// The lake has no recording either. Its sounds are built like the tractor's
// engine: soft bands of noise for the wash along the hull, and bubbles, which
// ring at a pitch that rises as they come up.
import {generator} from './diesel.js';

const TAU=2*Math.PI;

function bubbles(out,rate,count,random,at,level){
  for(let k=0;k<count;k++){
    const start=Math.floor(at(random())*out.length),pitch=260+1100*random()**2,fade=26+50*random();
    const gain=level*(.35+.65*random()),length=Math.ceil(rate*4.5/fade);
    for(let i=0;i<length;i++){
      const t=i/rate;
      out[(start+i)%out.length]+=gain*(1-Math.exp(-t*900))*Math.exp(-t*fade)*Math.sin(TAU*pitch*t*(1+2.2*t));
    }
  }
}

function normalise(out,peak){
  const most=out.reduce((m,v)=>Math.max(m,Math.abs(v)),1e-6);
  for(let i=0;i<out.length;i++)out[i]*=peak/most;
  return out;
}

// A loop without a seam: the noise is filtered around it twice, and its swell
// has a whole number of waves.
export function washLoop(rate,seconds=4,random=generator(71)){
  const length=Math.round(rate*seconds),out=new Float32Array(length);
  const white=Float32Array.from({length},()=>2*random()-1);
  let low=0,deep=0;
  for(let pass=0;pass<2;pass++)for(let i=0;i<length;i++){
    low+=.16*(white[i]-low);
    deep+=.018*(low-deep);
    const turn=TAU*i/length;
    if(pass)out[i]=(low-deep)*(.5+.24*Math.sin(3*turn)+.17*Math.sin(7*turn+1.3)+.09*Math.sin(16*turn+.4));
  }
  bubbles(out,rate,Math.round(13*seconds),random,t=>t,.16);
  return normalise(out,.8);
}

// The car drops into the lake: a dull blow, then falling spray and bubbles.
export function splashSound(rate,random=generator(72)){
  const length=Math.round(rate*1.7),out=new Float32Array(length);
  let low=0,dull=0;
  for(let i=0;i<length;i++){
    const t=i/rate,white=2*random()-1,rise=1-Math.exp(-t*60);
    // The spray loses its brightness as it falls back.
    low+=(.05+.5*Math.exp(-t*3.4))*(white-low);
    dull+=.03*(white-dull);
    out[i]=rise*(low*Math.exp(-t*3.1)+3.2*dull*Math.exp(-t*7)+.35*low*Math.exp(-((t-.42)**2)*26));
  }
  bubbles(out,rate,26,random,t=>.08+.7*t*t,.17);
  for(let i=1;i<=400;i++)out[length-i]*=i/400;
  return normalise(out,.85);
}
