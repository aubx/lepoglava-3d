<?php

declare(strict_types=1);

/**
 * Small public weather feed for the tour app. It forwards the configured
 * trusted source without exposing source selection to request parameters.
 */

const DEFAULT_SOURCE = 'https://www.pregrada.info/v2/voznja/vrijeme.php';
const MAX_SOURCE_BYTES = 262_144;
const MAX_AGE_SECONDS = 1_200;

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: public, max-age=15, must-revalidate');

/** @return array{now: int, station: null, centar: null, klet: null} */
function emptyWeather(): array
{
    return ['now' => time(), 'station' => null, 'centar' => null, 'klet' => null];
}

function readWeatherSource(string $source): string|false
{
    if ($source === 'off') {
        return false;
    }

    if (str_starts_with($source, '/')) {
        if (is_link($source) || !is_file($source) || !is_readable($source)) {
            return false;
        }
        $body = @file_get_contents($source, length: MAX_SOURCE_BYTES + 1);
        return is_string($body) && strlen($body) <= MAX_SOURCE_BYTES ? $body : false;
    }

    $parts = parse_url($source);
    if (!is_array($parts) || strtolower((string) ($parts['scheme'] ?? '')) !== 'https'
        || empty($parts['host']) || isset($parts['user']) || isset($parts['pass'])) {
        return false;
    }

    $context = stream_context_create(['http' => [
        'method' => 'GET',
        'timeout' => 3.0,
        'follow_location' => 0,
        'max_redirects' => 0,
        'ignore_errors' => false,
        'header' => "Accept: application/json\r\nConnection: close\r\n",
    ], 'ssl' => [
        'verify_peer' => true,
        'verify_peer_name' => true,
    ]]);
    $stream = @fopen($source, 'rb', false, $context);
    if ($stream === false) {
        return false;
    }
    try {
        $metadata = stream_get_meta_data($stream);
        foreach ($metadata['wrapper_data'] ?? [] as $line) {
            if (preg_match('/^HTTP\/\S+\s+(\d{3})/', (string) $line, $match) === 1
                && (int) $match[1] !== 200) {
                return false;
            }
        }
        $body = stream_get_contents($stream, MAX_SOURCE_BYTES + 1);
        return is_string($body) && strlen($body) <= MAX_SOURCE_BYTES ? $body : false;
    } finally {
        fclose($stream);
    }
}

$source = getenv('PREGRADA_TOUR_WEATHER_SOURCE');
$source = $source === false || $source === '' ? DEFAULT_SOURCE : $source;
$body = readWeatherSource($source);
$weather = is_string($body) ? json_decode($body, true) : null;
$valid = is_array($weather)
    && isset($weather['now']) && is_int($weather['now'])
    && array_key_exists('station', $weather)
    && array_key_exists('centar', $weather)
    && array_key_exists('klet', $weather)
    && $weather['now'] <= time() + 120
    && time() - $weather['now'] <= MAX_AGE_SECONDS;

echo json_encode($valid ? $weather : emptyWeather(), JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
