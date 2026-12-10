<?php
// Shared helpers: config, database, JSON responses, request parsing, CORS, JWT, auth, uploads.
// Compatible with PHP 7.4+.

declare(strict_types=1);

class HttpError extends Exception
{
    public $status;
    public $details;

    public function __construct(int $status, string $message, $details = null)
    {
        parent::__construct($message);
        $this->status = $status;
        $this->details = $details;
    }
}

// ---------------------------------------------------------------- config

function config(?string $key = null)
{
    static $cfg = null;
    if ($cfg === null) {
        $file = dirname(__DIR__) . '/config.php';
        if (!is_file($file)) {
            throw new HttpError(500, 'Server not configured: copy api/config.example.php to api/config.php and fill it in.');
        }
        $cfg = require $file;
        $cfg += [
            'session_hours' => 24,
            'cookie_name' => 'circulogy_admin_token',
            'cookie_samesite' => 'Lax',
            'allowed_origins' => [],
            'upload_dir' => dirname(__DIR__, 2) . '/uploads',
            'upload_url' => '/uploads',
            'debug' => false,
        ];
        if (empty($cfg['jwt_secret']) || strlen($cfg['jwt_secret']) < 32) {
            throw new HttpError(500, 'jwt_secret in api/config.php must be at least 32 characters.');
        }
    }
    return $key === null ? $cfg : ($cfg[$key] ?? null);
}

// ---------------------------------------------------------------- database

function db(): PDO
{
    static $pdo = null;
    if ($pdo === null) {
        $c = config();
        $dsn = sprintf(
            'mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4',
            $c['db_host'],
            (int) ($c['db_port'] ?? 3306),
            $c['db_name']
        );
        $pdo = new PDO($dsn, $c['db_user'], $c['db_pass'], [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false, // real ints in results, safe LIMIT ?
            PDO::ATTR_STRINGIFY_FETCHES => false,
        ]);
        // Store and return timestamps in UTC so they can be sent as ISO-8601 (...Z), like the Node API did.
        $pdo->exec("SET time_zone = '+00:00'");
    }
    return $pdo;
}

function q(string $sql, array $params = []): PDOStatement
{
    $st = db()->prepare($sql);
    $st->execute($params);
    return $st;
}

const DATE_COLUMNS = ['created_at', 'updated_at', 'published_at', 'scheduled_at', 'last_login_at', 'password_changed_at'];

// MySQL "2026-12-08 10:00:00" -> "2026-12-08T10:00:00.000Z" (what the frontend already parses).
function format_row(?array $row): ?array
{
    if ($row === null) return null;
    foreach (DATE_COLUMNS as $col) {
        if (isset($row[$col]) && is_string($row[$col]) && preg_match('/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/', $row[$col])) {
            $row[$col] = str_replace(' ', 'T', $row[$col]) . '.000Z';
        }
    }
    return $row;
}

function format_rows(array $rows): array
{
    return array_map('format_row', $rows);
}

// ---------------------------------------------------------------- responses

function send_json($data, int $status = 200): void
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($data, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    exit;
}

// ---------------------------------------------------------------- request

function request_method(): string
{
    return strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
}

function is_https(): bool
{
    if (!empty($_SERVER['HTTPS']) && strtolower((string) $_SERVER['HTTPS']) !== 'off') return true;
    if (strtolower($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https') return true;
    return (int) ($_SERVER['SERVER_PORT'] ?? 0) === 443;
}

function client_ip(): string
{
    return (string) ($_SERVER['REMOTE_ADDR'] ?? '0.0.0.0');
}

/**
 * Returns [fields, files] for the current request.
 * Handles JSON, urlencoded and multipart bodies, including multipart PUT
 * (PHP only parses multipart for POST by itself).
 */
function request_input(): array
{
    static $parsed = null;
    if ($parsed !== null) return $parsed;

    $method = request_method();
    $type = strtolower($_SERVER['CONTENT_TYPE'] ?? '');

    if (strpos($type, 'application/json') !== false) {
        $raw = file_get_contents('php://input');
        if ($raw === '' || $raw === false) {
            $parsed = [[], []];
        } else {
            $data = json_decode($raw, true);
            if (!is_array($data)) throw new HttpError(400, 'Invalid JSON body.');
            $parsed = [$data, []];
        }
        return $parsed;
    }

    if ($method === 'POST') {
        $parsed = [$_POST, $_FILES];
        return $parsed;
    }

    if (strpos($type, 'multipart/form-data') !== false) {
        if (function_exists('request_parse_body')) { // PHP 8.4+
            [$fields, $files] = request_parse_body();
            $parsed = [$fields, $files];
        } else {
            $parsed = parse_multipart(file_get_contents('php://input'), $type);
        }
        return $parsed;
    }

    if (strpos($type, 'application/x-www-form-urlencoded') !== false) {
        parse_str((string) file_get_contents('php://input'), $fields);
        $parsed = [$fields, []];
        return $parsed;
    }

    $parsed = [[], []];
    return $parsed;
}

// Minimal multipart/form-data parser for PUT requests on PHP < 8.4.
function parse_multipart(string $body, string $contentType): array
{
    if (!preg_match('/boundary=(?:"([^"]+)"|([^;]+))/i', $contentType, $m)) return [[], []];
    $boundary = $m[1] !== '' ? $m[1] : trim($m[2]);
    $fields = [];
    $files = [];

    foreach (explode('--' . $boundary, $body) as $part) {
        if ($part === '' || strpos($part, '--') === 0) continue;
        $part = preg_replace('/^\r\n/', '', $part, 1);
        $split = strpos($part, "\r\n\r\n");
        if ($split === false) continue;
        $rawHeaders = substr($part, 0, $split);
        $value = substr($part, $split + 4);
        if (substr($value, -2) === "\r\n") $value = substr($value, 0, -2);

        if (!preg_match('/name="([^"]*)"/i', $rawHeaders, $nm)) continue;
        $name = $nm[1];

        if (preg_match('/filename="([^"]*)"/i', $rawHeaders, $fn)) {
            if ($fn[1] === '') continue;
            if (strlen($value) > MAX_UPLOAD_BYTES) {
                $files[$name] = ['name' => $fn[1], 'tmp_name' => '', 'size' => strlen($value), 'error' => UPLOAD_ERR_INI_SIZE];
                continue;
            }
            $tmp = tempnam(sys_get_temp_dir(), 'upl');
            file_put_contents($tmp, $value);
            register_shutdown_function(function () use ($tmp) { if (is_file($tmp)) @unlink($tmp); });
            $files[$name] = ['name' => $fn[1], 'tmp_name' => $tmp, 'size' => strlen($value), 'error' => UPLOAD_ERR_OK];
        } else {
            $fields[$name] = $value;
        }
    }
    return [$fields, $files];
}

// ---------------------------------------------------------------- CORS

// Only needed when the frontend is on a different origin (e.g. konsolegroup.com vs www).
function handle_cors(): void
{
    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
    if ($origin === '') return;

    $self = (is_https() ? 'https://' : 'http://') . ($_SERVER['HTTP_HOST'] ?? '');
    $allowed = array_map(function ($o) { return rtrim(trim((string) $o), '/'); }, (array) config('allowed_origins'));

    if ($origin === $self || in_array($origin, $allowed, true)) {
        header('Access-Control-Allow-Origin: ' . $origin);
        header('Access-Control-Allow-Credentials: true');
        header('Vary: Origin');
        if (request_method() === 'OPTIONS') {
            header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
            header('Access-Control-Allow-Headers: Content-Type, Authorization');
            header('Access-Control-Max-Age: 600');
            http_response_code(204);
            exit;
        }
        return;
    }
    throw new HttpError(403, 'Origin not allowed by CORS');
}

// ---------------------------------------------------------------- JWT (HS256)

function b64url_encode(string $data): string
{
    return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
}

function b64url_decode(string $data): string
{
    $decoded = base64_decode(strtr($data, '-_', '+/'), true);
    return $decoded === false ? '' : $decoded;
}

function jwt_sign(array $payload): string
{
    $header = b64url_encode(json_encode(['alg' => 'HS256', 'typ' => 'JWT']));
    $body = b64url_encode(json_encode($payload));
    $sig = b64url_encode(hash_hmac('sha256', "$header.$body", config('jwt_secret'), true));
    return "$header.$body.$sig";
}

function jwt_verify(string $token): ?array
{
    $parts = explode('.', $token);
    if (count($parts) !== 3) return null;
    [$header, $body, $sig] = $parts;
    $expected = b64url_encode(hash_hmac('sha256', "$header.$body", config('jwt_secret'), true));
    if (!hash_equals($expected, $sig)) return null;
    $payload = json_decode(b64url_decode($body), true);
    if (!is_array($payload) || !isset($payload['exp']) || $payload['exp'] < time()) return null;
    return $payload;
}

// ---------------------------------------------------------------- auth

function cookie_options(int $expires): array
{
    $sameSite = ucfirst(strtolower((string) config('cookie_samesite')));
    return [
        'expires' => $expires,
        'path' => '/',
        'secure' => is_https() || $sameSite === 'None',
        'httponly' => true,
        'samesite' => $sameSite,
    ];
}

function set_auth_cookie(string $token): void
{
    setcookie(config('cookie_name'), $token, cookie_options(time() + (int) config('session_hours') * 3600));
}

function clear_auth_cookie(): void
{
    setcookie(config('cookie_name'), '', cookie_options(time() - 3600));
}

function sign_admin_token(array $admin): string
{
    $now = time();
    return jwt_sign([
        'sub' => (int) $admin['id'],
        'tv' => (int) $admin['token_version'],
        'iat' => $now,
        'exp' => $now + (int) config('session_hours') * 3600,
    ]);
}

function bearer_or_cookie_token(): ?string
{
    $name = config('cookie_name');
    if (!empty($_COOKIE[$name])) return (string) $_COOKIE[$name];
    $header = $_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '';
    if (stripos($header, 'Bearer ') === 0) return substr($header, 7);
    return null;
}

// Returns the signed-in admin or throws 401.
function require_admin(): array
{
    $token = bearer_or_cookie_token();
    if (!$token) throw new HttpError(401, 'Authentication required.');

    $payload = jwt_verify($token);
    if (!$payload) throw new HttpError(401, 'Session expired. Please sign in again.');

    $admin = q('SELECT id, name, email, token_version, is_active FROM admins WHERE id = ? LIMIT 1', [(int) $payload['sub']])->fetch();
    // token_version changes whenever the password changes, which signs out old sessions.
    if (!$admin || !(int) $admin['is_active'] || (int) $admin['token_version'] !== (int) ($payload['tv'] ?? -1)) {
        throw new HttpError(401, 'Session expired. Please sign in again.');
    }
    return ['id' => (int) $admin['id'], 'name' => $admin['name'], 'email' => $admin['email']];
}

// bcrypt hashes from the old Node backend ($2a$/$2b$) are the same algorithm as PHP's $2y$.
function verify_password(string $password, string $hash): bool
{
    $hash = preg_replace('/^\$2[abx]\$/', '\$2y\$', $hash);
    return password_verify($password, $hash);
}

function hash_password(string $password): string
{
    return password_hash($password, PASSWORD_BCRYPT, ['cost' => 12]);
}

// ---------------------------------------------------------------- rate limiting (failed attempts)

function rate_limit_check(string $bucket, int $max, string $message): void
{
    $key = $bucket . ':' . client_ip();
    $row = q('SELECT hits, reset_at FROM rate_limits WHERE k = ?', [$key])->fetch();
    if ($row && (int) $row['reset_at'] > time() && (int) $row['hits'] >= $max) {
        header('Retry-After: ' . ((int) $row['reset_at'] - time()));
        throw new HttpError(429, $message);
    }
}

function rate_limit_fail(string $bucket, int $windowSeconds = 900): void
{
    $key = $bucket . ':' . client_ip();
    $now = time();
    q(
        'INSERT INTO rate_limits (k, hits, reset_at) VALUES (?, 1, ?)
         ON DUPLICATE KEY UPDATE
           hits = IF(reset_at <= ?, 1, hits + 1),
           reset_at = IF(reset_at <= ?, VALUES(reset_at), reset_at)',
        [$key, $now + $windowSeconds, $now, $now]
    );
}

function rate_limit_clear(string $bucket): void
{
    q('DELETE FROM rate_limits WHERE k = ?', [$bucket . ':' . client_ip()]);
}

// ---------------------------------------------------------------- validation helpers

const PASSWORD_MIN = 8;
const PASSWORD_MAX = 72;
const MAX_UPLOAD_BYTES = 5242880; // 5 MB

function normalize_email($value): string
{
    return is_string($value) ? strtolower(trim($value)) : '';
}

function is_valid_email(string $email): bool
{
    return $email !== '' && strlen($email) <= 255 && (bool) preg_match('/^[^\s@]+@[^\s@]+\.[^\s@]+$/', $email);
}

function slugify(string $text): string
{
    if (function_exists('transliterator_transliterate')) {
        $t = transliterator_transliterate('Any-Latin; Latin-ASCII', $text);
        if (is_string($t)) $text = $t;
    } elseif (function_exists('iconv')) {
        $t = @iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', $text);
        if (is_string($t)) $text = $t;
    }
    $text = strtolower($text);
    $text = preg_replace('/[^a-z0-9]+/', '-', $text);
    $text = trim($text, '-');
    return substr($text, 0, 200);
}

// ---------------------------------------------------------------- uploads

/**
 * Validates and stores an uploaded image from the files array.
 * Returns the public path (e.g. /uploads/blogs/123.png), or null when no file was sent.
 */
function save_upload(array $files, string $field, string $subdir, string $prefix = ''): ?string
{
    if (empty($files[$field]) || !is_array($files[$field])) return null;
    $f = $files[$field];
    if (is_array($f['error'] ?? null)) throw new HttpError(400, 'Upload failed: send a single image.');
    $err = (int) ($f['error'] ?? UPLOAD_ERR_NO_FILE);
    if ($err === UPLOAD_ERR_NO_FILE) return null;
    if ($err === UPLOAD_ERR_INI_SIZE || $err === UPLOAD_ERR_FORM_SIZE || (int) ($f['size'] ?? 0) > MAX_UPLOAD_BYTES) {
        throw new HttpError(413, 'Image size must be less than 5 MB.');
    }
    if ($err !== UPLOAD_ERR_OK || empty($f['tmp_name']) || !is_file($f['tmp_name'])) {
        throw new HttpError(400, 'Upload failed. Please try again.');
    }

    $mime = '';
    if (function_exists('finfo_open')) {
        $fi = finfo_open(FILEINFO_MIME_TYPE);
        $mime = (string) finfo_file($fi, $f['tmp_name']);
        if (PHP_VERSION_ID < 80100) finfo_close($fi); // finfo is an object (auto-freed) since 8.1
    } else {
        $info = @getimagesize($f['tmp_name']);
        $mime = $info['mime'] ?? '';
    }
    $extByMime = ['image/png' => 'png', 'image/jpeg' => 'jpg', 'image/webp' => 'webp'];
    if (!isset($extByMime[$mime])) throw new HttpError(400, 'Only PNG, JPG or WebP images are allowed.');

    $dir = rtrim((string) config('upload_dir'), '/') . '/' . $subdir;
    if (!is_dir($dir) && !mkdir($dir, 0755, true) && !is_dir($dir)) {
        throw new HttpError(500, 'Upload folder is not writable.');
    }

    $name = $prefix . (int) round(microtime(true) * 1000) . '-' . random_int(0, 999999) . '.' . $extByMime[$mime];
    $dest = $dir . '/' . $name;
    $moved = is_uploaded_file($f['tmp_name']) ? move_uploaded_file($f['tmp_name'], $dest) : rename($f['tmp_name'], $dest);
    if (!$moved) throw new HttpError(500, 'Could not save the uploaded image.');
    @chmod($dest, 0644);

    return rtrim((string) config('upload_url'), '/') . '/' . $subdir . '/' . $name;
}

// Deletes a stored upload, but only inside the uploads folder.
function remove_upload(?string $publicPath): void
{
    $prefix = rtrim((string) config('upload_url'), '/') . '/';
    if (!$publicPath || strpos($publicPath, $prefix) !== 0 || strpos($publicPath, '..') !== false) return;
    $file = rtrim((string) config('upload_dir'), '/') . '/' . substr($publicPath, strlen($prefix));
    if (is_file($file)) @unlink($file);
}

function public_url(string $path): string
{
    return (is_https() ? 'https://' : 'http://') . ($_SERVER['HTTP_HOST'] ?? '') . $path;
}
