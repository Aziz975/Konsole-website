<?php
// Copy this file to config.php (same folder) and fill in the values.
// config.php is never served as a file: every request under /api goes to index.php.
return [
    // cPanel > MySQL Databases (names carry your cPanel username prefix)
    'db_host' => 'localhost',
    'db_port' => 3306,
    'db_name' => 'cpuser_konsole',
    'db_user' => 'cpuser_konsole',
    'db_pass' => 'change-me',

    // Long random string (64+ characters). Generate one at the command line:
    //   php -r "echo bin2hex(random_bytes(48));"
    // Changing it signs everyone out.
    'jwt_secret' => 'replace-with-a-long-random-string-at-least-32-characters',

    // Used once by https://www.konsolegroup.com/api/setup to create the first admin.
    // Pick any long random value; remove it (set to '') after setup.
    'setup_key' => 'replace-with-a-random-setup-key',

    // Public address of the website (used in /sitemap.xml).
    'site_url' => 'https://www.konsolegroup.com',

    'session_hours' => 24,
    'cookie_name' => 'circulogy_admin_token',
    'cookie_samesite' => 'Lax',

    // Other sites allowed to call the API with the login cookie.
    // The site's own address is always allowed.
    'allowed_origins' => [
        'https://www.konsolegroup.com',
        'https://konsolegroup.com',
    ],

    // Where uploaded images are stored, and their public URL path.
    // Default: public_html/uploads  →  https://www.konsolegroup.com/uploads/...
    'upload_dir' => dirname(__DIR__) . '/uploads',
    'upload_url' => '/uploads',

    // true shows real error messages in API responses. Keep false on the live site.
    'debug' => false,
];
