<?php
// Local development only (not uploaded to the server).
// Runs the PHP API on http://localhost:5000, where the React dev server expects it:
//
//   cd php-backend
//   php -S localhost:5000 dev-router.php
//
// It does what api/.htaccess does on cPanel: /api/* → api/index.php, and serves /uploads/* files.
$path = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH) ?: '/';

if (strpos($path, '/api') === 0) {
    require __DIR__ . '/api/index.php';
    return true;
}
if (strpos($path, '/uploads/') === 0 && strpos($path, '..') === false
    && preg_match('/\.(png|jpe?g|webp)$/i', $path) && is_file(__DIR__ . $path)) {
    return false; // let the built-in server send the image
}
http_response_code(404);
echo 'Not found';
return true;
