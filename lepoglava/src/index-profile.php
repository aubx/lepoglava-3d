<?php
declare(strict_types=1);

header('Content-Type: text/html; charset=UTF-8');
header('Cache-Control: no-cache, must-revalidate');

// A separate relative path gives Safari mobile its own cache entry for the
// exact same release. The preview router also marks those requests no-store.
define('MOBILE_ASSETS', preg_match('~iPhone|iPad|iPod|Macintosh.*Mobile~i', $_SERVER['HTTP_USER_AGENT'] ?? '') === 1);
const SIDE_ROADS = false;

function driveAsset(string $name): string
{
    $hash = hash_file('sha256', __DIR__ . '/' . $name);
    $prefix = MOBILE_ASSETS && !str_ends_with($name, '.json') ? './mobile/' : './';
    return $prefix . $name . '?v=' . substr((string) $hash, 0, 12);
}

$preview = true;
$previewLabel = ' · Pregled';
$midnight = false;
$shareKeys = array_fill_keys([
    'pogled', 'vrijeme', 'sat', 'oblaci', 'magla', 'kisa', 'snijeg', 'pokrivac', 'mokro', 'vjetar', 'grafika',
], true);
$shareQuery = http_build_query(array_filter(array_intersect_key($_GET, $shareKeys), 'is_string'), encoding_type: PHP_QUERY_RFC3986);
$base = getenv('LEPOGLAVA_PUBLIC_URL') ?: './';
$shareUrl = htmlspecialchars($base . ($shareQuery === '' ? '' : '?' . $shareQuery), ENT_QUOTES, 'UTF-8');
$shareImage = htmlspecialchars($base . 'cover.webp', ENT_QUOTES, 'UTF-8');
?>
