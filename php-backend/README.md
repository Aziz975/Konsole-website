# Konsole API: PHP version (runs on the shared cPanel)

This replaces the Node.js backend (`Admin-Panel/`). It runs on ordinary cPanel shared hosting with PHP and MySQL, so **no VPS and no Node.js are needed**. It has the same API addresses and the same JSON responses, so the React frontend works unchanged.

```
public_html/                 ← cPanel, www.konsolegroup.com
├── index.html, assets/ …    ← React build (Konsole/dist)
├── .htaccess                ← React routing (from Konsole/dist)
├── api/                     ← this folder's api/      → https://www.konsolegroup.com/api/...
└── uploads/                 ← this folder's uploads/  → https://www.konsolegroup.com/uploads/...
```

Because the frontend and the API share one domain, there is no CORS setup, no subdomain and no extra SSL certificate.

**Requirements:** PHP 7.4 or newer (8.1+ recommended) with `pdo_mysql`, `fileinfo` and `mbstring` (all on by default in cPanel), and MySQL 5.7+ or MariaDB 10.3+.

---

## Deploy in 6 steps

### 1. Create the database

cPanel > **MySQL Databases**:
1. Create a database, e.g. `cpuser_konsole`.
2. Create a user with a strong password.
3. **Add User To Database** > tick **ALL PRIVILEGES**.

### 2. Upload the API

Upload into `public_html`:
- `php-backend/api/` → `public_html/api/`
- `php-backend/uploads/` → `public_html/uploads/`. Include its `.htaccess`, which blocks scripts in the uploads folder. To keep existing images, also copy the old `Admin-Panel/uploads/blogs` and `uploads/hero` files in.

Hidden files: in File Manager use *Settings > Show Hidden Files*, so you can check that both `.htaccess` files are uploaded.

### 3. Configure

In `public_html/api/`, copy `config.example.php` to **`config.php`** and fill it in:

```php
'db_name' => 'cpuser_konsole',
'db_user' => 'cpuser_konsoleuser',
'db_pass' => 'the database password',
'jwt_secret' => '64+ random characters',
'setup_key' => 'another random value',
```

To get random values, use cPanel > **Terminal**: `php -r "echo bin2hex(random_bytes(48));"`. A password generator also works.

### 4. Create the tables and the first admin

Open **https://www.konsolegroup.com/api/setup**:
- It creates the tables (`admins`, `blogs`, `hero_sections`, `rate_limits`) and the default hero content.
- Enter the `setup_key`, then the admin email and password, and click **Create admin**.

Then set `'setup_key' => ''` in `config.php`. The page refuses to create a second admin anyway, but that switches it off.

Check: **https://www.konsolegroup.com/api/health** → `{"status":"ok","database":"connected"}`

**Moving existing data** from the old MySQL database (optional): export `admins`, `blogs` and `hero_sections` in phpMyAdmin and import them into the new database **before** step 4. Setup then only adds what's missing. Old admin passwords keep working.

### 5. Build and upload the frontend

On your computer:

```bash
cd Konsole
npm ci
npm run build
```

`Konsole/.env.production` leaves `VITE_API_URL` empty on purpose: the site then calls `/api` on its own domain. Upload the **contents** of `Konsole/dist/` into `public_html`, including `.htaccess`. **Do not delete** the `api/` and `uploads/` folders while doing this.

### 6. Test

- [ ] Home page shows the hero, and the blog page lists posts
- [ ] `https://www.konsolegroup.com/admin`: sign in
- [ ] Create, edit and delete a post, including uploading a cover image
- [ ] Edit the hero text and image
- [ ] Change password (this signs you out; sign in again)

---

## API endpoints

| Method | Path | Access |
|---|---|---|
| GET | `/api/health` | public |
| GET/POST | `/api/setup` | one-time setup page (needs `setup_key`) |
| POST | `/api/auth/login`, `/api/auth/logout` | public |
| GET | `/api/auth/me`, `/api/auth/profile` | admin |
| POST | `/api/auth/change-password` | email + current password, or signed-in admin |
| GET | `/api/blogs?page=&limit=&search=&category=`, `/api/blogs/:slug` | public (published only) |
| POST | `/api/blogs/:slug/view` (counts a read for "Trending now"; the site sends it once per visitor session, capped at 300 an hour per IP) | public |
| GET / POST | `/api/admin/blogs` | admin |
| POST | `/api/admin/blogs/upload` (field `image`) | admin |
| GET | `/api/admin/blogs/categories` (categories in use, for the editor's dropdown) | admin |
| GET / PUT / DELETE | `/api/admin/blogs/:id` | admin |
| GET | `/api/hero` | public |
| POST (or PUT) | `/api/hero` (multipart: `title_line_1..4`, `description`, `image`) | admin |

**Blog fields:** `status` is `draft`, `published` or `scheduled`. A scheduled post needs `scheduled_at` (an ISO time in the future) and goes live automatically on the first blog request after that time, so no cron job is needed. `hashtags` takes a list or a comma/space separated string (up to 30). `publication_date` is the date shown on the post.

**Upgrading:** new columns (`hashtags`, `scheduled_at`, the `scheduled` status) are added automatically on the first blog request after you upload new API files. You don't need to run `/api/setup` again.

**Hero editor uses POST:** PHP only parses multipart bodies (text + image) natively for POST. Multipart PUT goes through a fallback parser that failed on the live server, so the editor sends POST.

Login sets an HttpOnly cookie and also returns a bearer token. Failed logins are limited to 10 per 15 minutes per IP address.

## Files

| File | Purpose |
|---|---|
| `api/index.php` | Router: every `/api/*` request comes here (via `api/.htaccess`) |
| `api/config.php` | Your settings: **never commit or share it** |
| `api/lib/core.php` | Database, JSON, request parsing, CORS, JWT, auth, uploads |
| `api/lib/auth.php` · `blogs.php` · `hero.php` | Endpoint handlers |
| `api/lib/setup.php` | Table creation/upgrade + the `/api/setup` page |
| `uploads/.htaccess` | Blocks scripts in the uploads folder |

## Troubleshooting

| Problem | Fix |
|---|---|
| `/api/health` → 404 page from React | `public_html/api/.htaccess` is missing, or mod_rewrite is off. Re-upload it (hidden file). |
| `/api/health` → `"database":"not connected"` | Wrong values in `config.php`, or the user wasn't added to the database. Set `'debug' => true` briefly to see the error. |
| "Server not configured" | `api/config.php` doesn't exist yet (step 3). |
| 500 error | cPanel > **Errors**, or `public_html/api/error_log`. Check the PHP version under cPanel > **Select PHP Version** (7.4+). |
| Image upload fails | `public_html/uploads/blogs` and `uploads/hero` must exist and be writable (permissions 755). Max 5 MB, PNG/JPG/WebP only. |
| Signed in but sent back to login | The site must be on https. Open the same address you signed in on (www vs non-www). |
| `/admin` or a blog URL → 404 on refresh | The React `.htaccess` is missing from `public_html` (it's in `Konsole/dist`). |
