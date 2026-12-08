<?php
declare(strict_types=1);

// GET /api/hero
function hero_get(): void
{
    $row = q('SELECT * FROM hero_sections ORDER BY id ASC LIMIT 1')->fetch();
    if (!$row) send_json(['success' => false, 'message' => 'Hero content not found'], 404);
    send_json(['success' => true, 'data' => format_row($row)]);
}

// PUT /api/hero  (admin; multipart with title_line_1..4, description, optional "image" file)
function hero_update(): void
{
    $current = q('SELECT * FROM hero_sections ORDER BY id ASC LIMIT 1')->fetch();
    if (!$current) send_json(['success' => false, 'message' => 'Hero record has not been created'], 404);

    [$body, $files] = request_input();
    $field = function ($k) use ($body, $current) {
        return array_key_exists($k, $body) ? (string) $body[$k] : $current[$k];
    };

    $uploaded = save_upload($files, 'image', 'hero', 'hero-');
    $image = $uploaded ?? $current['image'];

    try {
        q(
            'UPDATE hero_sections SET title_line_1 = ?, title_line_2 = ?, title_line_3 = ?, title_line_4 = ?, description = ?, image = ? WHERE id = ?',
            [
                $field('title_line_1'),
                $field('title_line_2'),
                $field('title_line_3'),
                $field('title_line_4'),
                $field('description'),
                $image,
                $current['id'],
            ]
        );
    } catch (Throwable $e) {
        if ($uploaded) remove_upload($uploaded);
        throw $e;
    }

    // Remove the previous hero image once the new one is saved.
    if ($uploaded && $current['image'] && $current['image'] !== $uploaded) remove_upload($current['image']);

    send_json(['success' => true, 'message' => 'Hero section updated successfully']);
}
