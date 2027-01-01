<?php
declare(strict_types=1);

header('Content-Type: text/html; charset=UTF-8');
header('Cache-Control: no-cache, must-revalidate');

function driveAsset(string $name): string
{
    $hash = hash_file('sha256', __DIR__ . '/' . $name);
    // A separate path keeps mobile requests out of shared CDN entries.
    // Relative imports in drive.js resolve under that same path.
    $prefix = MOBILE_ASSETS && !str_ends_with($name, '.json') ? './mobile/' : './';
    return $prefix . $name . '?v=' . substr((string) $hash, 0, 12);
}

// The side roads added to Kostel and Plemenšćina on 30 December 2026. Set this
// to false to leave them out for every visitor. One visit leaves them out with
// ?sporedne=ne, and an iPhone's lighter picture never builds them. An iPhone's
// normal picture builds them only with ?sporedne=da.
const SIDE_ROADS = true;

$requestPath = rawurldecode(explode('?', $_SERVER['REQUEST_URI'] ?? '', 2)[0]);
$preview = preg_match('~^/+tour2(?:/|$)~', $requestPath) === 1;
define('MOBILE_ASSETS', $preview && preg_match('~iPhone|iPad|iPod|Macintosh.*Mobile~i', $_SERVER['HTTP_USER_AGENT'] ?? '') === 1);
$tourUrl = 'https://apps.pregrada.info' . ($preview ? '/tour2/' : '/tour/');
$previewLabel = $preview ? ' · Pregled' : '';
$shareKeys = array_fill_keys([
    'ponoc', 'pogled', 'vrijeme', 'sunce', 'bozic', 'ukrasi', 'zima', 'sat',
    'oblaci', 'magla', 'kisa', 'snijeg', 'pokrivac', 'mokro', 'vjetar', 'grafika',
], true);
$shareQuery = http_build_query(array_filter(array_intersect_key($_GET, $shareKeys), 'is_string'), encoding_type: PHP_QUERY_RFC3986);
$shareUrl = htmlspecialchars($tourUrl . ($shareQuery === '' ? '' : '?' . $shareQuery), ENT_QUOTES, 'UTF-8');
$midnight = ($_GET['ponoc'] ?? '') === '1';
$shareImage = $tourUrl . substr(driveAsset($midnight ? 'share-ponoc.jpg' : 'share-preview.jpg'), 2);
?>
<!doctype html>
<html lang="hr" prefix="og: https://ogp.me/ns#"<?= $preview ? ' data-tour-preview' : '' ?><?= SIDE_ROADS ? '' : ' data-side-roads="off"' ?>>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="theme-color" content="#172732">
  <title>Vožnja Pregradom<?= $previewLabel ?> · Pregrada.info</title>
  <meta name="description" content="Provozajte se zelenim Fićom kroz Pregradu u interaktivnom 3D prikazu grada.">
  <meta property="og:type" content="website">
  <meta property="og:locale" content="hr_HR">
  <meta property="og:title" content="<?= $midnight ? 'Sretna Nova godina iz Pregrade!' : 'Pregrada · Vožnja gradom' . $previewLabel ?>">
  <meta property="og:description" content="<?= $midnight ? 'Poletite kroz vatromet iznad Kunagore i snježne Pregrade.' : 'Provozajte se zelenim Fićom kroz Pregradu u interaktivnom 3D prikazu grada.' ?>">
  <meta property="og:url" content="<?= $shareUrl ?>">
  <meta property="og:image" content="<?= $shareImage ?>">
  <meta property="og:image:type" content="image/jpeg">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="<?= $midnight ? 'Vatromet i čestitka iznad snježnog središta Pregrade' : 'Zeleni Fićo ispred crkve i trga u Pregradi' ?>">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="icon" href="./fico.svg" type="image/svg+xml">
  <link rel="apple-touch-icon" href="<?= driveAsset('icon-180.png') ?>">
  <link rel="manifest" href="<?= driveAsset($preview ? 'app-preview.json' : 'app.json') ?>">
  <meta name="apple-mobile-web-app-title" content="Pregrada<?= $previewLabel ?>">
  <meta name="apple-mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
  <link rel="preload" as="image" media="(aspect-ratio &lt; 3/5)" href="<?= driveAsset('cover-portrait.webp') ?>">
  <link rel="preload" as="image" media="(min-aspect-ratio: 3/5) and (orientation: portrait)" href="<?= driveAsset('cover-tablet.webp') ?>">
  <link rel="preload" as="image" media="(orientation: landscape)" href="<?= driveAsset('cover.webp') ?>">
  <script>
    // Safari on an iPhone colours the strips behind its clock and toolbar from
    // any fixed layer it finds in the first paint, and keeps that colour. The
    // layout without fixed layers must therefore apply before anything shows.
    // The page starts 47 points or more down the screen on these phones.
    if (/iPhone/.test(navigator.userAgent) && navigator.standalone !== true) {
      document.documentElement.classList.add('under-bar');
      document.documentElement.style.setProperty('--screen', Math.max(screen.width, screen.height) - 47 + 'px');
    }
  </script>
  <link rel="stylesheet" href="<?= driveAsset('drive.css') ?>">
</head>
<body>
<svg xmlns="http://www.w3.org/2000/svg" class="icons" aria-hidden="true">
  <symbol id="i-mark" viewBox="0 0 42 38">
    <path d="M1 34Q7 30 14 31T27 30T41 31M7 30V13L10.5 4 14 13V22L21 18 28 22V13L31.5 4 35 13V29M7 14H14M28 14H35M10.5 1V5M31.5 1V5M9 2.5H12M30 2.5H33M18 31V28A3 3 0 0 1 24 28V30M10.5 18V21M31.5 18V21"/>
  </symbol>
  <symbol id="i-gear" viewBox="0 0 24 24">
    <path d="M9.85 4.50 L10.39 1.83 L13.61 1.83 L14.15 4.50 L15.78 5.18 L18.05 3.67 L20.33 5.95 L18.82 8.22 L19.50 9.85 L22.17 10.39 L22.17 13.61 L19.50 14.15 L18.82 15.78 L20.33 18.05 L18.05 20.33 L15.78 18.82 L14.15 19.50 L13.61 22.17 L10.39 22.17 L9.85 19.50 L8.22 18.82 L5.95 20.33 L3.67 18.05 L5.18 15.78 L4.50 14.15 L1.83 13.61 L1.83 10.39 L4.50 9.85 L5.18 8.22 L3.67 5.95 L5.95 3.67 L8.22 5.18Z"/>
    <circle cx="12" cy="12" r="3.7"/>
  </symbol>
  <symbol id="i-tilt" viewBox="0 0 24 24"><rect x="7" y="3" width="10" height="18" rx="2" transform="rotate(22 12 12)"/><path d="M4 5 1 8l3 3m16 2 3 3-3 3"/></symbol>
  <symbol id="i-car" viewBox="0 0 24 24"><path d="M3 11 5.3 5.5Q5.6 5 7 5H17Q18.4 5 18.7 5.5L21 11M3 11H21Q22 11 22 13V18H2V13Q2 11 3 11M4 18V20M20 18V20M5 14.5H7M17 14.5H19"/></symbol>
  <symbol id="i-people" viewBox="0 0 24 24"><circle cx="9" cy="7" r="3.6"/><path d="M2 21V19Q2 14 9 14T16 19V21M16 3.6a3.6 3.6 0 0 1 0 7M18 14.5Q22 15.4 22 19V21"/></symbol>
  <symbol id="i-paint" viewBox="0 0 24 24"><path d="M12 2A10 10 0 0 0 12 22c3 0 3-2 2-4s0-3 3-3C25 15 23 2 12 2Z"/><path stroke-width="2.8" d="M7 9h.01M12 6.5h.01M17 9h.01M6 14h.01"/></symbol>
  <symbol id="i-cam" viewBox="0 0 24 24"><path d="M3 7H6.7L8.7 4H15.3L17.3 7H21Q22 7 22 8V18Q22 20 20 20H4Q2 20 2 18V8Q2 7 3 7Z"/><circle cx="12" cy="13" r="4.3"/></symbol>
  <symbol id="i-map" viewBox="0 0 24 24"><path d="M2.5 6L9 3 15 6 21.5 3V18L15 21 9 18 2.5 21ZM9 3V18M15 6V21"/></symbol>
  <symbol id="i-pause" viewBox="0 0 24 24"><path stroke-width="3.6" d="M8 5V19M16 5V19"/></symbol>
  <symbol id="i-check" viewBox="0 0 24 24"><path d="m6 12 4 4 8-8"/></symbol>
  <symbol id="i-go" viewBox="0 0 24 24"><path fill="currentColor" stroke="none" d="M6 4Q6 2 8 3L21 11Q22.5 12 21 13L8 21Q6 22 6 20Z"/></symbol>
  <symbol id="i-help" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.5"/><path d="M9 9a3 3 0 1 1 4.7 2.5c-1.2.8-1.7 1.2-1.7 2.5"/><circle cx="12" cy="17" r="1" fill="currentColor" stroke="none"/></symbol>
  <symbol id="i-close" viewBox="0 0 24 24"><path d="M5 5L19 19M19 5L5 19"/></symbol>
  <symbol id="i-sound" viewBox="0 0 24 24">
    <path d="M3 9H7L12 5V19L7 15H3Z"/><path d="M16 8Q20 12 16 16M19 5Q26 12 19 19"/>
  </symbol>
  <symbol id="i-muted" viewBox="0 0 24 24"><path d="M3 9H7L12 5V19L7 15H3ZM16 9L22 15M22 9L16 15"/></symbol>
  <symbol id="i-full" viewBox="0 0 24 24"><path d="M4 10V4H10M14 4H20V10M20 14V20H14M10 20H4V14"/></symbol>
  <symbol id="i-turn" viewBox="0 0 24 24"><path d="M6 21V10A6 6 0 0 1 18 10V17M13.5 13L18 17.5 22.5 13"/></symbol>
  <symbol id="i-repair" viewBox="0 0 24 24"><path d="M22 6a6 6 0 0 1-7.9 6.7L6 21a2 2 0 0 1-3-3l8.2-8A6 6 0 0 1 18 2l-4 4 4 4Z"/></symbol>
  <symbol id="i-reset" viewBox="0 0 24 24"><path d="M4 4V10H10M4 10A8.3 8.3 0 1 1 5.2 17"/></symbol>
  <symbol id="i-left" viewBox="0 0 24 24"><path stroke-width="2.5" d="M14.75 5L7.75 12 14.75 19"/></symbol>
  <symbol id="i-pedal" viewBox="0 0 24 24"><rect x="6" y="2" width="12" height="20" rx="3"/><path d="M10 6V18M14 6V18"/></symbol>
  <symbol id="i-brake" viewBox="0 0 24 24"><rect x="2" y="6" width="20" height="12" rx="3"/><path d="M6 10V14M10 10V14M14 10V14M18 10V14"/></symbol>
  <symbol id="i-eye" viewBox="0 0 24 24"><path d="M2 12Q12 -3 22 12Q12 27 2 12Z"/><circle cx="12" cy="12" r="3.1"/></symbol>
  <symbol id="i-chev" viewBox="0 0 24 24"><path d="M10 6L16 12 10 18"/></symbol>
  <symbol id="i-sun" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4.65"/><path d="M12 1V4M12 20V23M1 12H4M20 12H23M4.3 4.3L6.4 6.4M17.6 17.6L19.7 19.7M4.3 19.7L6.4 17.6M17.6 6.4L19.7 4.3"/></symbol>
  <symbol id="i-autumn" viewBox="0 0 24 24"><path d="M5 19C1 8 12 4 21 3c0 10-4 18-13 16M3 22 17 9M9 16v-5m3 2 5 1"/></symbol>
  <symbol id="i-cloud" viewBox="0 0 24 24"><path d="M6.5 19a4.5 4.5 0 0 1-.6-8.96A6.5 6.5 0 0 1 18.6 11a4.02 4.02 0 0 1-.6 8Z"/></symbol>
  <symbol id="i-rain" viewBox="0 0 24 24"><path d="M5 14a4 4 0 0 1 1-7.9A6.5 6.5 0 0 1 18.2 7a3.6 3.6 0 0 1 .8 7M8 14l-2 5M13 14l-3 8M18 14l-2 5"/></symbol>
  <symbol id="i-fog" viewBox="0 0 24 24"><path d="M4.3 11a3 3 0 0 1 2.4-5.3A5.2 5.2 0 0 1 16.8 7.1a3.2 3.2 0 0 1 3.6 3.9M5 10H16M2 14H20M5 18H22M2 22H14"/></symbol>
  <symbol id="i-snow" viewBox="0 0 24 24"><path d="M12 1V23M2.5 6.5L21.5 17.5M2.5 17.5L21.5 6.5M9 3L12 6 15 3M9 21L12 18 15 21M2.7 10.1L6.7 9 5.6 5M18.4 19L17.3 15 21.3 13.9M2.7 13.9L6.7 15 5.6 19M18.4 5L17.3 9 21.3 10.1"/></symbol>
  <symbol id="i-live" viewBox="0 0 24 24"><circle cx="12" cy="12" r="2" fill="currentColor"/><path d="M8 7.6Q3.3 12 8 16.4M16 7.6Q20.7 12 16 16.4M5 4.5Q-2.7 12 5 19.5M19 4.5Q26.7 12 19 19.5"/></symbol>
  <symbol id="i-weather" viewBox="0 0 24 24"><path d="M8.2 12.26A4.55 4.55 0 1 1 14.5 8M10 1.3V3M1.3 9.8H3M3.9 3.8L5.1 5M16 3.8L14.9 5M3.9 15.9L5.1 14.8M9.6 21a3.45 3.45 0 1 1 .3-6.89A4.9 4.9 0 0 1 19.6 15.1a3 3 0 0 1-.6 5.9Z"/></symbol>
  <symbol id="i-bozic" viewBox="0 0 24 24"><path d="M12 2 6.7 9h2.5l-4.4 5.4h3.1L3.8 19h16.4l-4.1-4.6h3.1L14.8 9h2.5ZM12 19v3M3 4v3M1.5 5.5h3M20 3v3M18.5 4.5h3"/></symbol>
</svg>
<main id="drive" aria-label="Vožnja Pregradom">
  <canvas id="scene" aria-label="3D vožnja središtem Pregrade" tabindex="0" inert></canvas>
  <div id="intro" hidden>
    <div class="caption">
      <span>Hrvatsko zagorje</span>
      <strong>Pregrada</strong>
    </div>
    <button id="skip" class="glass" aria-label="Preskoči uvod">
      Preskoči
      <svg viewBox="0 0 32 32" aria-hidden="true">
        <circle cx="16" cy="16" r="14" opacity=".24"/>
        <circle id="flight-progress" cx="16" cy="16" r="14" pathLength="100" transform="rotate(-90 16 16)" stroke-dasharray="0 101"/>
        <path d="M12.5 11.5 18 16l-5.5 4.5M20 11.5v9"/>
      </svg>
    </button>
  </div>
  <div id="hud" hidden>
    <?php if ($preview): ?>
    <div id="drive-stats" role="group" aria-label="Statistika prikaza">
      <span id="stats-fps" title="Iscrtane slike u sekundi">– FPS</span>
      <span id="stats-memory" title="Podatak o memoriji nije dostupan">Mem. –</span>
      <span id="stats-resolution" title="Razlučivost prikaza u pikselima"></span>
    </div>
    <?php endif; ?>
    <a id="klet-camera" hidden href="https://www.pregrada.info/?camera=pregrada-panorama&amp;tab=live"
       target="_blank" rel="noopener" aria-label="Kamera uživo – Panorama Pregrade (nova kartica)">
      <svg viewBox="0 0 32 32" aria-hidden="true">
        <rect x="3" y="8" width="18" height="16" rx="4" fill="currentColor"/>
        <path d="M24 13l5-3v12l-5-3z" fill="currentColor"/>
        <circle cx="9" cy="14" r="2.5" fill="#ff4654" stroke="none"/>
      </svg>
      <span>Kamera uživo ↗</span>
    </a>
    <div class="top">
      <div class="identity glass">
        <svg aria-hidden="true"><use href="#i-mark"/></svg>
        <div><h1>Pregrada</h1><button id="street-map" title="Prikaži na karti (M)" aria-haspopup="dialog" aria-controls="menu"><span id="street">Trg Gospe Kunagorske</span></button></div>
      </div>
      <div id="junction" role="group" aria-label="Sljedeće raskrižje" hidden>
        <button class="glass" data-side="-1" aria-pressed="false"><svg aria-hidden="true"><use href="#i-left"/></svg><span></span></button>
        <button class="glass" data-side="0" aria-pressed="false"><svg class="up" aria-hidden="true"><use href="#i-left"/></svg><span></span></button>
        <button class="glass" data-side="1" aria-pressed="false"><svg class="flip" aria-hidden="true"><use href="#i-left"/></svg><span></span></button>
      </div>
      <div class="toolbar glass" role="group" aria-label="Kontrole prikaza">
        <button id="points" title="Karta i pogledi (M)" aria-label="Karta i pogledi" aria-haspopup="dialog" aria-controls="menu"><svg><use href="#i-map"/></svg></button>
        <button id="camera" title="Promijeni kameru (C)" aria-label="Promijeni kameru"><svg><use href="#i-cam"/></svg></button>
        <button id="pause" title="Postavke i stanka (Esc)" aria-haspopup="dialog" aria-controls="menu"><svg><use href="#i-gear"/></svg>Postavke</button>
        <a id="help" href="./pomoc/" target="_blank" rel="noopener" title="Pomoć i upute (nova kartica)" aria-label="Pomoć i upute (nova kartica)">
          <svg aria-hidden="true"><use href="#i-help"/></svg>
        </a>
      </div>
    </div>
    <button id="map" class="glass" aria-label="Povećaj kartu" title="Povećaj kartu (M)" aria-haspopup="dialog" aria-controls="menu">
      <canvas id="locator" width="390" height="492" aria-hidden="true"></canvas>
    </button>
    <div id="instrument" class="glass">
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <path class="ring" d="M22.2 93A50 50 0 1 1 97.8 93" pathLength="100"/>
        <path class="readout" id="arc" d="M22.2 93A50 50 0 1 1 97.8 93" pathLength="100"/>
      </svg>
      <div><span id="speed">0</span><small>km/h</small></div>
      <span id="gear">D1</span>
    </div>
    <div id="prompt">
      <div class="keys glass"><span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> Vožnja</span><span><kbd>Shift</kbd> Turbo</span><span><kbd>C</kbd> Kamera</span></div>
      <button id="tour" class="glass" aria-pressed="false"><svg><use href="#i-go"/></svg><span>Razgledavanje</span></button>
    </div>
    <div id="touch">
      <div><button class="glass" data-input="left" aria-label="Lijevo"><svg><use href="#i-left"/></svg></button>
        <button class="glass" data-input="right" aria-label="Desno"><svg class="flip"><use href="#i-left"/></svg></button></div>
      <div><button class="glass" data-input="back" aria-label="Kočenje i vožnja unatrag"><svg><use href="#i-brake"/></svg></button>
        <button class="glass" data-input="forward" aria-label="Gas"><svg><use href="#i-pedal"/></svg></button></div>
    </div>
    <button id="condition" class="glass" aria-expanded="false" aria-controls="car-options" title="Mogućnosti vozila" hidden><span></span><svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2 4l4 4 4-4"/></svg><i></i></button>
    <div id="car-options" class="glass" role="group" aria-label="Mogućnosti vozila" hidden>
      <button data-do="repair"><svg><use href="#i-repair"/></svg>Popravi vozilo</button>
      <button data-do="swap"><svg><use href="#i-car"/></svg><span></span></button>
      <button data-do="uturn"><svg><use href="#i-turn"/></svg>Okreni vozilo</button>
      <button data-do="home"><svg><use href="#i-reset"/></svg>Na trg</button>
    </div>
    <div id="offer" class="glass" role="group" aria-labelledby="offer-title" aria-describedby="offer-text" hidden>
      <img id="offer-art" alt="" width="120" height="90" data-tractor="<?= driveAsset('traktor.svg') ?>" data-fico="<?= driveAsset('fico.svg') ?>">
      <div>
        <strong id="offer-title"></strong>
        <p id="offer-text"></p>
        <div class="choices">
          <button id="offer-yes">Daj traktora!<kbd>Enter</kbd></button>
          <button id="offer-no">Ne treba, sam bum<kbd>N</kbd></button>
        </div>
      </div>
    </div>
    <span id="jump-loading" role="status" hidden>Učitavanje odredišta…</span>
    <span id="notice" role="status" aria-live="polite"></span>
    <button id="poster-marker" hidden aria-label="Otvori plakat: 2. doček Nove godine u podne"><svg aria-hidden="true"><use href="#i-full"/></svg>Plakat</button>
    <p id="order" role="status" hidden><span><b></b></span></p>
  </div>
  <section id="loading" aria-label="Početak vožnje">
    <picture>
      <source media="(aspect-ratio &lt; 3/5)" srcset="<?= driveAsset('cover-portrait.webp') ?>">
      <source media="(min-aspect-ratio: 3/5) and (orientation: portrait)" srcset="<?= driveAsset('cover-tablet.webp') ?>">
      <img alt="" src="<?= driveAsset('cover.webp') ?>" fetchpriority="high">
    </picture>
    <div>
      <h1>Pregrada</h1>
      <p>Vožnja gradom</p>
      <div id="opening-stack">
        <div id="opening-weather" role="group" tabindex="-1" aria-labelledby="opening-prompt" hidden>
          <p id="opening-prompt" aria-live="polite">Odaberi vrijeme za vožnju</p>
          <div>
            <button type="button" class="glass" data-weather="bozic"><img alt="" data-src="<?= driveAsset('res/weather-snow.webp') ?>"><span><svg aria-hidden="true"><use href="#i-snow"/></svg>Zima</span></button>
            <button type="button" class="glass" data-weather="sun"><img alt="" data-src="<?= driveAsset('res/weather-sun.webp') ?>"><span><svg aria-hidden="true"><use href="#i-sun"/></svg>Ljeto</span></button>
            <button type="button" class="glass" data-weather="autumn"><img alt="" data-src="<?= driveAsset('res/weather-autumn.webp') ?>"><span><svg aria-hidden="true"><use href="#i-autumn"/></svg>Jesen</span></button>
            <button type="button" class="glass" data-weather="live"><img alt=""
              data-summer="<?= driveAsset('res/weather-live.webp') ?>"
              data-autumn="<?= driveAsset('res/weather-live-autumn.webp') ?>"
              data-winter="<?= driveAsset('res/weather-live-winter.webp') ?>"
              data-advent="<?= driveAsset('res/weather-live-advent.webp') ?>"><span><svg aria-hidden="true"><use href="#i-live"/></svg>Trenutno</span></button>
          </div>
        </div>
        <div id="opening-progress">
          <progress id="progress" max="1" value=".02" aria-label="Učitavanje scene"></progress>
          <div id="loading-track" aria-hidden="true"><span></span></div>
          <p id="stage" role="status">Učitavanje grada…</p>
          <span id="loading-percent" aria-hidden="true"><span>2%</span></span>
          <p id="loading-eta" aria-hidden="true" hidden><span id="loading-remaining"></span></p>
        </div>
        <a href="./" hidden id="retry">Pokušaj ponovno</a>
      </div>
      <noscript>Za vožnju je potreban JavaScript.</noscript>
    </div>
    <footer>
      <a class="help-link" id="safe-start" href="?grafika=sigurno"><svg aria-hidden="true"><use href="#i-gear"/></svg>Lakši prikaz</a>
      <a class="help-link" href="./pomoc/" target="_blank" rel="noopener" aria-label="Pomoć i upute (nova kartica)"><svg aria-hidden="true"><use href="#i-help"/></svg>Pomoć i upute</a>
    </footer>
  </section>
</main>
<script>if (document.documentElement.classList.contains('under-bar')) scrollTo(0, matchMedia('(orientation:portrait)').matches ? 62 : 0);</script>
<dialog id="menu" aria-labelledby="heading">
  <header>
    <h2 id="heading">Postavke</h2>
    <a class="help-link" href="./pomoc/" target="_blank" rel="noopener" aria-label="Pomoć i upute (nova kartica)"><svg aria-hidden="true"><use href="#i-help"/></svg>Pomoć i upute</a>
    <button id="close" aria-label="Zatvori"><svg><use href="#i-close"/></svg></button>
  </header>
  <div id="tabs" role="tablist" aria-label="Postavke">
    <button id="general" role="tab" aria-selected="false" aria-controls="settings" tabindex="-1"><svg><use href="#i-car"/></svg>Vožnja</button>
    <button id="weather" role="tab" aria-selected="true" aria-controls="conditions"><svg><use href="#i-weather"/></svg>Ugođaj</button>
    <button id="go-places" role="tab" aria-selected="false" aria-controls="places" tabindex="-1"><svg><use href="#i-map"/></svg>Karta</button>
    <button id="go-views" role="tab" aria-selected="false" aria-controls="views" tabindex="-1"><svg><use href="#i-eye"/></svg>Pogledi</button>
  </div>
  <section id="conditions" role="tabpanel" aria-labelledby="weather">
    <div id="weather-kinds" role="group" aria-label="Ugođaj"></div>
    <div id="weather-readings" role="status">
      <strong id="sky-summary"></strong>
      <p id="measurements"></p>
      <p id="weather-sources"></p>
    </div>
    <div id="sliders" hidden></div>
    <label class="switch" id="season-setting" hidden>Zimsko drveće<input type="checkbox" id="winter"></label>
    <label class="switch">Božićni ukrasi<input type="checkbox" id="christmas"></label>
    <label class="switch"><svg><use href="#i-people"/></svg>Pješaci i životinje<input type="checkbox" role="switch" id="people" autocomplete="off"></label>
    <p id="people-status" role="status"></p>
    <input id="weather-link" type="url" aria-label="Poveznica na odabrano vrijeme" readonly hidden>
  </section>
  <section id="places" role="tabpanel" aria-labelledby="go-places" hidden>
    <div id="map-search">
      <label for="map-search-input">Pretraži kartu</label>
      <div id="map-search-field">
        <span aria-hidden="true"></span>
        <input id="map-search-input" type="search" placeholder="Upiši naziv mjesta" autocomplete="off" spellcheck="false" aria-controls="map-search-results">
        <button id="map-search-clear" type="button" aria-label="Očisti pretragu" hidden><svg aria-hidden="true"><use href="#i-close"/></svg></button>
      </div>
      <div id="map-search-status" role="status"></div>
      <div id="map-search-results"></div>
    </div>
    <div id="map-zoom" role="group" aria-label="Mjerilo karte">
      <button type="button" id="zoom-out" aria-label="Umanji kartu" aria-controls="jumps" disabled>−</button>
      <output id="zoom-level" aria-label="Povećanje">1×</output>
      <button type="button" id="zoom-in" aria-label="Povećaj kartu" aria-controls="jumps">+</button>
      <button type="button" id="zoom-reset" aria-controls="jumps" disabled>Cijeli grad</button>
    </div>
    <div id="jumps" role="group" aria-label="Odabir polazišta na karti">
      <canvas id="overview" tabindex="0" aria-describedby="map-hint" width="984" height="984" role="img" aria-label="Karta dostupnih cesta i položaj vozila"></canvas>
      <span id="map-point" aria-hidden="true" hidden></span>
    </div>
    <p id="map-hint">Za povećanje dodirni prazno mjesto ili koristi + i −. Na dodirnom zaslonu koristi dva prsta, a mišem drži Alt (Option na Macu) dok okrećeš kotačić. Povuci povećanu kartu za pomicanje. Dodirni cestu za odabir polazišta.</p>
    <ul class="legend">
      <li>Glavne ulice</li><li>Prilazi</li><li>Zatvoreno</li>
    </ul>
    <details id="more-starts">
      <summary>Ostala polazišta</summary>
      <div id="other-starts"></div>
    </details>
    <h3>Obilasci</h3>
    <div class="routes">
      <button class="random-route" data-route="random"><svg><use href="#i-go"/></svg><span>Nasumična vožnja<small>Fićo sam bira ulice · svaki put drukčije</small></span></button>
      <button class="south-route" data-route="south"><svg><use href="#i-go"/></svg><span>Južni krug<small>Kolarija · Novi vrtić · SPAR · Tifon</small></span></button>
      <button id="start-tour" data-route="loop"><svg><use href="#i-go"/></svg>Gradski krug</button>
      <button data-route="centre"><svg><use href="#i-go"/></svg>Vožnja centrom</button>
      <button data-route="school"><svg><use href="#i-go"/></svg>Školska ruta</button>
      <button data-route="map/ratkaja"><svg><use href="#i-go"/></svg>Pregrada – Sopot</button>
      <button data-route="map/kostelgradska"><svg><use href="#i-go"/></svg>Pregrada – Kostelsko</button>
      <button data-route="map/busin"><svg><use href="#i-go"/></svg>Bušin – Vojsak</button>
      <button data-route="map/dc206"><svg><use href="#i-go"/></svg>Pregrada – Valentinovo</button>
      <button data-route="map/valentinovo"><svg><use href="#i-go"/></svg>Valentinovo – Benkovo</button>
      <button data-route="map/gorjakovo"><svg><use href="#i-go"/></svg>Gorjakovo – Sopot</button>
      <button data-route="map/cigrovec"><svg><use href="#i-go"/></svg>Cigrovec · ŽC 2119</button>
      <button data-route="map/visnjevec"><svg><use href="#i-go"/></svg>Višnjevec – Vrhi Vinagorski</button>
      <button data-route="map/vinagora"><svg><use href="#i-go"/></svg>Vrhi Vinagorski – Vinagora</button>
      <button id="flyover"><svg><use href="#i-eye"/></svg>Prelet gradom</button>
    </div>
  </section>
  <section id="views" role="tabpanel" aria-labelledby="go-views" hidden>
    <div id="stops"></div>
  </section>
  <section id="settings" role="tabpanel" aria-labelledby="general" hidden>
    <button class="wide" type="button" data-route="current"><svg aria-hidden="true"><use href="#i-go"/></svg>Automatska vožnja odavde</button>
    <div id="display-settings">
      <div class="setting-row">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m3 7 9-4 9 4-9 4zM3 12l9 4 9-4M3 17l9 4 9-4"/></svg>
        <span>Grafika<small id="graphics-note">Ponovno učitava vožnju</small></span>
        <div id="graphics" role="group" aria-label="Grafika" aria-describedby="graphics-note">
          <button type="button" data-graphics="saving">Štednja</button>
          <button type="button" data-graphics="normal">Puna</button>
        </div>
      </div>
      <div class="setting-row">
        <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="4" width="20" height="14" rx="2"/><path d="M8 21h8M12 18v3M6 10V8h3m6 6h3v-2"/></svg>
        <span>Rezolucija<small id="resolution-size"></small></span>
        <div id="resolution" role="group" aria-label="Rezolucija" aria-describedby="resolution-size">
          <button type="button" data-resolution="auto">Auto</button>
          <button type="button" data-resolution="high">Visoka</button>
          <button type="button" data-resolution="max">Maks.</button>
        </div>
      </div>
      <div class="setting-row">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 19a10 10 0 1 1 16 0ZM12 5v2M5 10l2 1m12-1-2 1M12 15l4-7"/><circle cx="12" cy="15" r="1.5"/></svg>Brzina prikaza
        <div id="frame-rate" role="group" aria-label="Brzina prikaza">
          <button type="button" data-fps="30">30 fps</button>
          <button type="button" data-fps="60">60 fps</button>
        </div>
      </div>
    </div>
    <label class="switch"><svg><use href="#i-muted"/></svg>Zvuk<input type="checkbox" role="switch" id="sound" autocomplete="off"></label>
    <p id="sound-status" role="status"></p>
    <div id="tilt-setting" hidden>
      <label class="switch"><svg><use href="#i-tilt"/></svg>Upravljanje nagibom<input type="checkbox" role="switch" id="tilt" autocomplete="off" aria-describedby="tilt-status"></label>
      <p id="tilt-status" role="status"></p>
    </div>
    <div class="setting-row">
      <svg><use href="#i-paint"/></svg><span id="paint-label">Boja Fiće</span>
      <div class="paints" id="paints" role="group" aria-label="Boja Fiće">
        <button data-paint="zelena" aria-pressed="true" aria-label="Zelena" title="Zelena"></button>
        <button data-paint="vanilija" aria-pressed="false" aria-label="Vanilija" title="Vanilija"></button>
        <button data-paint="koralj" aria-pressed="false" aria-label="Koraljna" title="Koraljna"></button>
        <button data-paint="more" aria-pressed="false" aria-label="Svijetloplava" title="Svijetloplava"></button>
      </div>
      <div class="paints" id="coats" role="group" aria-label="Boja Fergusona" hidden>
        <button data-coat="crvena" aria-pressed="true" aria-label="Crvena" title="Crvena"></button>
        <button data-coat="siva" aria-pressed="false" aria-label="Siva" title="Siva"></button>
        <button data-coat="plava" aria-pressed="false" aria-label="Plava" title="Plava"></button>
        <button data-coat="zelena" aria-pressed="false" aria-label="Zelena" title="Zelena"></button>
      </div>
    </div>
    <div class="setting-row">
      <svg><use href="#i-car"/></svg>Vozilo
      <div id="vehicles" role="group" aria-label="Vozilo">
        <button data-vehicle="fico" aria-pressed="true">Fićo</button>
        <button data-vehicle="tractor" aria-pressed="false">Ferguson</button>
      </div>
    </div>
    <div class="actions">
      <button id="uturn"><svg><use href="#i-turn"/></svg>Okreni vozilo</button>
      <button id="home"><svg><use href="#i-reset"/></svg>Na trg</button>
      <button id="hide"><svg><use href="#i-eye"/></svg>Sakrij kontrole</button>
      <button id="expand"><svg><use href="#i-full"/></svg>Cijeli zaslon</button>
      <button id="repair" hidden><svg><use href="#i-repair"/></svg>Popravi vozilo</button>
    </div>
  </section>
  <div class="menu-actions">
    <button id="share-weather" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V2m-4 4 4-4 4 4M7 10H4v11h16V10h-3"/></svg><span>Podijeli</span></button>
    <button class="wide" id="resume"><svg><use href="#i-go"/></svg>Nastavi vožnju</button>
  </div>
</dialog>
<dialog id="breakdown" aria-labelledby="breakdown-heading">
  <h2 id="breakdown-heading">Kraj vožnje</h2>
  <p>Fićo se pokvario.</p>
  <button class="wide" id="restart"><svg><use href="#i-reset"/></svg>Popravi i kreni s trga</button>
</dialog>
<dialog id="ticket" aria-labelledby="ticket-heading" aria-describedby="ticket-note" tabindex="-1">
  <canvas width="1080" height="720" role="img"></canvas>
  <div>
    <header><h2 id="ticket-heading">Kazna za brzinu</h2><strong data-ticket="fine"></strong></header>
    <div class="speeds">
      <span class="limit" role="img" aria-label="Ograničenje 50 kilometara na sat" data-ticket="limit"></span>
      <p><b data-ticket="speed"></b><small>Izmjerena brzina</small></p>
      <em data-ticket="over"></em>
    </div>
    <dl>
      <dt>Vozilo</dt><dd data-ticket="vehicle"></dd>
      <dt>Mjesto</dt><dd data-ticket="place"></dd>
      <dt>Vrijeme</dt><dd data-ticket="time"></dd>
    </dl>
    <p id="ticket-note"><strong data-ticket="note"></strong></p>
  </div>
  <button class="wide">U redu, vozim polako</button>
</dialog>
<dialog id="poster" aria-label="Plakat" tabindex="-1">
  <div class="poster-content">
    <section class="poster-details" aria-labelledby="poster-heading">
      <p class="poster-organizer">Mjesni odbor Pregrada</p>
      <h2 id="poster-heading">🎉 2. doček Nove godine u podne! 🥂</h2>
      <p><strong><time datetime="2026-12-31T12:00:00+01:00">Četvrtak, 31. prosinca 2026. u 12 sati</time><br>Kolarija, na ledinki</strong></p>
      <p>Zakaj čekati ponoć kad možemo nazdraviti već u podne? 😄 Mjesni odbor Pregrada poziva vas na drugi doček Nove godine u podne!</p>
      <p>🐑🐷 Za janje i odojak ćemo se pobrinuti mi, a vi slobodno ponesite i nekaj za popiti – ne bumo odbili! 😉</p>
      <p>Povedite obitelj, prijatelje i susjede, ponesite dobro raspoloženje i ispratimo staru godinu kak se šika!</p>
      <p>Vidimo se na ledinki! 🥂</p>
      <a href="https://www.facebook.com/permalink.php?story_fbid=pfbid02739bA5eAXUNhCAyTZmm4eaPYkmdrYfQw4s5TowDvtRqMsNfPHtZ3TPtK1HpP5fMxl&amp;id=100092616314077" target="_blank" rel="noopener">Objava na Facebooku</a>
    </section>
    <img width="990" height="1070" data-src="<?= driveAsset('res/kolarija-poster-large.webp') ?>" alt="Plakat za 2. doček Nove godine u podne">
  </div>
  <button aria-label="Zatvori plakat"><svg><use href="#i-close"/></svg></button>
</dialog>
<dialog id="install" aria-labelledby="install-heading" aria-describedby="install-text">
  <h2 id="install-heading">Cijeli zaslon</h2>
  <p id="install-text">Na iPhoneu se igra bez trake preglednika otvara s početnog zaslona. Dodaj je u tri koraka:</p>
  <ol>
    <li>Dodirni <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V2m-4 4 4-4 4 4M7 10H4v11h16V10h-3"/></svg> <b>Dijeli</b> u pregledniku. Ako ga ne vidiš, prvo otvori izbornik <b>···</b></li>
    <li>Odaberi <b>Dodaj na početni zaslon</b></li>
    <li>Ako se ponudi, uključi <b>Otvori kao web-aplikaciju</b>, pa dodirni <b>Dodaj</b></li>
  </ol>
  <p>Zatim pokreni igru ikonom Fiće na početnom zaslonu.</p>
  <button class="wide" id="install-close">U redu</button>
</dialog>
<script type="module" id="drive-entry" src="<?= driveAsset('opening.js') ?>" data-drive="<?= driveAsset('drive.js') ?>"></script>
</body>
</html>
