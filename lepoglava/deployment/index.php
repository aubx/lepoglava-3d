<?php
declare(strict_types=1);

// Read the release pointer per request, including with PHP realpath caching.
$root = '/var/www/pregrada-lepoglava';
$revision = trim((string) file_get_contents($root . '/current'));
if (!preg_match('/^[a-f0-9]{40}$/D', $revision)) {
    http_response_code(503);
    exit;
}
require $root . '/releases/' . $revision . '/router.php';
