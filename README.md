# Konsole Group Website: Developer Guide

Website: **https://www.konsolegroup.com**. This guide covers how the project is built, how to run it locally, and how to deploy it to cPanel step by step.

---

## 1. How it works

Everything runs on **one cPanel shared hosting account**. No VPS and no Node.js are needed on the server.

```
https://www.konsolegroup.com            → React website + admin panel (/admin)
https://www.konsolegroup.com/api/...     → PHP API (blogs, hero section, admin login)
https://www.konsolegroup.com/uploads/... → uploaded images
                                           MySQL database (same cPanel)
```

On the server, `public_html` looks like this:

```
public_html/
├── index.html, assets/, images/ …   ← built React site   (from Konsole/dist)
├── .htaccess                        ← React routing       (from Konsole/dist)
├── api/                             ← PHP API             (from php-backend/api)
│   ├── .htaccess                    ← sends /api/* to index.php
│   ├── index.php
│   ├── config.php                   ← created on the server, never in Git
│   └── lib/
└── uploads/                         ← images              (from php-backend/uploads)
    ├── .htaccess                    ← blocks scripts in this folder
    ├── blogs/
    └── hero/
```

## 2. What's in this repo

| Folder | What it is | Used? |
|---|---|---|
| `Konsole/` | React 19 + Vite frontend (public site + admin panel) | ✅ Yes |
| `php-backend/` | PHP + MySQL API for cPanel | ✅ Yes (current backend) |
| `Admin-Panel/` | Old Node.js/Express API, needs a VPS | ❌ Not used, kept for reference |
| `docs/` | Deployment guides for the old Node.js setup | ❌ Only for the Node setup |

## 3. What you need

- **cPanel access** for konsolegroup.com (File Manager, MySQL Databases, phpMyAdmin).
- **Node.js 20+** on your own computer, only for building the frontend.
- **PHP 7.4+ on cPanel** (8.1+ recommended). Check it in cPanel > *Select PHP Version* or *MultiPHP Manager*. The extensions `pdo_mysql`, `fileinfo` and `mbstring` are on by default.

---

## 4. First deployment (step by step)

### Step 1: Create the database

cPanel > **MySQL Databases**:

1. **Create New Database**, e.g. `konsole` (cPanel turns it into `cpuser_konsole`).
2. **Add New User** with a strong password (e.g. `cpuser_konsoleuser`).
3. **Add User To Database** > select both > tick **ALL PRIVILEGES** > *Make Changes*.

Write down the full database name, username and password.

### Step 2: Upload the PHP API

In cPanel **File Manager**, first turn on *Settings > Show Hidden Files (dotfiles)*. The `.htaccess` files are hidden and the API won't work without them.

Upload into `public_html`:

| From the repo | To the server |
|---|---|
| `php-backend/api/` (whole folder) | `public_html/api/` |
| `php-backend/uploads/` (whole folder) | `public_html/uploads/` |

Tip: zip the folder on your computer, upload the zip, then use *Extract* in File Manager.

Do **not** upload `php-backend/dev-router.php` (local development only).

### Step 3: Create the settings file

In `public_html/api/`, copy `config.example.php` and name the copy **`config.php`**. Edit it:

```php
'db_host' => 'localhost',
'db_name' => 'cpuser_konsole',          // from Step 1
'db_user' => 'cpuser_konsoleuser',      // from Step 1
'db_pass' => 'the-database-password',   // from Step 1
'jwt_secret' => '...64+ random characters...',
'setup_key' => '...another random value...',
'debug' => false,
```

To make random values, run this in cPanel > **Terminal**, once for each value:

```bash
php -r "echo bin2hex(random_bytes(48));"
```

Never commit `config.php` to Git or share it.

### Step 4: Create the tables and the admin account

1. Open **https://www.konsolegroup.com/api/setup** in the browser.
2. It creates the database tables automatically.
3. It also adds **5 starter blog posts** if there are no posts yet. Existing databases can import `php-backend/seed/blogs.sql` in phpMyAdmin instead.
4. Enter the **setup key** (from `config.php`), the admin **name**, **email** and **password** (8–72 characters), then click **Create admin**.
5. In `config.php`, set `'setup_key' => ''` to switch the setup page off.

Check: **https://www.konsolegroup.com/api/health** → `{"status":"ok","database":"connected"}`

> **Existing content (optional):** to keep blog posts or hero content from an old database, export the `admins`, `blogs` and `hero_sections` tables in the old phpMyAdmin and import them into the new database **before** Step 4. Old admin passwords keep working. Copy the old image files into `public_html/uploads/blogs/` and `public_html/uploads/hero/`.

### Step 5: Build the frontend

On your computer:

```bash
cd Konsole
npm ci
npm run build
```

Leave `Konsole/.env.production` as it is (`VITE_API_URL=` empty). The site then calls `/api` on its own domain, so www and non-www both work.

### Step 6: Upload the frontend

1. Upload the **contents** of `Konsole/dist/` into `public_html`: `index.html`, `assets/`, `.htaccess` and the rest. Don't upload the `dist` folder itself.
2. Overwrite the old files when asked.
3. **Don't delete** `public_html/api/` or `public_html/uploads/`.

### Step 7: Test everything

- [ ] https://www.konsolegroup.com/api/health shows `"database":"connected"`
- [ ] The home page shows the hero section (text and image)
- [ ] The blog page lists published posts, and a post opens
- [ ] https://www.konsolegroup.com/admin: sign in with the admin from Step 4
- [ ] Create a post with a cover image, edit it, publish it, delete it
- [ ] Edit the hero text and image
- [ ] Change the password (you're signed out; sign in with the new one)
- [ ] Refresh the browser on `/admin` and on a blog post URL (no 404)

✅ Done.

---

## 5. Updating the live site later

| You changed… | Do this |
|---|---|
| Frontend (`Konsole/`) | `npm run build`, then upload the contents of `Konsole/dist/` to `public_html` (Step 6) |
| PHP API (`php-backend/api/`) | Upload only the changed files into `public_html/api/`. **Never overwrite `config.php`.** |
| Database tables (`api/lib/setup.php`) | Upload, then temporarily set a `setup_key` and open `/api/setup` once: it adds missing tables and columns safely |

Never upload over `public_html/uploads/`: it holds images added through the admin panel.

---

## 6. Running it on your computer

You need PHP 7.4+ and MySQL locally.

**API** (terminal 1):

```bash
cd php-backend
cp api/config.example.php api/config.php
# edit api/config.php: local database details,
#   'allowed_origins' => ['http://localhost:5173'], 'debug' => true
php -S localhost:5000 dev-router.php
# open http://localhost:5000/api/setup once to create the tables and an admin
```

**Frontend** (terminal 2):

```bash
cd Konsole
npm ci
npm run dev        # http://localhost:5173, uses the API at http://localhost:5000
```

---

## 7. API reference

| Method | Path | Access |
|---|---|---|
| GET | `/api/health` | public |
| GET/POST | `/api/setup` | one-time setup (needs `setup_key`) |
| POST | `/api/auth/login` · `/api/auth/logout` | public |
| GET | `/api/auth/me` · `/api/auth/profile` | admin |
| POST | `/api/auth/change-password` | email + current password |
| GET | `/api/blogs?page=&limit=&search=&category=` | public (published posts) |
| GET | `/api/blogs/:slug` | public |
| GET / POST | `/api/admin/blogs` | admin |
| POST | `/api/admin/blogs/upload` (multipart field `image`) | admin |
| GET / PUT / DELETE | `/api/admin/blogs/:id` | admin |
| GET | `/api/hero` | public |
| GET | `/sitemap.xml` | public (generated sitemap) |
| PUT | `/api/hero` (multipart: `title_line_1..4`, `description`, `image`) | admin |

Admin login uses an HttpOnly cookie (`credentials: "include"` in fetch). A bearer token is also returned. Images: PNG, JPG or WebP, up to 5 MB.

More detail on the backend: [php-backend/README.md](php-backend/README.md).

---

## 8. Troubleshooting

| Problem | Fix |
|---|---|
| `/api/health` shows the React page or a 404 | `public_html/api/.htaccess` is missing (it's a hidden file). Re-upload it. |
| `"Server not configured"` | `public_html/api/config.php` doesn't exist (Step 3). |
| `"database":"not connected"` | Check the database name, user and password in `config.php`, and that the user was added to the database with ALL PRIVILEGES. Set `'debug' => true` briefly to see the exact error. |
| 500 error | cPanel > **Errors**, or the `error_log` file in `public_html/api/`. Check the PHP version (7.4+). |
| Image upload fails | `public_html/uploads/blogs` and `uploads/hero` must exist with permissions 755. PNG/JPG/WebP only, max 5 MB. |
| Signed in, but sent back to the login page | Use https. Don't switch between `konsolegroup.com` and `www.konsolegroup.com` while logged in. |
| `/admin` or a blog link shows 404 after refresh | The React `.htaccess` is missing from `public_html` (it comes from `Konsole/dist`). |
| Old content not showing | Data wasn't imported (see Step 4), or images weren't copied into `public_html/uploads/`. |
| "Too many sign-in attempts" | 10 wrong passwords from one IP address within 15 minutes. Wait 15 minutes. |

---

## 9. SEO: how it's set up and what to do after launch

**Already in the code:**
- Every page has its own title, description and canonical URL: `Konsole/src/seo/seo.js` (edit the wording there).
- Each blog post has its own URL `/blogs/<slug>` with its own title, description and Article data for Google.
- Business details for Google (name, address, phone, services, social profiles): JSON-LD in `Konsole/index.html`.
- `https://www.konsolegroup.com/sitemap.xml` is generated by the PHP API and lists every page and published post automatically.
- `robots.txt` blocks `/admin` from search. `/api` stays open, because Google needs it to read blog content.
- `public_html/.htaccess` (from `Konsole/public/.htaccess`) sends `http://` and non-www visitors to `https://www.konsolegroup.com` (one address = no duplicate pages), and adds caching and compression.
- Unknown URLs show a real 404 page (not indexed) instead of redirecting to the home page.

**Writing blog posts** (admin panel > content field): leave a blank line between paragraphs, start a line with `## ` for a heading, `- ` for a bullet, `**bold**` for bold, and `[link text](/services/orm)` for a link. Use a clear title with the search phrase in it, and a 140–160 character description.

**After launch (one-time):**
1. **Google Search Console** (https://search.google.com/search-console): add `https://www.konsolegroup.com`, verify, then submit `sitemap.xml` under *Sitemaps*.
2. **Google Business Profile** (https://business.google.com): claim or create *Konsole Group* with the same address and phone as the website. This drives "agency near me" and Maps results.
3. **Bing Webmaster Tools** (https://www.bing.com/webmasters): import from Search Console.
4. Ask happy clients for Google reviews, and publish a new blog post at least twice a month.

> **If the site is behind Cloudflare** with "Flexible SSL", the https redirect in `.htaccess` can loop. In that case set Cloudflare SSL to "Full", or remove the first redirect block.

---

## 10. Security checklist

- [ ] `config.php` exists only on the server (it's in `.gitignore`)
- [ ] `setup_key` is emptied after the admin is created
- [ ] `debug` is `false` on the live site
- [ ] The site uses https (cPanel > SSL/TLS Status > AutoSSL)
- [ ] `Admin-Panel/insert-admin.js` contains a hard-coded MySQL password: delete the file and change that password anywhere it is used
