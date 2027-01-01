// Build-only adaptations to Tour's world modules. Keep the shader code and
// algorithms in Tour. Never let a moved seam silently include a town survey.
export function worldProfile(name, source) {
  function change(from, to, replacement = '') {
    const start = source.indexOf(from);
    const end = to === '' ? source.length : to ? source.indexOf(to, start + from.length) : start + from.length;
    if (start < 0 || end < 0) throw new Error(`Lepoglava: review ${name} near ${from}`);
    source = source.slice(0, start) + replacement + source.slice(end);
  }
  switch (name) {
    case 'fico.js':
      // Commemorative registration for the town's first written mention.
      change("registration='PG-1334AD'",null,"registration='LP-1399AD'");
      break;
    case 'roadblocks.js':
      // Retain Tour's actual barrier, without importing Pregrada's roads.
      change("import {ridgeLanes}", "const alloys=", `import * as T from 'three';
import {frame,paintSurface,surface} from './mesh.js';
import {mix} from './site.js';
export {buildBarrier,retroreflector};
`);
      change('// Position removable', 'function retroreflector()');
      change('if(exit!==jugExits[1])cone(',null,'cone(');
      change('// The surfaces already in the scene', '');
      break;
    case 'mesh.js':
      // This short street has no later districts to build. Return retired
      // compact scratch pages instead of retaining a city-sized pool.
      change('spare.length<(regional()?128:512)',null,'spare.length<4');
      change('small.length<(regional()?512:2048)',null,'small.length<(compact?8:32)');
      break;
    case 'materials.js':
      // Retain the resource manifest, bounded loader and original HDR decoder.
      change("import {paintSurface, surface, looseGravel}", 'export const resource');
      change('// The leaf atlas reads', 'export async function loadSky()');
      break;
    case 'contact.js':
      // The grid works in any locality. Ground geometry, signs and parking
      // inventories after it are specific to Pregrada.
      change("import {churchDeck} from './vinagora-church-site.js';");
      change('import {BufferGeometry,Float32BufferAttribute}', 'import {utilityFlatbed}',
        "import {clamp,elevation} from './site.js';\n");
      change('import {squareStage,stageDeck}', '// Only solid objects');
      // Reuse Tour's packed wheel index. Only actual terrain participates,
      // never painted road markings, window glass or the underside of walls.
      change('function projector(field)', '');
      // This scene adds no further terrain. Keep just the used corners
      // of the last page and discard the construction hash and scratch page.
      change('  sample.addMeshes=addMeshes;',null,`  if(points.length)points[points.length-1]=room.slice(0,used*3);
  room.buffer.transfer?.(0);
  known.buffer.transfer?.(0);`);
      change('    runs.buffer.transfer?.(0);', null,
        '    for(const a of [size,last,cursor,earlier,runs])a.buffer.transfer?.(0);');
      change('const layer=/', 'const facePageShift=', 'const layer=/^(?:pavers|grass|carriageway|forecourt|court) /;\n');
      change('        if(ground&&!withinTerrainContact(x,z))continue;');
      change('    if(sample.ice&&height<lakeLevel&&bankDistance(x,z)<0)return {height:lakeLevel,soft:false};');
      break;
    case 'lamp-atlas.js':
      // Same two-metre cells and filtering. The local lights need an address range
      // of 384 m for the church. Only occupied pages take atlas space.
      change('scale=2,half=256;', null, 'scale=2,half=12;');
      change('atlasWidth=1024;', null, 'atlasWidth=128;');
      break;
    case 'atmosphere.js':
      change("import {createChristmas}", 'import {setAir,ridgeLight}');
      change('animateTrees,fountain,compact', null, 'animateTrees,lamps,createChristmas,compact');
      change('weatherSurfaces(scene,m,noise,fountain,', null, 'weatherSurfaces(scene,m,noise,lamps,');
      // world.prepare keeps the cached sun map around the active view,
      // including gallery and church views away from the vehicle.
      change('      // At night the directional light', '      vault.advance(dt);');
      change('    landSeason.value=w.winter?.28:1;');
      change('    if(casterChange){\n      streetKitSeason', '    if(christmas&&!decorations)',
        '    if(casterChange){streetKitSeason(w.winter);setSeason(w.winter||w.snowyWoods);}\n');
      change('      if(fountain.water.visible)fountain.update(time);');
      break;
    case 'weather-surfaces.js':
      change("import {gateFeet,spruce} from './festive-square.js';");
      change('import {breeze,leafMaterial,leafShadow}', '// Pool the static street lighting',
        "import {breeze,leafMaterial,leafShadow} from './foliage.js';\nconst winterGrass={value:0};\nconst roadMouths=[[-3.28,15.9]];\n\n");
      change('  for(const [x,z,r,l] of [[-60.4', '  const texture=new T.DataTexture(pixels,');
      // The road mesh carries lateral distance and station in its UVs.
      // Route those coordinates through Tour's existing UV varying, even
      // with textures disabled. Keep the snow noise in world space.
      change('mat.map===m.grass.map', null, 'mat===m.grass');
      change('const pane=windows||roomGlass||glazing||paint;',null,
        'const pane=road||windows||roomGlass||glazing||paint;');
      change('abs(pos.x)+.083*sin(pos.y*.11)-1.752)-.745',null,
        'abs(paneUv.x)+.042*sin(paneUv.y*.11)-1.72)-.58');
      change('      float basin=distance(townPos,fountainAt);', '      // Snow on the hut roof');
      change('      #ifdef TOWN_GROUND\n        if(festive>.5 && basin<32.)', '    }\n    vec2 delta=townXZ-townCar.xy;');
      change('  uniform float festive,townMirrorStore,fountainLit,churchColorWash;', '  uniform sampler2D beamDepth;',
        '  uniform float festive,townMirrorStore;\n');
      change('weatherSurfaces(scene,m,noise,fountain,', null, 'weatherSurfaces(scene,m,noise,lamps,');
      change('streetLighting(scene,fountain.lamps)', null, 'streetLighting(scene,lamps)');
      change('  breeze.lamps.value=pool.texture;', '    townRelief:{value:relief.texture}',
        '  breeze.lamps.value=pool.texture;\n  const vars={\n    ridgeLight,\n');
      change('      vars.churchColorWash.value=', '      vars.weather.value.set(');
      change('      m.glow.emissiveIntensity=.34+w.solar.night*2.19;');
      break;
  }
  return source;
}
