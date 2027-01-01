// Two speeds of the same rear-mounted engine. Hysteresis keeps a small
// change in speed on a hill from repeatedly triggering a gear change.
export function engineState(speed, throttle, gear) {
  const v=Math.abs(speed);
  if(speed<0)gear=0;
  else if(v<.5||gear===0)gear=1;
  else if(gear<4 && v>[0,5.25,9.1,13.4][gear]+throttle*.75)gear++;
  else if(gear>1 && v<[0,0,3.8,7.3,11.4][gear])gear--;
  const rpm=Math.max(855+throttle*375, v*[594,556,322,211,154][gear]+throttle*192);
  return {gear,rpm:Math.min(rpm,4250)};
}

// A guided drive holds its own light throttle. The engine note and the gear
// on the speedometer both follow it.
export const tourThrottle=(p,input)=>p.brake?0:Math.max(.37,.8*(input.forward||0),p.boost||0);

// The governed three-cylinder diesel idles slowly and follows the throttle
// lever more than the road speed.
export function tractorEngine(speed, throttle) {
  return Math.min(2050,Math.max(640+throttle*520,Math.abs(speed)*255+throttle*160));
}
