<?php
declare(strict_types=1);

// Local release router. It serves the same static files from /mobile/ with
// the Apple cache policy while keeping all runtime URLs relative.
$path = rawurldecode(explode('?', $_SERVER['REQUEST_URI'] ?? '/', 2)[0]);
$mount = '/lepoglava';
if ($path === '/' || $path === $mount) {
    $query = $_SERVER['QUERY_STRING'] ?? '';
    header('Location: ' . $mount . '/' . ($query === '' ? '' : '?' . $query), true, 307);
    return;
}
if (!str_starts_with($path, $mount . '/')) {
    http_response_code(404);
    return;
}
$path = substr($path, strlen($mount));
if ($path === '/' || $path === '/index.php') {
    require __DIR__ . '/index.php';
    return;
}
if ($path === '/vrijeme.php') {
    require __DIR__ . '/vrijeme.php';
    return;
}
if ($path === '/pomoc' || $path === '/pomoc/') {
    $path = '/pomoc/index.html';
}

$mobile = str_starts_with($path, '/mobile/');
if ($mobile) {
    $path = substr($path, strlen('/mobile'));
}
$mimeTypes = [
    'glb' => 'model/gltf-binary', 'bin' => 'application/octet-stream', 'css' => 'text/css; charset=UTF-8',
    'hdr' => 'application/octet-stream', 'html' => 'text/html; charset=UTF-8',
    'jpg' => 'image/jpeg', 'js' => 'text/javascript; charset=UTF-8',
    'json' => 'application/json; charset=UTF-8', 'png' => 'image/png',
    'svg' => 'image/svg+xml', 'txt' => 'text/plain; charset=UTF-8',
    'wav' => 'audio/wav', 'webp' => 'image/webp',
];
$type = $mimeTypes[pathinfo($path, PATHINFO_EXTENSION)] ?? null;
$file = preg_match('~^/(?:[a-zA-Z0-9_-]+/)*[a-zA-Z0-9_-]+\.[a-z]+$~D', $path) === 1
    ? realpath(__DIR__ . $path) : false;
if ($type === null || $file === false || !str_starts_with($file, __DIR__ . '/') || !is_file($file)) {
    http_response_code(404);
    return;
}

header('Content-Type: ' . $type);
header('X-Content-Type-Options: nosniff');
$version = $_GET['v'] ?? '';
header($mobile || !is_string($version) || preg_match('/^[a-f0-9]{12}$/D', $version) !== 1
    ? 'Cache-Control: no-store'
    : 'Cache-Control: public, max-age=31536000, immutable');

if ($path === '/drive.js') {
    header('Vary: Accept-Encoding');
    $accept = $_SERVER['HTTP_ACCEPT_ENCODING'] ?? '';
    foreach (['br', 'gzip'] as $encoding) {
        $compressed = __DIR__ . '/.encoded/drive.' . $encoding;
        $supports = preg_match('~(?:^|,)\s*' . $encoding . '(?:\s*;\s*q\s*=\s*(0(?:\.\d+)?|1(?:\.0+)?))?\s*(?:,|$)~i', $accept, $match);
        if ($supports === 1 && (!isset($match[1]) || (float) $match[1] > 0) && is_file($compressed)) {
            $file = $compressed;
            header('Content-Encoding: ' . $encoding);
            break;
        }
    }
}
header('Content-Length: ' . (string) filesize($file));
if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'HEAD') {
    readfile($file);
}
