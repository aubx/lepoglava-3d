import {contactEast,contactSouth} from './terrain-contact.js';

// The high-resolution town ends at a complete tile of the regional grid.
export const westTown=-264,northTown=-236;
export const eastTown=westTown+36*48,southTown=northTown+55*48;
export const horizonBounds = {west:-600,east:eastTown,north:-560,south:southTown};

// The regional land carries the town land's name, and the town's tiles follow
// it in the scene. Only the town's vertices are one rectangular grid, in rows
// from the north-west.
export function townLand(scene){
  let town;
  scene.traverse(o=>{ if(!town&&o.name==='Kunagora'&&!o.userData.regional)town=o; });
  return town;
}

export function clipLandAxis(axis,lo,hi) {
  return [lo,...axis.filter(p=>p>lo&&p<hi),hi];
}

// Keep the fine town and river grids. The open approach to Tifon uses
// 5.25 m cells so 24-cell blocks still fit the 131 m terrain LOD limit.
// Return to 3.5 m around the forecourt, then 5.25 m toward the vineyard.
function axis(end,denseA,denseB,openStart,openEnd,openAgain=Infinity){
  const coords=[];
  for(let i=-1640;i<end+150;){
    coords.push(i);
    i+=i< -380||i>end+150?60:i< -240||i>end?12:i>=denseA&&i<denseB?1.5:
      (i>=openStart&&i<openEnd)||i>=openAgain?5.25:3.5;
  }
  return [...coords,end+150];
}
const inset=(axis,first,last)=>{
  const fine=[];
  for(let i=first+.26;i<last;i+=1.61)fine.push(i);
  return [...axis.filter(v=>v<first||v>=last),...fine].sort((a,b)=>a-b);
};

// The terrain is one rectangular grid. Its columns and rows are shared by
// the land mesh, the wheel contact and the channel that the river cuts.
let axes;
export function landAxes(){
  if(axes)return axes;
  const {east,south}=horizonBounds;
  // Keep the drop immediately behind the No.20 footway from bridging into
  // the lower lawn when the coarse landscape mesh crosses its retaining edge.
  const nearTown=inset(inset(axis(contactEast,89,174,504,600,740),-131,-48),305,322.2);
  // Resolve the lodge terrace cut before the western grid widens.
  const lodge=inset(nearTown,westTown,-224);
  // Resolve both steep aprons and the pool-side court in Bušin.
  const xs=clipLandAxis(inset(lodge,1358,1390),westTown,east);
  const zs=clipLandAxis(inset(inset(inset(axis(contactSouth,-36,114,771,1380,1510),-91,-42),182,219),511,543.5),northTown,south);
  return axes={xs,zs};
}

function widest(axis,value){
  let lo=0,hi=axis.length-1;
  while(hi-lo>1){
    const mid=(lo+hi)>>1;
    if(axis[mid]<=value)lo=mid;
    else hi=mid;
  }
  const a=Math.max(0,lo-1),b=Math.min(axis.length-1,hi+1);
  let gap=0;
  for(let i=a+1;i<=b;i++)gap=Math.max(gap,axis[i]-axis[i-1]);
  return gap;
}

// Longest diagonal of the terrain cells that touch a point. A triangle with
// one corner inside a cut reaches no farther than this beyond its edge.
export function landCell(x,z){
  if(z<northTown||x<westTown||x>eastTown||z>southTown)return Math.SQRT2*4;
  const {xs,zs}=landAxes();
  return Math.hypot(widest(xs,x),widest(zs,z));
}
