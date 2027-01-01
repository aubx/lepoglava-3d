import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const src = join(here, 'src');
const repo = resolve(here, '..');
const tourDir = join(repo, 'tour/tools/voznja');
const three = join(repo, 'node_modules/three');
const isTour = (path) => path.startsWith(tourDir + '/');

const { lepoglavaRoutes } = await import(join(src, 'route-profile.mjs'));
const worldProfilePath = join(src, 'world-profile.js');
const { worldProfile } = await import(worldProfilePath);
const worldTransforms = new Set([
  'fico.js', 'roadblocks.js', 'mesh.js', 'atmosphere.js', 'contact.js', 'lamp-atlas.js', 'materials.js', 'shader-links.js', 'weather-surfaces.js',
]);

export function replaceOnce(text, from, to) {
  const first = text.indexOf(from);
  if (first < 0 || text.indexOf(from, first + from.length) >= 0) {
    throw new Error(`Lepoglava profile expected exactly one matching source fragment: ${from}`);
  }
  return text.replace(from, to);
}

const profile = {
  name: 'lepoglava-build-profile',
  setup(api) {
    // The local package pins the same version as Tour, including its addons.
    api.onResolve({ filter: /^three(?:\/addons\/.*)?$/ }, ({ path }) => ({
      path: path === 'three' ? join(three, 'build/three.module.js') : join(three, 'examples/jsm', path.slice(13)),
    }));
    api.onResolve({ filter: /^\.\/tree-clearance\.js$/ }, ({ importer }) => {
      if (isTour(importer)) return { path: join(src, 'vegetation.js') };
    });
    api.onResolve({ filter: /^\.\/site\.js$/ }, ({ importer }) => {
      if (isTour(importer)) return { path: 'site', namespace: 'lepoglava-shared' };
    });
    api.onLoad({ filter: /^site$/, namespace: 'lepoglava-shared' }, async () => {
      const original = await readFile(join(tourDir, 'site.js'), 'utf8');
      const start = original.indexOf('export const site =');
      const end = original.indexOf('function sampleGrid', start);
      if (start < 0 || end < 0) throw new Error('Missing shared Tour math helpers');
      return {
        contents: original.slice(start, end) + "export {driveRoads,elevation,roadX,roadHalfWidth} from 'lepoglava:route'; export const sideRoads=[];",
        resolveDir: tourDir,
      };
    });
    api.onResolve({ filter: /^\.\/(traffic-signal|wrong-way|footprints|waitress)\.js$/ }, ({ path, importer }) => {
      if (isTour(importer)) return { path: basename(path), namespace: 'lepoglava-shared' };
    });
    api.onLoad({ filter: /\.js$/, namespace: 'lepoglava-shared' }, async ({ path }) => {
      const original = await readFile(join(tourDir, path), 'utf8');
      let contents;
      if (path === 'traffic-signal.js') {
        // This short street has no mapped signals. Retain the timing helper
        // without binding the Gajeva junction to a nonexistent local lane.
        const start = original.indexOf('export function gajevaSignalStage');
        const end = original.indexOf('const crossing=crossings.find');
        if (start < 0 || end < 0) throw new Error('Review Tour traffic-signal profile');
        contents = original.slice(start, end) + 'export const ranGajevaRed=()=>false;';
      } else if (path === 'wrong-way.js') {
        // Keep the tracking algorithm; both lanes in this survey are two-way.
        const start = original.indexOf('export function facesTraffic');
        if (start < 0) throw new Error('Review Tour wrong-way profile');
        contents = 'const lanes=[];\n' + original.slice(start);
      } else if (path === 'footprints.js') {
        const start = original.indexOf('export function planCorners');
        if (start < 0) throw new Error('Review Tour street footprints profile');
        contents = "export {localWalls as footprints} from 'lepoglava:route';\n" + original.slice(start);
      } else {
        // The speech bubble can be reused without the Pregrada-only cafe,
        // person assets and regional planted terrain they depend on.
        const start = original.indexOf('const lines=');
        if (start < 0) throw new Error('Review Tour speech bubble profile');
        contents = "import * as T from 'three'; import {pageTop} from './page-view.js';\n" + original.slice(start);
      }
      return { contents, resolveDir: tourDir };
    });
    api.onResolve({ filter: /^\.\/(world|storage-key|gorica-shore)\.js$/ }, ({ path, importer }) => {
      if (!isTour(importer)) return undefined;
      const target = join(src, basename(path));
      return existsSync(target) ? { path: target } : undefined;
    });
    api.onLoad({ filter: /[/\\]voznja[/\\][^/\\]+\.js$/ }, async ({ path }) => {
      if (!isTour(path)) return undefined;
      const name = basename(path);
      if (!worldTransforms.has(name) && !['air.js', 'conditions.js', 'foliage.js', 'opening.js', 'parked.js', 'sky.js', 'tyre-spray.js', 'tyre-tracks.js'].includes(name)) {
        return undefined;
      }
      let contents = await readFile(path, 'utf8');
      if (worldTransforms.has(name)) contents = worldProfile(name, contents);
      if (name === 'foliage.js') contents = replaceOnce(contents, 'const S=512;', 'const S=256;');
      if (name === 'parked.js') {
        // On a phone the two reduced Tour tiers cover the whole viewing
        // range. Drop the source scan before creating any instanced rows.
        contents = replaceOnce(contents, '    const seated = valid.map(',
          '    if (compact) for (const asset of assets) if (asset) asset.lods[detail] = [];\n    const seated = valid.map(');
        contents = replaceOnce(contents, ': distance <= nearDistance*', ': batches[detail].length && distance <= nearDistance*');
      }
      if (name === 'opening.js') {
        contents = replaceOnce(contents, 'Pregrada, vožnja gradom: podaci o grešci', 'Lepoglava, vožnja gradom: podaci o grešci');
      }
      if (name === 'conditions.js') contents = replaceOnce(contents, "title:'Pregrada · '", "title:'Lepoglava · '");
      // Remove standalone shader comments as the production Tour compiler does.
      if (['air.js', 'sky.js', 'tyre-spray.js', 'tyre-tracks.js', 'weather-surfaces.js'].includes(name)) {
        contents = contents.replace(/^[ \t]*\/\/[^\n]*$/gm, '');
      }
      return { contents, resolveDir: dirname(path), loader: 'js' };
    });
  },
};

export const plugins = [lepoglavaRoutes(tourDir), profile];
