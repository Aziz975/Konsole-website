<?php
// Konsole API (PHP version). Every request under /api is routed here by api/.htaccess.
declare(strict_types=1);

require __DIR__ . '/lib/core.php';
require __DIR__ . '/lib/auth.php';
require __DIR__ . '/lib/blogs.php';
require __DIR__ . '/lib/hero.php';
require __DIR__ . '/lib/seed_blogs.php';
require __DIR__ . '/lib/setup.php';
require __DIR__ . '/lib/sitemap.php';

// Never print PHP warnings into JSON responses; they go to the error log instead.
ini_set('display_errors', '0');
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: no-referrer');

try {
    handle_cors();

    $method = request_method();

    // /sitemap.xml is rewritten to this file by public_html/.htaccess
    if (parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) === '/sitemap.xml') sitemap_xml();
    // Path after /api, e.g. "/blogs/my-post". Works whether the site is at the domain root or not.
    $uri = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
    $pos = strpos($uri, '/api');
    $path = $pos === false ? '/' : substr($uri, $pos + 4);
    $path = '/' . trim(rawurldecode($path), '/');

    // ---------------------------------------------------------------- routes
    if ($path === '/health' && $method === 'GET') {
        try {
            db()->query('SELECT 1');
            send_json(['status' => 'ok', 'database' => 'connected']);
        } catch (Throwable $e) {
            send_json(['status' => 'error', 'database' => 'not connected'] + (config('debug') ? ['detail' => $e->getMessage()] : []), 503);
        }
    }

    if ($path === '/setup' && in_array($method, ['GET', 'POST'], true)) setup_page();

    // auth
    if ($path === '/auth/login' && $method === 'POST') auth_login();
    if ($path === '/auth/logout' && $method === 'POST') auth_logout();
    if (($path === '/auth/me' || $path === '/auth/profile') && $method === 'GET') auth_me();
    if ($path === '/auth/change-password' && in_array($method, ['POST', 'PUT'], true)) auth_change_password();

    if (strpos($path . '/', '/blogs/') === 0 || strpos($path . '/', '/admin/blogs/') === 0) blogs_prepare();

    // public blogs
    if (($path === '/blogs' || $path === '/blogs/public') && $method === 'GET') blogs_list_published();
    if (preg_match('#^/blogs/([^/]+)/view$#', $path, $m) && $method === 'POST') blogs_record_view($m[1]);
    if (preg_match('#^/blogs/([^/]+)$#', $path, $m) && $method === 'GET') blogs_get_by_slug($m[1]);

    // admin blogs (every route needs a signed-in admin)
    if (strpos($path . '/', '/admin/blogs/') === 0) {
        $admin = require_admin();
        if ($path === '/admin/blogs' && $method === 'GET') blogs_list_all();
        if ($path === '/admin/blogs' && $method === 'POST') blogs_create($admin);
        if ($path === '/admin/blogs/upload' && $method === 'POST') blogs_upload();
        if ($path === '/admin/blogs/categories' && $method === 'GET') blogs_categories();
        if (preg_match('#^/admin/blogs/([^/]+)$#', $path, $m)) {
            if (!ctype_digit($m[1])) throw new HttpError(404, 'Blog post not found.');
            $id = (int) $m[1];
            if ($method === 'GET') blogs_get_by_id($id);
            if ($method === 'PUT') blogs_update($id);
            if ($method === 'DELETE') blogs_delete($id);
        }
    }

    // hero
    if ($path === '/hero' && $method === 'GET') hero_get();
    // POST is what the editor uses: PHP parses multipart POST bodies (with the image) natively,
    // while multipart PUT needs a fallback parser that fails on some shared hosts. PUT still works.
    if ($path === '/hero' && in_array($method, ['POST', 'PUT'], true)) {
        require_admin();
        hero_update();
    }

    throw new HttpError(404, "Route not found: $method " . ($_SERVER['REQUEST_URI'] ?? ''));
} catch (HttpError $e) {
    $out = ['message' => $e->getMessage()];
    if ($e->details) $out['errors'] = $e->details;
    send_json($out, $e->status);
} catch (Throwable $e) {
    error_log('[konsole-api] ' . $e->getMessage() . ' in ' . $e->getFile() . ':' . $e->getLine());
    $debug = false;
    try { $debug = (bool) config('debug'); } catch (Throwable $ignored) {}
    send_json(['message' => $debug ? $e->getMessage() : 'Something went wrong on the server.'], 500);
}
