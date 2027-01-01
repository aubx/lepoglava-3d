// Plan in metres, centred on the main entrance. The street is at negative z.
// OSM 1498761283 gives the diagonal joining the two parts of the hall.
// The visible render ends short of the footprint corner in both October
// views. The eaves, break in the upper storey and roof heights are estimates.
const half = Math.hypot(15.3,.8)/2;
const turn = [half,5.08];
const park = [-half,0], heel = [-10.84,4.18];
// Use the bearing from the mapped footprint, then
// set the visible shoulder back along it to match the parking-side view.
const along = d => [heel[0]+d,heel[1]+d*11.65/15.26];
const shoulder = along(13.91), elbow = along(11.57);
const yaw = Math.atan2(heel[1]-shoulder[1],shoulder[0]-heel[0]);
const length = 30.69;
const far = ([x,z]) => [x+Math.sin(yaw)*length,z+Math.cos(yaw)*length];
const outline = [park,[half,0],turn,elbow,shoulder,far(shoulder),far(heel),heel];
export const hallPlan = {
  half, turn, elbow, park, heel, shoulder, yaw, length, outline,
  x:10.7, z:-8.35, rotation:Math.atan2(15.3,.8),
};
export const hallWalls = outline.map(([x,z]) => {
  const c=Math.cos(hallPlan.rotation),s=Math.sin(hallPlan.rotation);
  return [hallPlan.x+c*x+s*z,hallPlan.z-s*x+c*z];
});
