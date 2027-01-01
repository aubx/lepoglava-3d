import {clamp,mix} from './site.js';

// Times and absolute positions in the local metre grid, followed by heading,
// pitch, vertical field of view and the minimum width of the composition.
// The camera banks very slightly in the turn over Obrtnička. It lands exactly
// at the live chase camera, including the longer arm on portrait displays.
const keys=[
  [0,   -1,41,168,.215,-.244,49,45, 0],
  [2.4, 16,43,105,.497,-.252,50,48,-.009],
  [4.8, 37,39, 49,.946,-.237,51,53,-.018],
  [7.0, 40,35,  1,1.432,-.186,53,51,-.015],
  [8.9, 23,29,-25,1.978,-.210,54,49,-.014],
  [10.6, 8,20,-28,2.597,-.363,52,47,-.008],
  [12.4, 2,10,-10,2.997,-.337,53,43, 0],
  [13.5, 1,5.3,1.6,3.051,-.252,54,42, 0],
];
export const flightLength=14.85;

export function flightCamera(){
  const end=[flightLength,0,0,0,0,0,0,0,0];
  const frames=[...keys,end];
  // Monotone cubic tangents avoid a kink at each key or an overshoot at
  // the top of the climb. Only the handoff comes to a full stop.
  function tangent(i,axis){
    const c=frames[i],b=frames[i+1],a=frames[i-1];
    if(!b)return 0;
    const r=(b[axis]-c[axis])/(b[0]-c[0]);
    if(!a)return r;
    const l=(c[axis]-a[axis])/(c[0]-a[0]);
    return r*l<=0?0:2*l*r/(l+r);
  }
  const point={};
  return (elapsed,aspect,eye,yaw,pitch,fov)=>{
    end[1]=eye.x;end[2]=eye.y;end[3]=eye.z;
    end[4]=yaw;end[5]=pitch;end[6]=fov;
    end[7]=Math.min(42,360/Math.PI*Math.atan(Math.tan(fov*Math.PI/360)*aspect));
    const time=clamp(elapsed,0,flightLength);
    let i=0;
    while(i<frames.length-2&&frames[i+1][0]<time)i++;
    const a=frames[i],b=frames[i+1];
    const step=b[0]-a[0],t=(time-a[0])/step;
    const value=axis=>mix(a[axis],b[axis],t*t*(3-2*t))+
      step*t*(1-t)*((1-t)*tangent(i,axis)-t*tangent(i+1,axis));
    point.x=value(1);point.y=value(2);point.z=value(3);
    point.yaw=value(4);point.pitch=value(5);point.roll=value(8);
    const byWidth=360/Math.PI*Math.atan(Math.tan(value(7)*Math.PI/360)/aspect);
    point.fov=clamp(Math.max(value(6),byWidth),39,99);
    return point;
  };
}
