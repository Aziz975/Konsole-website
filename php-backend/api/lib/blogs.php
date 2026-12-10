<?php
declare(strict_types=1);

// The public list leaves out the (large) content column.
// reading_minutes: about 1,100 characters (≈200 words) per minute.
const PUBLIC_LIST_COLUMNS = 'id, title, slug, description, image, hashtags, views, category, author, publication_date, published_at, status, created_at, updated_at,
    GREATEST(1, CEIL(CHAR_LENGTH(content) / 1100)) AS reading_minutes';
const IMAGE_KEYS = ['image', 'cover_image', 'image_url', 'imageUrl'];
const BLOG_STATUSES = ['draft', 'published', 'scheduled'];
const MAX_HASHTAGS = 30;

/**
 * Runs before every blog request: upgrades the table if this is new code on an older database,
 * then publishes scheduled posts whose time has come. No cron job is needed.
 */
function blogs_prepare(): void
{
    static $done = false;
    if ($done) return;
    $done = true;
    upgrade_blogs_table(db());
    // The session time zone is UTC (see db()), and scheduled_at is stored in UTC.
    q("UPDATE blogs SET status = 'published', published_at = scheduled_at, scheduled_at = NULL
       WHERE status = 'scheduled' AND scheduled_at <= UTC_TIMESTAMP()");
}

// "#Branding, marketing #PR" or ["branding", "#pr"]  ->  "Branding,marketing,PR" (or null)
function normalize_hashtags($value): ?string
{
    if (is_string($value)) $value = preg_split('/[\s,]+/u', $value);
    if (!is_array($value)) throw new HttpError(400, 'Hashtags must be text or a list.', ['hashtags' => 'Invalid hashtags.']);

    $tags = [];
    foreach ($value as $raw) {
        if (!is_string($raw)) continue;
        $tag = preg_replace('/[^\p{L}\p{N}_]/u', '', ltrim(trim($raw), '#'));
        if ($tag === '' || $tag === null) continue;
        if (mb_strlen($tag) > 50) throw new HttpError(400, 'Each hashtag must be 50 characters or fewer.', ['hashtags' => 'Hashtag too long.']);
        $key = mb_strtolower($tag);
        if (!isset($tags[$key])) $tags[$key] = $tag; // one of each, case-insensitive; first spelling wins
    }
    if (count($tags) > MAX_HASHTAGS) {
        throw new HttpError(400, 'Use at most ' . MAX_HASHTAGS . ' hashtags.', ['hashtags' => 'Too many hashtags.']);
    }
    $joined = implode(',', $tags);
    if (strlen($joined) > 500) throw new HttpError(400, 'Hashtags are too long in total.', ['hashtags' => 'Too long.']);
    return $joined !== '' ? $joined : null;
}

// ISO time from the browser ("2026-12-20T04:30:00.000Z") -> UTC "Y-m-d H:i:s"
function parse_schedule_time($value): ?string
{
    $v = is_string($value) ? trim($value) : '';
    if ($v === '') return null;
    try {
        $dt = new DateTimeImmutable($v, new DateTimeZone('UTC'));
    } catch (Exception $e) {
        throw new HttpError(400, 'The schedule time is not a valid date.', ['scheduled_at' => 'Invalid date.']);
    }
    return $dt->setTimezone(new DateTimeZone('UTC'))->format('Y-m-d H:i:s');
}

/**
 * Sets status, scheduled_at and published_at consistently.
 * $existing is the stored row when updating, null when creating.
 */
function apply_status_rules(array &$input, ?array $existing): void
{
    $old = $existing['status'] ?? null;
    $new = $input['status'] ?? ($old ?? 'draft');
    $when = array_key_exists('scheduled_at', $input) ? $input['scheduled_at'] : ($existing['scheduled_at'] ?? null);
    unset($input['scheduled_at']);

    if ($new === 'scheduled') {
        if (!$when) {
            throw new HttpError(400, 'Pick a date and time to schedule the post.', ['scheduled_at' => 'Schedule time is required.']);
        }
        if (strtotime($when . ' UTC') <= time()) {
            throw new HttpError(400, 'The schedule time must be in the future.', ['scheduled_at' => 'Pick a future time.']);
        }
        $input['status'] = 'scheduled';
        $input['scheduled_at'] = $when;
        $input['published_at'] = null;
        return;
    }

    if ($existing === null || $new !== $old) {
        $input['status'] = $new;
        // Publishing sets published_at; switching back to draft clears it.
        $input['published_at'] = $new === 'published' ? gmdate('Y-m-d H:i:s') : null;
    }
    if ($existing === null || $old === 'scheduled') $input['scheduled_at'] = null;
}

function parse_paging(): array
{
    $page = max((int) ($_GET['page'] ?? 1), 1);
    $limit = (int) ($_GET['limit'] ?? 9);
    $limit = min(max($limit ?: 9, 1), 50);
    return [$page, $limit, ($page - 1) * $limit];
}

function pagination_info(int $page, int $limit, int $total): array
{
    return ['page' => $page, 'limit' => $limit, 'total' => $total, 'totalPages' => max((int) ceil($total / $limit), 1)];
}

function unique_slug(string $base, int $excludeId = 0): string
{
    $root = slugify($base) ?: 'post';
    $candidate = $root;
    $n = 2;
    while (q('SELECT id FROM blogs WHERE slug = ? AND id <> ? LIMIT 1', [$candidate, $excludeId])->fetch()) {
        $candidate = $root . '-' . $n++;
    }
    return $candidate;
}

// Returns an "/uploads/..." path for our own files, an http(s) URL for external images, or null.
function normalize_image_ref($value): ?string
{
    $v = trim((string) ($value ?? ''));
    if ($v === '') return null;
    if (strlen($v) > 500) throw new HttpError(400, 'Image path is too long.');
    if (preg_match('/^(blob|data):/i', $v)) {
        throw new HttpError(400, 'The image was not uploaded. Upload the file first, then save the article with the uploaded URL.');
    }

    $uploads = rtrim((string) config('upload_url'), '/') . '/';
    if (strpos($v, $uploads) === 0) {
        if (strpos($v, '..') !== false) throw new HttpError(400, 'Invalid image path.');
        return $v;
    }

    $parts = parse_url($v);
    if (!$parts || !in_array(strtolower($parts['scheme'] ?? ''), ['http', 'https'], true) || empty($parts['host'])) {
        throw new HttpError(400, 'Image must be an uploaded file or an http(s) URL.');
    }
    // Our own server: store just the path so it keeps working when the host changes.
    $host = $parts['host'] . (isset($parts['port']) ? ':' . $parts['port'] : '');
    $path = $parts['path'] ?? '';
    if ($host === ($_SERVER['HTTP_HOST'] ?? '') && strpos($path, $uploads) === 0 && strpos($path, '..') === false) {
        return $path;
    }
    return $v;
}

function delete_image_if_unused(?string $img, int $excludeId): void
{
    if (!$img) return;
    if (!q('SELECT id FROM blogs WHERE image = ? AND id <> ? LIMIT 1', [$img, $excludeId])->fetch()) {
        remove_upload($img);
    }
}

// Validates fields from the admin editor. With $partial only supplied fields are checked (PUT).
function read_blog_input(array $body, bool $partial = false): array
{
    $errors = [];
    $data = [];
    $has = function ($k) use ($body) { return array_key_exists($k, $body) && $body[$k] !== null; };
    $str = function ($k) use ($body) { return is_string($body[$k] ?? null) ? trim($body[$k]) : ''; };

    if (!$partial || $has('title')) {
        $t = $str('title');
        $len = mb_strlen($t);
        if ($len < 3 || $len > 255) $errors['title'] = 'Title must be 3 to 255 characters.';
        else $data['title'] = $t;
    }

    if (!$partial || $has('category')) {
        $v = $str('category');
        if ($v === '') $errors['category'] = 'Category is required.';
        elseif (mb_strlen($v) > 100) $errors['category'] = 'Category must be 100 characters or fewer.';
        else $data['category'] = $v;
    }

    if ($has('author')) {
        $v = $str('author');
        if (mb_strlen($v) > 255) $errors['author'] = 'Author must be 255 characters or fewer.';
        else $data['author'] = $v !== '' ? $v : null;
    }

    // The editor sends "date"; the column is publication_date.
    if ($has('date') || $has('publication_date')) {
        $v = $str($has('date') ? 'date' : 'publication_date');
        if (mb_strlen($v) > 30) $errors['date'] = 'Publication date must be 30 characters or fewer.';
        else $data['publication_date'] = $v !== '' ? $v : null;
    }

    // "excerpt" is accepted as an alias for older clients.
    $descKey = $has('description') ? 'description' : ($has('excerpt') ? 'excerpt' : null);
    if ($descKey) {
        $v = $str($descKey);
        if (mb_strlen($v) > 1000) $errors['description'] = 'Description must be 1000 characters or fewer.';
        else $data['description'] = $v !== '' ? $v : null;
    }

    if ($has('content')) {
        $data['content'] = is_string($body['content']) ? $body['content'] : '';
    }

    foreach (IMAGE_KEYS as $k) {
        if (array_key_exists($k, $body)) {
            $data['image'] = normalize_image_ref($body[$k]);
            break;
        }
    }

    if ($has('slug')) {
        $v = slugify($str('slug'));
        if ($str('slug') !== '' && $v === '') $errors['slug'] = 'Slug contains no valid characters.';
        elseif ($v !== '') $data['slug'] = $v;
    }

    if ($has('status')) {
        if (!in_array($body['status'], BLOG_STATUSES, true)) $errors['status'] = 'Status must be draft, published or scheduled.';
        else $data['status'] = $body['status'];
    }

    if (array_key_exists('hashtags', $body)) {
        $data['hashtags'] = $body['hashtags'] === null ? null : normalize_hashtags($body['hashtags']);
    }

    if ($has('scheduled_at')) {
        $data['scheduled_at'] = parse_schedule_time($body['scheduled_at']);
    }

    if ($errors) throw new HttpError(400, implode(' ', array_values($errors)), $errors);
    return $data;
}

function assert_publishable(string $status, $content): void
{
    if ($status !== 'draft' && trim((string) ($content ?? '')) === '') {
        throw new HttpError(400, 'Article content is required to publish. Save it as a draft instead.', [
            'content' => 'Content is required to publish.',
        ]);
    }
}

// ---------------------------------------------------------------- public

// GET /api/blogs  or  /api/blogs/public   (?page=&limit=&search=&category=)
function blogs_list_published(): void
{
    [$page, $limit, $offset] = parse_paging();
    $where = ["status = 'published'"];
    $params = [];

    if (!empty($_GET['category'])) {
        $where[] = 'category = ?';
        $params[] = (string) $_GET['category'];
    }
    if (!empty($_GET['search'])) {
        $where[] = '(title LIKE ? OR description LIKE ?)';
        $term = '%' . mb_substr((string) $_GET['search'], 0, 100) . '%';
        array_push($params, $term, $term);
    }
    $clause = 'WHERE ' . implode(' AND ', $where);

    $total = (int) q("SELECT COUNT(*) FROM blogs $clause", $params)->fetchColumn();
    $rows = q(
        // Newest first by when it went live, so a scheduled post counts as new when it is published.
        'SELECT ' . PUBLIC_LIST_COLUMNS . " FROM blogs $clause ORDER BY COALESCE(published_at, created_at) DESC, id DESC LIMIT $limit OFFSET $offset",
        $params
    )->fetchAll();

    send_json(['data' => format_rows($rows), 'pagination' => pagination_info($page, $limit, $total)]);
}

// GET /api/blogs/:slug
function blogs_get_by_slug(string $slug): void
{
    $row = q("SELECT * FROM blogs WHERE slug = ? AND status = 'published' LIMIT 1", [$slug])->fetch();
    if (!$row) throw new HttpError(404, 'Blog post not found.');
    send_json(['data' => format_row($row)]);
}

// POST /api/blogs/:slug/view  (the site calls this once per visitor session when a post is opened)
function blogs_record_view(string $slug): void
{
    rate_limit_check('view', 300, 'Too many requests.');
    q("UPDATE blogs SET views = views + 1, updated_at = updated_at WHERE slug = ? AND status = 'published'", [$slug]);
    rate_limit_fail('view', 3600); // counts every view from this IP for the hourly cap
    http_response_code(204);
    exit;
}

// ---------------------------------------------------------------- admin

// GET /api/admin/blogs?status=&search=  (add ?page= or ?limit= to paginate)
function blogs_list_all(): void
{
    $where = [];
    $params = [];
    $status = $_GET['status'] ?? '';
    if (in_array($status, BLOG_STATUSES, true)) {
        $where[] = 'status = ?';
        $params[] = $status;
    }
    if (!empty($_GET['search'])) {
        $where[] = '(title LIKE ? OR description LIKE ? OR author LIKE ?)';
        $term = '%' . mb_substr((string) $_GET['search'], 0, 100) . '%';
        array_push($params, $term, $term, $term);
    }
    $clause = $where ? 'WHERE ' . implode(' AND ', $where) : '';
    $order = 'ORDER BY created_at DESC, id DESC';
    $total = (int) q("SELECT COUNT(*) FROM blogs $clause", $params)->fetchColumn();

    if (isset($_GET['page']) || isset($_GET['limit'])) {
        [$page, $limit, $offset] = parse_paging();
        $rows = q("SELECT * FROM blogs $clause $order LIMIT $limit OFFSET $offset", $params)->fetchAll();
        send_json(['data' => format_rows($rows), 'pagination' => pagination_info($page, $limit, $total)]);
    }

    $rows = q("SELECT * FROM blogs $clause $order", $params)->fetchAll();
    send_json(['data' => format_rows($rows), 'pagination' => pagination_info(1, max($total, 1), $total)]);
}

// GET /api/admin/blogs/categories  ->  categories already used by posts, for the editor's dropdown
function blogs_categories(): void
{
    $rows = q(
        "SELECT MIN(category) AS name, COUNT(*) AS posts FROM blogs
         WHERE category IS NOT NULL AND TRIM(category) <> ''
         GROUP BY category ORDER BY name"
    )->fetchAll();
    send_json(['data' => array_map(function ($r) {
        return ['name' => $r['name'], 'posts' => (int) $r['posts']];
    }, $rows)]);
}

function find_blog(int $id): array
{
    $row = q('SELECT * FROM blogs WHERE id = ? LIMIT 1', [$id])->fetch();
    if (!$row) throw new HttpError(404, 'Blog post not found.');
    return $row;
}

// GET /api/admin/blogs/:id
function blogs_get_by_id(int $id): void
{
    send_json(['data' => format_row(find_blog($id))]);
}

// POST /api/admin/blogs/upload  (multipart, field "image")
function blogs_upload(): void
{
    [, $files] = request_input();
    $path = save_upload($files, 'image', 'blogs');
    if (!$path) throw new HttpError(400, 'Please upload a PNG, JPG or WebP image.');
    send_json(['path' => $path, 'url' => public_url($path)]);
}

// POST /api/admin/blogs  (JSON, or multipart with optional "image" file)
function blogs_create(array $admin): void
{
    [$body, $files] = request_input();
    $input = read_blog_input($body, false);
    apply_status_rules($input, null);
    $status = $input['status'];
    $content = $input['content'] ?? '';
    assert_publishable($status, $content);

    $slug = unique_slug($input['slug'] ?? $input['title']);
    $uploaded = save_upload($files, 'image', 'blogs');
    $image = $uploaded ?? ($input['image'] ?? null);

    try {
        q(
            'INSERT INTO blogs (title, slug, category, author, publication_date, description, content, image, hashtags, status, published_at, scheduled_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [
                $input['title'],
                $slug,
                $input['category'],
                array_key_exists('author', $input) ? $input['author'] : ($admin['name'] ?? null),
                $input['publication_date'] ?? null,
                $input['description'] ?? null,
                $content,
                $image,
                $input['hashtags'] ?? null,
                $status,
                $input['published_at'],
                $input['scheduled_at'],
            ]
        );
    } catch (Throwable $e) {
        if ($uploaded) remove_upload($uploaded);
        throw $e;
    }

    $row = q('SELECT * FROM blogs WHERE id = ?', [(int) db()->lastInsertId()])->fetch();
    send_json(['message' => 'Blog post created.', 'data' => format_row($row)], 201);
}

// PUT /api/admin/blogs/:id  (JSON, or multipart with optional "image" file / removeImage=true)
function blogs_update(int $id): void
{
    $existing = find_blog($id);
    [$body, $files] = request_input();

    $uploaded = null;
    try {
        $input = read_blog_input($body, true);

        // Existing URLs stay stable unless a new slug is explicitly supplied.
        if (!empty($input['slug']) && $input['slug'] !== $existing['slug']) $input['slug'] = unique_slug($input['slug'], $id);
        else unset($input['slug']);

        $uploaded = save_upload($files, 'image', 'blogs');
        if ($uploaded) $input['image'] = $uploaded;
        elseif (($body['removeImage'] ?? null) === 'true' || ($body['removeImage'] ?? null) === true) $input['image'] = null;

        if (!$input) throw new HttpError(400, 'Nothing to update.');

        apply_status_rules($input, $existing);
        $newStatus = $input['status'] ?? $existing['status'];
        assert_publishable($newStatus, array_key_exists('content', $input) ? $input['content'] : $existing['content']);

        $sets = [];
        $params = [];
        foreach ($input as $key => $value) {
            $sets[] = "`$key` = ?"; // keys come from read_blog_input, never from the client
            $params[] = $value;
        }
        $params[] = $id;
        q('UPDATE blogs SET ' . implode(', ', $sets) . ' WHERE id = ?', $params);
    } catch (Throwable $e) {
        if ($uploaded) remove_upload($uploaded);
        throw $e;
    }

    // Delete the old file only after the database update succeeded.
    if (array_key_exists('image', $input) && $input['image'] !== $existing['image']) {
        delete_image_if_unused($existing['image'], $id);
    }

    send_json(['message' => 'Blog post updated.', 'data' => format_row(find_blog($id))]);
}

// DELETE /api/admin/blogs/:id
function blogs_delete(int $id): void
{
    $existing = find_blog($id);
    q('DELETE FROM blogs WHERE id = ?', [$id]);
    delete_image_if_unused($existing['image'], $id);
    send_json(['message' => 'Blog post deleted.']);
}
