import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { loadAssets, resource } from '../../tour/tools/voznja/materials.js';
import { buildParked, parkedShadowLayer } from '../../tour/tools/voznja/parked.js';

import { offsetAt } from './route-data.js';
import { churchParking } from './corridor.js';

const sedan = 0, hatch = 1, suv = 2;
const white = 0xe9e9e3, silver = 0xc3c7c9, charcoal = 0x303236, blue = 0x2d4664;

function placements(compact,pavement) {
  const cars = [];
  // Use the forecourt divider normals, including the slight skew at Dom.
  // Local -Z is the front of each Tour model. Reverse turns it to the aisle.
  function row([ax,az],[bx,bz],depth,bays) {
    const dx = bx-ax, dz = bz-az, length = Math.hypot(dx,dz);
    const nx = -dz/length, nz = dx/length;
    for (const [i,bay] of bays.entries()) {
      if (!bay) continue;
      const [type,colour,reverse,shift=0,angle=0] = bay;
      const along = (i+.5)/bays.length;
      const x = ax+along*dx+nx*(depth+shift), z = az+along*dz+nz*(depth+shift);
      const yaw = Math.atan2(-nx,-nz) + (reverse ? Math.PI : 0) + angle;
      const model = compact ? sedan : type;
      cars.push({x,z,y:pavement(x,z).height,yaw,model,colour,vehicleIndex:cars.length});
    }
  }

  // October 2025, from the gallery to the conifer. The last three show
  // their tailgates to the road. Colours and offsets are estimates.
  row([6.31,-25.5],[7.5,-44.4],2.8,[
    [sedan,0x635f59,true,.01,-.016], [suv,0x646b72,true,-.01,.013],
    [sedan,silver,true,0,-.012], [hatch,0x828684,true,-.06,.026],
    [hatch,charcoal,false,.02,-.028], [suv,blue,false,-.02,.012], [hatch,0xb52f33,false,.01,-.018],
  ]);
  // The crossing opens into an aisle between two rows on OSM 1498761217
  // and 1498761295. Leave gaps between the groups visible from the street.
  row([-20.7,-204.6],[-10.8,-216.8],2.8,[
    [hatch,silver], [suv,0x252932], [sedan,white], null, [suv,white,true], null,
  ]);
  row([-7.9,-190.3],[-1.3,-176.2],2.63,[
    [hatch,charcoal,true], [sedan,0x625e55,true], [hatch,white,true], null, [sedan,blue],
  ]);
  // Across from the chapel the cars park perpendicular to the curve.
  // Leave the sidewalk and the open spaces fully traversable.
  const colours=[white,blue,charcoal,silver,0x55585a,0x847e76];
  for(let i=0;i<15;i++){
    if(i<3||i===8||(compact&&i%3===1))continue;
    const s=churchParking.start+1.6+i*2.7;
    const {x,z,dx,dz}=offsetAt(s,-churchParking.depth+2.86+.15*Math.sin(i*3.8));
    const yaw=Math.atan2(dz,-dx)+(i%3===0?0:Math.PI)+.035*Math.sin(i*2.1);
    cars.push({x,z,y:pavement(x,z).height,yaw,model:compact?sedan:i%3,
      colour:colours[i%colours.length],vehicleIndex:cars.length});
  }
  return cars;
}

// Skip relief and metallic maps before GLTFLoader requests any image decodes.
// The diffuse alpha still carries Tour's paint mask. Both source maps are
// square, and Tour's lean pass also caps uploads on older Safari versions.
function compactFinish(size) {
  return parser => ({
    name:'LepoglavaCompactFleet',
    beforeRoot() {
      if (parser.textureLoader.isImageBitmapLoader) {
        parser.textureLoader.setOptions({premultiplyAlpha:'none',resizeWidth:size,resizeHeight:size,resizeQuality:'high'});
      }
      for (const material of parser.json.materials) {
        delete material.normalTexture;
        const finish = material.pbrMetallicRoughness;
        delete finish.metallicRoughnessTexture;
        finish.roughnessFactor = .63;
        finish.metallicFactor = .1;
      }
    },
  });
}

export async function loadFleet(compact, light) {
  const loader = new GLTFLoader();
  const names = compact || light ? ['silver'] : ['silver','hatch','suv'];
  if (compact || light) loader.register(compactFinish(light ? 256 : 384));
  const models = await loadAssets(names,names.length,async name => (await loader.loadAsync(resource(name+'.glb'))).scene);
  // Tour stores the rims and fittings only in silver.glb. The other models
  // carry the matching UVs and an empty material slot for the same atlas.
  let atlas;
  for (const model of models) model.traverse(part => {
    if (part.material?.name !== 'Parked detail atlas') return;
    atlas ??= part.material;
    part.material = atlas;
  });
  if (!atlas?.map) throw new Error('Missing Tour fleet detail atlas');
  return models;
}

export function addFleet(scene, sun, contact, models) {
  const compact = models.length === 1;
  const pavement=contact.ground;
  const cars = placements(compact,pavement);
  // Keep the last bay by the foyer free. Add solid silhouettes for
  // Tour's headlamp rays without allocating damage buffers for these cars.
  for (const {x,z,yaw,model} of cars) {
    contact.box(x,z,[1.78,1.74,1.93][model],[4.57,4.07,4.60][model],yaw);
  }
  contact.seal();
  sun.shadow.camera.layers.enable(parkedShadowLayer);
  return buildParked(scene,models,cars,compact,pavement);
}
