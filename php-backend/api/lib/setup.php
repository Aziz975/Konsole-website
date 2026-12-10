<?php
declare(strict_types=1);

// Creates or upgrades all tables. Safe to run more than once.
function install_schema(): array
{
    $log = [];
    $pdo = db();

    $pdo->exec("CREATE TABLE IF NOT EXISTS admins (
      id INT UNSIGNED NOT NULL AUTO_INCREMENT,
      name VARCHAR(100) NOT NULL DEFAULT 'Admin',
      email VARCHAR(255) NOT NULL,
      password_hash VARCHAR(255) NOT NULL,
      token_version INT UNSIGNED NOT NULL DEFAULT 0,
      is_active TINYINT(1) NOT NULL DEFAULT 1,
      last_login_at DATETIME NULL,
      password_changed_at DATETIME NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      UNIQUE KEY uq_admins_email (email)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");

    $pdo->exec("CREATE TABLE IF NOT EXISTS blogs (
      id INT UNSIGNED NOT NULL AUTO_INCREMENT,
      title VARCHAR(255) NOT NULL,
      slug VARCHAR(255) NOT NULL,
      category VARCHAR(100) NULL,
      author VARCHAR(255) NULL,
      publication_date VARCHAR(30) NULL,
      description TEXT NULL,
      content LONGTEXT NOT NULL,
      image VARCHAR(500) NULL,
      hashtags VARCHAR(500) NULL,
      views INT UNSIGNED NOT NULL DEFAULT 0,
      status ENUM('draft','published','scheduled') NOT NULL DEFAULT 'draft',
      published_at DATETIME NULL,
      scheduled_at DATETIME NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      UNIQUE KEY uq_blogs_slug (slug),
      KEY idx_blogs_status_created (status, created_at),
      KEY idx_blogs_category (category)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");

    $log = array_merge($log, upgrade_blogs_table($pdo));

    $pdo->exec("CREATE TABLE IF NOT EXISTS hero_sections (
      id INT UNSIGNED NOT NULL AUTO_INCREMENT,
      title_line_1 VARCHAR(255) NULL,
      title_line_2 VARCHAR(255) NULL,
      title_line_3 VARCHAR(255) NULL,
      title_line_4 VARCHAR(255) NULL,
      description TEXT NULL,
      image VARCHAR(500) NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");

    if (!(int) $pdo->query('SELECT COUNT(*) FROM hero_sections')->fetchColumn()) {
        q(
            'INSERT INTO hero_sections (title_line_1, title_line_2, title_line_3, title_line_4, description) VALUES (?, ?, ?, ?, ?)',
            ['Every Brand', 'Needs a Sherpa', 'And We Are The One', 'Konsole Group',
             'We blend creativity, culture and strategy to help brands, leaders and institutions stay relevant, trusted and ahead.']
        );
        $log[] = 'Added default hero content';
    }

    // Starter blog posts on a fresh install (only when there are no posts at all).
    if (!(int) $pdo->query('SELECT COUNT(*) FROM blogs')->fetchColumn()) {
        $n = insert_seed_blogs();
        if ($n) $log[] = "Added $n starter blog posts";
    }

    $pdo->exec("CREATE TABLE IF NOT EXISTS rate_limits (
      k VARCHAR(120) NOT NULL,
      hits INT UNSIGNED NOT NULL DEFAULT 0,
      reset_at INT UNSIGNED NOT NULL,
      PRIMARY KEY (k)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");

    return $log;
}

/**
 * Adds blog columns that newer versions need. Cheap when nothing is missing (one SHOW COLUMNS),
 * so the API runs it before blog requests: deploying new code upgrades the table by itself.
 */
function upgrade_blogs_table(PDO $pdo): array
{
    $log = [];
    $columns = [];
    foreach ($pdo->query('SHOW COLUMNS FROM blogs')->fetchAll() as $c) $columns[$c['Field']] = $c['Type'];
    $have = array_keys($columns);

    $add = [
        // Older Node schema
        'author' => 'ALTER TABLE blogs ADD COLUMN author VARCHAR(255) NULL AFTER category',
        'publication_date' => 'ALTER TABLE blogs ADD COLUMN publication_date VARCHAR(30) NULL AFTER author',
        'description' => 'ALTER TABLE blogs ADD COLUMN description TEXT NULL AFTER publication_date',
        'image' => 'ALTER TABLE blogs ADD COLUMN image VARCHAR(500) NULL AFTER content',
        'published_at' => 'ALTER TABLE blogs ADD COLUMN published_at DATETIME NULL AFTER status',
        // Hashtags and scheduled publishing
        'hashtags' => 'ALTER TABLE blogs ADD COLUMN hashtags VARCHAR(500) NULL AFTER image',
        'scheduled_at' => 'ALTER TABLE blogs ADD COLUMN scheduled_at DATETIME NULL AFTER published_at',
        // Read counts for "Trending now"
        'views' => 'ALTER TABLE blogs ADD COLUMN views INT UNSIGNED NOT NULL DEFAULT 0 AFTER hashtags',
    ];
    foreach ($add as $col => $sql) {
        if (!in_array($col, $have, true)) {
            $pdo->exec($sql);
            $have[] = $col;
            $log[] = "Added blogs.$col";
            if ($col === 'description' && in_array('excerpt', $have, true)) {
                $pdo->exec('UPDATE blogs SET description = excerpt WHERE description IS NULL');
            }
            if ($col === 'image' && in_array('cover_image', $have, true)) {
                $pdo->exec('UPDATE blogs SET image = cover_image WHERE image IS NULL');
            }
        }
    }

    if (isset($columns['status']) && stripos($columns['status'], "'scheduled'") === false) {
        $pdo->exec("ALTER TABLE blogs MODIFY status ENUM('draft','published','scheduled') NOT NULL DEFAULT 'draft'");
        $log[] = 'Added the scheduled blog status';
    }
    return $log;
}

function h($s): string
{
    return htmlspecialchars((string) $s, ENT_QUOTES, 'UTF-8');
}

/**
 * GET/POST /api/setup: one-time page that creates the tables and the first admin.
 * Requires the setup_key from config.php and only creates an admin while none exists.
 */
function setup_page(): void
{
    header('Content-Type: text/html; charset=utf-8');
    header('X-Robots-Tag: noindex');
    $msg = '';
    $ok = false;
    $setupKey = (string) config('setup_key');

    try {
        if ($setupKey === '' || strlen($setupKey) < 12) {
            throw new HttpError(403, 'Set a setup_key (12+ characters) in api/config.php first.');
        }
        install_schema();
        $adminCount = (int) db()->query('SELECT COUNT(*) FROM admins')->fetchColumn();

        if ($adminCount > 0) {
            $ok = true;
            $msg = 'Setup is complete: the tables exist and an admin account already exists. You can remove setup_key from config.php.';
        } elseif (request_method() === 'POST') {
            rate_limit_check('setup', 10, 'Too many attempts. Try again later.');
            if (!hash_equals($setupKey, (string) ($_POST['setup_key'] ?? ''))) {
                rate_limit_fail('setup');
                throw new HttpError(403, 'Wrong setup key.');
            }
            $name = trim((string) ($_POST['name'] ?? '')) ?: 'Admin';
            $email = normalize_email($_POST['email'] ?? '');
            $password = (string) ($_POST['password'] ?? '');
            if (!is_valid_email($email)) throw new HttpError(400, 'Enter a valid email.');
            if (strlen($password) < PASSWORD_MIN || strlen($password) > PASSWORD_MAX) {
                throw new HttpError(400, 'Password must be ' . PASSWORD_MIN . '-' . PASSWORD_MAX . ' characters.');
            }
            q('INSERT INTO admins (name, email, password_hash) VALUES (?, ?, ?)', [mb_substr($name, 0, 100), $email, hash_password($password)]);
            $ok = true;
            $msg = "Admin $email created. Sign in at /admin. Now remove setup_key from api/config.php.";
        }
    } catch (Throwable $e) {
        $msg = $e instanceof HttpError ? $e->getMessage() : ('Error: ' . (config('debug') ? $e->getMessage() : 'check the database settings in api/config.php.'));
    }

    $showForm = !$ok;
    echo '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>Konsole API setup</title>'
        . '<style>body{font:16px system-ui;max-width:420px;margin:40px auto;padding:0 16px}input,button{width:100%;padding:10px;margin:6px 0 14px;box-sizing:border-box}'
        . '.m{padding:12px;border-radius:6px;background:' . ($ok ? '#e7f6ec' : '#fdecea') . '}</style>'
        . '<h1>Konsole API setup</h1>'
        . ($msg ? '<p class="m">' . h($msg) . '</p>' : '<p>The tables are ready. Create the first admin account.</p>');
    if ($showForm) {
        echo '<form method="post">'
            . '<label>Setup key (from api/config.php)<input type="password" name="setup_key" required></label>'
            . '<label>Name<input name="name" value="Admin"></label>'
            . '<label>Admin email<input type="email" name="email" required></label>'
            . '<label>Password (8-72 characters)<input type="password" name="password" minlength="8" maxlength="72" required></label>'
            . '<button>Create admin</button></form>';
    }
    exit;
}
