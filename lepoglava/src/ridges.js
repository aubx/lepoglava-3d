import {BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Mesh, MeshStandardMaterial} from 'three';
import { ridges } from './ridge-data.js';

// Terrain outside the street survey. The centre has a depression so the
// extended terrain never crosses the road or the raised footways.
// Only the height samples are measured. Tree height and cover are estimates.
export function addRidges(scene,map) {
  const pos=[],ink=[],index=[],uv=[];
  const n=ridges[0][1].length;
  const rows=[[120,Array(n).fill(-55)],...ridges];
  const forest=new Color(0x324d35),field=new Color(0x889054);
  for(const [j,[radius,row]] of rows.entries()){
    for(let i=0;i<n;i++){
      const angle=Math.PI*2*i/n, x=Math.sin(angle), z=-Math.cos(angle);
      const h=row[i]??-28;
      const cover=j===0||row[i]===null?0:.59+.22*Math.cos(i*.9+j)+.19*Math.sin(i*3.1-j);
      // The end of Pavlina reaches the 300 m ring. Tuck the background
      // below the surveyed surface here so it cannot cover the carriageway.
      const y=h+cover*9-(j===1?18:0);
      const nearExit = radius<=300 && x<-.5 && z<-.28;
      pos.push(-35+radius*x,nearExit ? Math.min(-24,y) : y,-140+radius*z);
      const color=field.clone().lerp(forest,cover).multiplyScalar(.87+.31*Math.sin(i*3.74+j*9));
      if(map)color.multiplyScalar(3.0);
      // Let the existing surface grain read at canopy scale from the road.
      uv.push((radius*x+h)*.063,(radius*z-h)*.057);
      ink.push(...color.toArray());
      if(j){
        const a=(j-1)*n+i,b=(j-1)*n+(i+1)%n;
        index.push(a,b,a+n,b,b+n,a+n);
      }
    }
  }
  const geo=new BufferGeometry();
  geo.setAttribute('position',new Float32BufferAttribute(pos,3));
  geo.setAttribute('color',new Float32BufferAttribute(ink,3));
  if(map)geo.setAttribute('uv',new Float32BufferAttribute(uv,2));
  geo.setIndex(index);
  geo.computeVertexNormals();
  geo.userData.batch=true;
  const mesh=new Mesh(geo,new MeshStandardMaterial({map:map||null,side:DoubleSide,vertexColors:true,roughness:1}));
  mesh.name='Lepoglavski obzor';
  mesh.userData.landform=true;
  scene.add(mesh);
}
