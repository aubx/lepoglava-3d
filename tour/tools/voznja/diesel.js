// The tractor has no recording. Its engine note is built from the firing
// strokes of a slow three-cylinder diesel: a low thump from the block, the
// bark of the open exhaust and the sharp knock of injection. Each stroke is
// written around the end of the buffer so the loop has no seam.
const TAU=2*Math.PI;

export function generator(seed){
  return ()=>{
    seed=seed+0x6d2b79f5|0;
    let t=Math.imul(seed^seed>>>15,1|seed);
    t=t+Math.imul(t^t>>>7,61|t)^t;
    return ((t^t>>>14)>>>0)/4294967296;
  };
}

// rpm fixes the spacing of the strokes at normal playback speed. A working
// engine barks harder through the exhaust and knocks less than at idle.
export function dieselLoop(sampleRate,rpm,cycles=12,work=0,random=generator(35)){
  const strokes=3*cycles,spacing=sampleRate*40/rpm;
  const length=Math.round(spacing*strokes),out=new Float32Array(length);
  const cylinders=[1,.78,.9];
  const reach=Math.min(length,Math.ceil(sampleRate*.16));
  for(let k=0;k<strokes;k++){
    const start=Math.round(k*length/strokes);
    const gain=cylinders[k%3]*(.88+.24*random());
    const pitch=1+.05*(random()-.5),phase=random()*.6;
    let low=0,band=0;
    for(let i=0;i<reach;i++){
      const t=i/sampleRate,white=2*random()-1;
      low+=.1*(white-low);
      band+=.45*(white-low-band);
      const attack=1-Math.exp(-t*700);
      const thump=Math.exp(-t*34)*Math.sin(TAU*64*pitch*t+phase)+.45*Math.exp(-t*52)*Math.sin(TAU*127*pitch*t);
      const bark=Math.exp(-t*(58-18*work))*low*(1.5+2.2*work);
      const knock=Math.exp(-t*240)*band*(.5-.22*work);
      out[(start+i)%length]+=gain*attack*(thump+bark+knock);
    }
  }
  // Gear whine and tappets under the strokes, filtered around the loop twice
  // so the second pass starts from the state the first one ended in.
  const hiss=Float32Array.from({length},()=>2*random()-1);
  let bed=0;
  for(let pass=0;pass<2;pass++)for(let i=0;i<length;i++){
    bed+=.22*(hiss[i]-bed);
    if(pass)out[i]+=bed*(.05+.05*work);
  }
  let peak=0;
  for(const sample of out)peak=Math.max(peak,Math.abs(sample));
  for(let i=0;i<length;i++)out[i]*=.9/peak;
  return out;
}
