import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { copyFile, mkdir, mkdtemp, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { brotliCompressSync, constants, gzipSync } from 'node:zlib';
import { build } from 'esbuild';
import { plugins, replaceOnce } from "./profile.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const src = join(here, 'src');
const repo = resolve(here, '..');
const tourDir = join(repo, 'tour/tools/voznja');
const tourWeb = join(repo, 'tour/public/tour');
const dist = join(here, 'dist');
const sha = (data) => createHash('sha256').update(data).digest('hex').slice(0, 12);
const source = (name) => readFile(join(src, name), 'utf8');

const { sourceHash } = await import(join(tourDir, 'wasm/build.mjs'));
const { sourceHash: compiledHash } = await import(join(tourDir, 'wasm/module.js'));
if (sourceHash !== compiledHash) throw new Error('Tour packing sources and embedded WebAssembly have different versions.');


if (!existsSync(join(src, 'world.js'))) throw new Error('Lepoglava scene entry src/world.js is required.');
const sectionStart = '<div class="routes">';
const sectionEnd = '\n    </div>\n  </section>\n  <section id="views"';

async function localizedPage() {
  const original = await readFile(join(tourWeb, 'index.php'), 'utf8');
  let page = original.slice(original.indexOf('<!doctype html>'));
  page = page.replaceAll(/Pregradom|Pregrade|Pregradi|Pregradu|\bPregrada\b/g, (word) => ({
    'Pregradom': 'Lepoglavom', 'Pregrade': 'Lepoglave', 'Pregradi': 'Lepoglavi', 'Pregradu': 'Lepoglavu', 'Pregrada': 'Lepoglava',
  })[word]);
  page = page.replaceAll('Provozajte se zelenim Fićom kroz Lepoglavu u interaktivnom 3D prikazu grada.',
    'Provozajte se zelenim Fićom Ulicom hrvatskih pavlina od Doma kulture do crkve u Lepoglavi.');
  page = page.replaceAll('Trg Gospe Kunagorske', 'Ulica hrvatskih pavlina').replaceAll('Na trg', 'Na početak');
  page = page.replaceAll(' · Lepoglava.info', '');
  page = page.replace(/href="https:\/\/www\.pregrada\.info\/\?camera=[^"]+"/, 'href="#"');
  page = page.replace('Kamera uživo – Panorama Lepoglave (nova kartica)', 'Kamera uživo').replace('Sretna Nova godina iz Lepoglave!', 'Lepoglava · Vožnja gradom');
  page = replaceOnce(page, 'content="image/jpeg"', 'content="image/webp"');
  page = page.replace(/<meta property="og:image:(?:width|height)"[^>]+>\n\s*/g, '');
  page = page.replaceAll('Poletite kroz vatromet iznad Kunagore i snježne Lepoglave.', 'Vožnja Ulicom hrvatskih pavlina u Lepoglavi.');
  page = replaceOnce(page, 'Automatska vožnja odavde', 'Pokreni obilazak s najbližeg dijela rute');
  const start = page.indexOf(sectionStart);
  const end = page.indexOf(sectionEnd, start);
  if (start < 0 || end < 0) throw new Error('Missing Tour route selector markup');
  page = page.slice(0, start) + `<div class="routes">
      <button id="start-tour" data-route="loop"><svg><use href="#i-go"/></svg>Od Doma kulture do crkve</button>
      <button id="flyover"><svg><use href="#i-eye"/></svg>Prelet dionicom</button>` + page.slice(end);
  const posterStart = page.indexOf('<dialog id="poster"');
  const posterEnd = page.indexOf('<dialog id="install"', posterStart);
  if (posterStart < 0 || posterEnd < 0) throw new Error('Missing Tour poster shell');
  page = page.slice(0, posterStart) + `<dialog id="poster" aria-label="Plakat" tabindex="-1"><img alt=""><button aria-label="Zatvori plakat"><svg><use href="#i-close"/></svg></button></dialog>\n` + page.slice(posterEnd);
  page = page.replaceAll('Otvori plakat: 2. doček Nove godine u podne', 'Otvori plakat');
  page = replaceOnce(page, "driveAsset($preview ? 'app-preview.json' : 'app.json')", "driveAsset('app.json')");
  page = replaceOnce(page, '<li>Glavne ulice</li><li>Prilazi</li><li>Zatvoreno</li>', '<li>Glavne ulice</li><li>Prilazi</li><li><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a></li>');
  page = page.replaceAll('Popravi i kreni s trga', 'Popravi i kreni s početka');
  page = page.replaceAll('Zeleni Fićo ispred crkve i trga u Lepoglavi', 'Od Doma kulture do crkve u Lepoglavi');
  return (await source('index-profile.php')) + page;
}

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
  const path = join(src, file);
  gallery[file] = existsSync(path) ? await readFile(path) : cover;
}
const galleryVersion = sha(Buffer.concat(Object.values(gallery)));
const catalog = {};
for (const name of assets) catalog[name] = `./res/${name}?v=${sha(await readFile(join(tourWeb, 'res', name)))}`;
catalog['sky.hdr'] = catalog['sky_mobile.hdr'];
for (const name of ['autumn', 'live', 'live-advent', 'live-autumn', 'live-winter', 'snow', 'sun']) {
  const file = `weather-${name}.webp`;
  gallery[file] = await readFile(join(src, file));
  catalog[file] = `./res/${file}?v=${sha(gallery[file])}`;
}

const options = {
  absWorkingDir: here,
  bundle: true,
  minify: true,
  format: 'esm',
  target: ['es2022', 'safari16.4'],
  charset: 'ascii',
  supported: { 'template-literal': false },
  legalComments: 'inline',
  write: false,
  plugins,
};
const workerOptions = {
  ...options,
  format: 'iife',
  define: { __DRIVE_RESOURCES__: JSON.stringify(catalog) },
};
async function worker(name) {
  const result = await build({ ...workerOptions, entryPoints: [join(tourDir, name)] });
  return JSON.stringify(result.outputFiles[0].text);
}
const common = {
  ...options,
  banner: { js: '/*! Lepoglava - Voznja | Pregrada Voznja runtime and third-party credits in credits.txt */' },
  define: {
    __DRIVE_RESOURCES__: JSON.stringify(catalog),
    __GALLERY_VERSION__: JSON.stringify(galleryVersion),
    // Site-specific bakes from Pregrada cannot be used with the Lepoglava survey.
    __DRIVE_BAKES__: '{}',
    __FLIGHT_URL__: JSON.stringify('./ponoc-disabled.js'),
    __PREPARE_WORKER__: await worker('prepare-worker.js'),
    __TERRAIN_WORKER__: await worker('terrain-worker.js'),
  },
};
const opening = await build({ ...common, entryPoints: [join(tourDir, 'opening.js')] });
const drive = await build({
  ...common,
  entryPoints: [join(tourDir, 'main.js')],
  format: 'iife',
  logLimit: 80,
  globalName: 'driveExports',
  define: { ...common.define, 'import.meta.url': 'driveURL' },
  banner: { js: common.banner.js + '\nfunction driveProgram(driveURL){' },
  footer: { js: 'return driveExports}\nexport const {preloadDrive,startDrive}=driveProgram(import.meta.url);' },
  metafile: true,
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
  console.log(`${drive.outputFiles[0].contents.byteLength} drive.js bytes`);
  const inputs = Object.entries(entry.inputs).sort((a, b) => b[1].bytesInOutput - a[1].bytesInOutput);
  for (const [file, { bytesInOutput }] of inputs.slice(0, 20)) console.log(bytesInOutput, file);
} else {
  await assembleRelease();
}

async function loadingStyles() {
  const base = await readFile(join(tourWeb, 'drive.css'), 'utf8');
  return base + "\n" + await source('cover.css');
}

async function assembleRelease() {
  const stage = await mkdtemp(join(here, '.release-'));
  try {
    await Promise.all(['res', 'pomoc', '.encoded'].map((name) => mkdir(join(stage, name))));
    const copyTour = (file) => copyFile(join(tourWeb, file), join(stage, file));
    const driveBytes = drive.outputFiles[0].contents;
    const manifest = JSON.parse(await readFile(join(tourWeb, 'app.json'), 'utf8'));
    Object.assign(manifest, { id: './', name: 'Vožnja Lepoglavom', short_name: 'Lepoglava', description: 'Od Doma kulture do crkve u Lepoglavi.' });
    const originalWeather = await readFile(join(tourWeb, 'vrijeme.php'), 'utf8');
    const weather = replaceOnce(replaceOnce(originalWeather,
      "const DEFAULT_SOURCE = 'https://www.pregrada.info/v2/voznja/vrijeme.php';", "const DEFAULT_SOURCE = 'off';"),
      "getenv('PREGRADA_TOUR_WEATHER_SOURCE')", "getenv('LEPOGLAVA_WEATHER_SOURCE')");
    const credits = `Lepoglava Vožnja\n\nPregrada Vožnja engine, car models and interface by Pregrada Vožnja contributors (Apache 2.0).\nMap data © OpenStreetMap contributors (ODbL), https://www.openstreetmap.org/copyright\nTerrain heights derived from DGU RH_ELEV_106, https://geoportal.dgu.hr/\n\nSources for the shared Tour runtime follow; the Lepoglava build uses a subset of these assets.\n\n` + await readFile(join(tourWeb, 'credits.txt'), 'utf8');
    await Promise.all([
      writeFile(join(stage, 'index.php'), await localizedPage()),
      writeFile(join(stage, 'opening.js'), opening.outputFiles[0].contents),
      writeFile(join(stage, 'drive.js'), driveBytes),
      writeFile(join(stage, '.encoded/drive.br'), brotliCompressSync(driveBytes, { params: {
        [constants.BROTLI_PARAM_QUALITY]: 10, [constants.BROTLI_PARAM_LGWIN]: 20,
      } })),
      writeFile(join(stage, '.encoded/drive.gzip'), gzipSync(driveBytes)),
      writeFile(join(stage, 'vrijeme.php'), weather),
      writeFile(join(stage, 'app.json'), JSON.stringify(manifest) + '\n'),
      writeFile(join(stage, 'cover.webp'), cover),
      ...['cover-portrait.webp','cover-tablet.webp'].map(file => copyFile(join(src,file),join(stage,file))),
      writeFile(join(stage, 'credits.txt'), credits),
      writeFile(join(stage, 'ponoc-disabled.js'), 'export async function play() {}\n'),
      copyFile(join(src, 'router.php'), join(stage, 'router.php')),
      copyFile(join(src, 'help.html'), join(stage, 'pomoc/index.html')),
      copyFile(join(repo, 'LICENSE'), join(stage, 'LICENSE.txt')),
      writeFile(join(stage, 'drive.css'), await loadingStyles()),
      ...['fico.svg', 'traktor.svg', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'icon-maskable.png'].map(copyTour),
      ...assets.map((name) => copyTour(`res/${name}`)),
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
    console.log(`Lepoglava: ${driveBytes.byteLength} drive.js bytes in ${relative(repo, dist)}.`);
  } finally {
    if (existsSync(stage)) await rm(stage, { recursive: true });
  }
}
