<?php
declare(strict_types=1);

function public_admin(array $a): array
{
    return ['id' => (int) $a['id'], 'name' => $a['name'], 'email' => $a['email']];
}

function find_admin_by_email(string $email): ?array
{
    $row = q('SELECT id, name, email, password_hash, token_version, is_active FROM admins WHERE email = ? LIMIT 1', [$email])->fetch();
    return $row ?: null;
}

// A real bcrypt hash, so unknown emails take as long to check as known ones.
const DUMMY_HASH = '$2y$12$hm7EREa5GlbYxYCRTJy29eo.kdSwmzpT0Ei3Ya8gnSSpF8XZ20s3i';

// POST /api/auth/login
function auth_login(): void
{
    rate_limit_check('login', 10, 'Too many sign-in attempts. Try again in 15 minutes.');

    [$body] = request_input();
    $email = normalize_email($body['email'] ?? null);
    $password = $body['password'] ?? null;

    if (!is_valid_email($email) || !is_string($password) || $password === '') {
        throw new HttpError(400, 'Enter a valid email and password.');
    }

    $admin = find_admin_by_email($email);
    $matches = verify_password($password, $admin ? $admin['password_hash'] : DUMMY_HASH);

    if (!$admin || !$matches || !(int) $admin['is_active']) {
        rate_limit_fail('login');
        throw new HttpError(401, 'Invalid email or password.');
    }

    rate_limit_clear('login');
    q('UPDATE admins SET last_login_at = NOW() WHERE id = ?', [$admin['id']]);

    $token = sign_admin_token($admin);
    set_auth_cookie($token);
    send_json(['message' => 'Signed in successfully.', 'token' => $token, 'admin' => public_admin($admin)]);
}

// POST /api/auth/logout
function auth_logout(): void
{
    clear_auth_cookie();
    send_json(['message' => 'Signed out.']);
}

// GET /api/auth/me and /api/auth/profile
function auth_me(): void
{
    send_json(['admin' => require_admin()]);
}

// POST (or PUT) /api/auth/change-password
function auth_change_password(): void
{
    rate_limit_check('change-password', 5, 'Too many password change attempts. Try again in 15 minutes.');

    [$body] = request_input();
    $email = normalize_email($body['email'] ?? null);
    $current = $body['currentPassword'] ?? null;
    $new = $body['newPassword'] ?? null;
    $confirm = $body['confirmPassword'] ?? null;

    // Signed-in admins may omit the email.
    if ($email === '') {
        try {
            $email = normalize_email(require_admin()['email']);
        } catch (HttpError $e) {
            // fall through to the validation message below
        }
    }

    if (!is_valid_email($email) || !is_string($current) || $current === '') {
        throw new HttpError(400, 'Enter your admin email and current password.');
    }
    if (!is_string($new) || strlen($new) < PASSWORD_MIN) {
        throw new HttpError(400, 'New password must contain at least ' . PASSWORD_MIN . ' characters.');
    }
    if (strlen($new) > PASSWORD_MAX) {
        throw new HttpError(400, 'New password must not exceed 72 UTF-8 bytes.');
    }
    if ($confirm !== null && $confirm !== $new) {
        throw new HttpError(400, 'New password and confirmation do not match.');
    }
    if ($new === $current) {
        throw new HttpError(400, 'New password must be different from the current password.');
    }

    $admin = find_admin_by_email($email);
    $matches = verify_password($current, $admin ? $admin['password_hash'] : DUMMY_HASH);
    if (!$admin || !$matches || !(int) $admin['is_active']) {
        rate_limit_fail('change-password');
        throw new HttpError(401, 'Email or current password is incorrect.');
    }

    rate_limit_clear('change-password');
    // Bumping token_version invalidates every existing session for this admin.
    q(
        'UPDATE admins SET password_hash = ?, token_version = token_version + 1, password_changed_at = NOW() WHERE id = ?',
        [hash_password($new), $admin['id']]
    );

    clear_auth_cookie();
    send_json(['message' => 'Password updated. Sign in with your new password.']);
}
