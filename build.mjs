import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { copyFile, mkdir, mkdtemp, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { basename, dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { brotliCompressSync, constants, gzipSync } from 'node:zlib';
import { build } from 'esbuild';

const here = dirname(fileURLToPath(import.meta.url));
const src = join(here, 'src');
const engineDir = join(here, 'engine');
const publicDir = join(here, 'engine/public');
const dist = join(here, 'dist');
const sha = (data) => createHash('sha256').update(data).digest('hex').slice(0, 12);
const source = (name) => readFile(join(src, name), 'utf8');

const { sourceHash } = await import(join(engineDir, 'wasm/build.mjs'));
const { sourceHash: compiledHash } = await import(join(engineDir, 'wasm/module.js'));
if (sourceHash !== compiledHash) throw new Error('Tour packing sources and embedded WebAssembly have different versions.');

if (!existsSync(join(src, 'world.js'))) throw new Error('Lepoglava scene entry src/world.js is required.');
const compactMaps = ['asphalt_02', 'asphalt_04', 'bark_brown_02', 'clay_roof_tiles_02', 'concrete_pavement', 'grass_ground', 'white_plaster_02'];
const effects = ['motor', 'drive', 'road', 'brake', 'scrape', 'tyre-skid', 'bump', 'crunch', 'ignite'];
const assets = [
  ...compactMaps.map((name) => `${name}_diff_mobile.jpg`),
  ...effects.map((name) => `${name}.wav`),
  'ash.png', 'aspen.png', 'oak.png', 'pine.png', 'sky_mobile.hdr', 'sky-light.bin',
  'silver.glb', 'hatch.glb', 'suv.glb',
];
const cover = await readFile(join(src, 'cover.webp'));
const gallery = {};
for (const name of ['square', 'gallery', 'belostenca', 'crkva', 'crkva-ulaz', 'fico']) {
  const file = `view-${name}.webp`;
  gallery[file] = await readFile(join(src, file));
}
const galleryVersion = sha(Buffer.concat(Object.values(gallery)));
const catalog = {};
for (const name of assets) catalog[name] = `./res/${name}?v=${sha(await readFile(join(publicDir, 'res', name)))}`;
catalog['sky.hdr'] = catalog['sky_mobile.hdr'];
for (const name of ['autumn', 'live', 'live-advent', 'live-autumn', 'live-winter', 'snow', 'sun']) {
  const file = `weather-${name}.webp`;
  gallery[file] = await readFile(join(src, file));
  catalog[file] = `./res/${file}?v=${sha(gallery[file])}`;
}

const options = {
  absWorkingDir: here,
  bundle: true,
  metafile: true,
  minify: true,
  format: 'esm',
  target: ['es2022', 'safari16.4'],
  charset: 'ascii',
  supported: { 'template-literal': false },
  legalComments: 'inline',
  write: false,
};
const workerOptions = {
  ...options,
  format: 'iife',
  define: { __DRIVE_RESOURCES__: JSON.stringify(catalog) },
};
const worker = await build({ ...workerOptions, entryPoints: [join(engineDir, 'prepare-worker.js')] });
const common = {
  ...options,
  banner: { js: '/*! Lepoglava - Voznja | Pregrada Voznja runtime and third-party credits in credits.txt */' },
  define: {
    __DRIVE_RESOURCES__: JSON.stringify(catalog),
    __GALLERY_VERSION__: JSON.stringify(galleryVersion),
    __PREPARE_WORKER__: JSON.stringify(worker.outputFiles[0].text),
  },
};
const opening = await build({ ...common, entryPoints: [join(engineDir, 'opening.js')] });
const drive = await build({
  ...common,
  entryPoints: [join(engineDir, 'main.js')],
  format: 'iife',
  logLimit: 80,
  globalName: 'driveExports',
  define: { ...common.define, 'import.meta.url': 'driveURL' },
  banner: { js: common.banner.js + '\nfunction driveProgram(driveURL){' },
  footer: { js: 'return driveExports}\nexport const {preloadDrive,startDrive}=driveProgram(import.meta.url);' },
});
for (const { contents } of [...opening.outputFiles, ...drive.outputFiles]) {
  if (contents.some((byte) => byte > 127)) throw new Error('Tour bundles must remain ASCII to keep phone script memory bounded.');
}

const entry = Object.values(drive.metafile.outputs)[0];
const forbidden = new Set(['buildings.json', 'hills.json', 'horizon-data.js', 'jug-data.js', 'jug-homes-data.json', 'jug-lanes.js', 'kostel-data.js', 'sopot-data.js']);
for (const [file, { bytesInOutput }] of Object.entries(entry.inputs)) {
  if (bytesInOutput && forbidden.has(basename(file))) throw new Error(`Lepoglava build included Pregrada survey data: ${file}`);
}
if (process.argv.includes('--analyze')) {
  // Include workers and the loader, which have separate dependency graphs.
  const used = new Set([opening, drive, worker].flatMap(result =>
    Object.values(result.metafile.outputs).flatMap(output =>
      Object.keys(output.inputs).filter(file => output.inputs[file].bytesInOutput > 0))));
  for (const dir of ['engine', 'src']) {
    for (const name of await readdir(join(here, dir))) {
      if (name.endsWith('.js') && !used.has(dir + '/' + name)) {
        console.warn('No emitted code from ' + dir + '/' + name);
      }
    }
  }
  console.log(`${drive.outputFiles[0].contents.byteLength} drive.js bytes`);
  const inputs = Object.entries(entry.inputs).sort((a, b) => b[1].bytesInOutput - a[1].bytesInOutput);
  for (const [file, { bytesInOutput }] of inputs.slice(0, 20)) console.log(bytesInOutput, file);
} else {
  await assembleRelease();
}

async function loadingStyles() {
  const base = await readFile(join(publicDir, 'drive.css'), 'utf8');
  return base + "\n" + await source('cover.css');
}

async function assembleRelease() {
  const stage = await mkdtemp(join(here, '.release-'));
  try {
    await Promise.all(['res', 'pomoc', '.encoded'].map((name) => mkdir(join(stage, name))));
    const copyShared = (file) => copyFile(join(publicDir, file), join(stage, file));
    const driveBytes = drive.outputFiles[0].contents;
    const credits = (await readFile(join(here, 'NOTICE'), 'utf8')) + '\n' + await readFile(join(publicDir, 'credits.txt'), 'utf8');
    await Promise.all([
      copyFile(join(src, 'index.php'), join(stage, 'index.php')),
      writeFile(join(stage, 'opening.js'), opening.outputFiles[0].contents),
      writeFile(join(stage, 'drive.js'), driveBytes),
      writeFile(join(stage, '.encoded/drive.br'), brotliCompressSync(driveBytes, { params: {
        [constants.BROTLI_PARAM_QUALITY]: 10, [constants.BROTLI_PARAM_LGWIN]: 20,
      } })),
      writeFile(join(stage, '.encoded/drive.gzip'), gzipSync(driveBytes)),
      ...['vrijeme.php', 'app.json'].map(file => copyFile(join(src,file),join(stage,file))),
      writeFile(join(stage, 'cover.webp'), cover),
      ...['cover-portrait.webp','cover-tablet.webp'].map(file => copyFile(join(src,file),join(stage,file))),
      writeFile(join(stage, 'credits.txt'), credits),
      copyFile(join(src, 'router.php'), join(stage, 'router.php')),
      copyFile(join(src, 'help.html'), join(stage, 'pomoc/index.html')),
      copyFile(join(here, 'LICENSE'), join(stage, 'LICENSE.txt')),
      writeFile(join(stage, 'drive.css'), await loadingStyles()),
      ...['fico.svg', 'traktor.svg', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'icon-maskable.png'].map(copyShared),
      ...assets.map((name) => copyShared(`res/${name}`)),
      ...Object.entries(gallery).map(([name, data]) => writeFile(join(stage, 'res', name), data)),
    ]);
    const previous = stage + '-previous';
    if (existsSync(dist)) await rename(dist, previous);
    try { await rename(stage, dist); }
    catch (error) {
      if (existsSync(previous)) await rename(previous, dist);
      throw error;
    }
    if (existsSync(previous)) await rm(previous, { recursive: true });
    console.log(`Lepoglava: ${driveBytes.byteLength} drive.js bytes in ${relative(here, dist)}.`);
  } finally {
    if (existsSync(stage)) await rm(stage, { recursive: true });
  }
}
