<?php
declare(strict_types=1);

// Pages of the React site that should be in Google (keep in sync with Konsole/src/seo/seo.js).
const SITEMAP_PAGES = [
    '/' => ['1.0', 'weekly'],
    '/about' => ['0.8', 'monthly'],
    '/services/digitalpr' => ['0.9', 'monthly'],
    '/services/memeandmomentmarketing' => ['0.9', 'monthly'],
    '/services/influencerpartnership' => ['0.9', 'monthly'],
    '/services/orm' => ['0.9', 'monthly'],
    '/services/contentcreation' => ['0.9', 'monthly'],
    '/services/mobilemarketing' => ['0.8', 'monthly'],
    '/services/politicalintelligence' => ['0.8', 'monthly'],
    '/services/governmentprojects' => ['0.8', 'monthly'],
    '/blogs' => ['0.8', 'daily'],
    '/insights' => ['0.6', 'monthly'],
    '/contact' => ['0.7', 'yearly'],
    '/ourteam' => ['0.5', 'monthly'],
    '/ourmanagement' => ['0.5', 'yearly'],
    '/ourgroupcompanies' => ['0.5', 'yearly'],
    '/hiring' => ['0.5', 'monthly'],
];

// GET /sitemap.xml (rewritten here by public_html/.htaccess)
function sitemap_xml(): void
{
    $base = 'https://www.konsolegroup.com';
    $configured = config('site_url');
    if (is_string($configured) && $configured !== '') $base = rtrim($configured, '/');

    $urls = [];
    foreach (SITEMAP_PAGES as $path => [$priority, $freq]) {
        $urls[] = ['loc' => $base . $path, 'priority' => $priority, 'changefreq' => $freq];
    }

    try {
        blogs_prepare(); // publishes scheduled posts that are due
        $rows = q("SELECT slug, updated_at FROM blogs WHERE status = 'published' ORDER BY created_at DESC")->fetchAll();
        foreach ($rows as $r) {
            $urls[] = [
                'loc' => $base . '/blogs/' . rawurlencode($r['slug']),
                'lastmod' => substr((string) $r['updated_at'], 0, 10),
                'priority' => '0.7',
                'changefreq' => 'monthly',
            ];
        }
    } catch (Throwable $e) {
        error_log('[konsole-api] sitemap: ' . $e->getMessage()); // still serve the static pages
    }

    header('Content-Type: application/xml; charset=utf-8');
    header('Cache-Control: public, max-age=3600');
    echo '<?xml version="1.0" encoding="UTF-8"?>' . "\n";
    echo '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' . "\n";
    foreach ($urls as $u) {
        echo '  <url><loc>' . htmlspecialchars($u['loc'], ENT_XML1) . '</loc>';
        if (!empty($u['lastmod'])) echo '<lastmod>' . $u['lastmod'] . '</lastmod>';
        echo '<changefreq>' . $u['changefreq'] . '</changefreq><priority>' . $u['priority'] . "</priority></url>\n";
    }
    echo "</urlset>\n";
    exit;
}
