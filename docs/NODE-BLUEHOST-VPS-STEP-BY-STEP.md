# Konsole: Node.js backend on a Bluehost VPS (old setup)

> The current setup is the PHP backend on cPanel: see the main [README](../README.md). Use this only if you run the Node.js backend (`Admin-Panel/`) on a VPS.

This guide takes you from the code in this folder to a working live site. Follow the steps in order.

## How the site is hosted

```
konsolegroup.com       → Shared hosting (cPanel)   → React frontend   (Konsole/)
api.konsolegroup.com   → Bluehost VPS              → Node.js backend  (Admin-Panel/) + MySQL
```

- The **shared hosting cannot run Node.js**, so it only serves the built frontend files.
- The **Bluehost VPS** runs the backend API (Express + MySQL) with PM2, behind Apache.
- The backend **must** be on a subdomain of the same domain (`api.konsolegroup.com`), not an IP or a Bluehost temporary URL. Otherwise browsers such as Safari block the admin login cookie.

## Folder overview

| Folder | What it is | Where it goes |
|---|---|---|
| `Konsole/` | React 19 + Vite frontend (public site and admin panel at `/admin`) | Built `dist/` → shared hosting `public_html` |
| `Admin-Panel/` | Express 5 + MySQL API (auth, blogs, hero section, image uploads) | Bluehost VPS, `/home/<cpuser>/konsole-api` |

## Before you start: values you need

Fill these in first. Every step below uses them.

| Placeholder | Meaning | Value |
|---|---|---|
| `VPS_IP` | Bluehost VPS IP address (Bluehost dashboard > VPS) | |
| `cpuser` | cPanel username on the VPS | |
| `cpuser_konsole` | MySQL database name on the VPS | |
| `cpuser_dbuser` / password | MySQL user on the VPS | |
| Admin email / password | First admin account for `/admin` | |

You also need:
- SSH **root** access to the VPS, and WHM/cPanel on the VPS.
- Access to the domain's DNS: usually the shared hosting's cPanel > **Zone Editor**, or the domain registrar.
- Node.js 20+ on your own computer, to build the frontend.

---

## Step 1: DNS (point `api` to the VPS)

Wherever the domain's DNS is managed, add:

| Type | Name | Value | TTL |
|---|---|---|---|
| A | `api` | `VPS_IP` | default |

Don't touch the existing `@` / `www` records: the frontend stays on the shared hosting.

Check it (it can take a few minutes to a few hours to update):

```bash
ping api.konsolegroup.com      # must show VPS_IP
```

## Step 2: Prepare the VPS (cPanel on the VPS)

1. **Domains** > Create a New Domain > `api.konsolegroup.com`. Keep the default document root.
2. **SSL/TLS Status** > select `api.konsolegroup.com` > **Run AutoSSL**. This only works after Step 1 resolves.
3. **MySQL Databases**:
   - Create database `cpuser_konsole`
   - Create user `cpuser_dbuser` with a strong password
   - Add the user to the database with **ALL PRIVILEGES**
4. **Existing content (optional):** to keep blog posts or hero content from a local or old database, export it (`mysqldump konsole_cms > konsole.sql` or phpMyAdmin > Export), then import `konsole.sql` into `cpuser_konsole` with the VPS's **phpMyAdmin**.

## Step 3: Install Node.js and PM2 (once, as root)

```bash
ssh root@VPS_IP

# AlmaLinux / Rocky / CentOS
curl -fsSL https://rpm.nodesource.com/setup_22.x | bash -
dnf install -y nodejs            # older systems: yum install -y nodejs

# (Ubuntu/Debian instead: curl -fsSL https://deb.nodesource.com/setup_22.x | bash - && apt install -y nodejs)

node -v                          # v22.x
npm install -g pm2
```

## Step 4: Upload and start the backend (on the VPS)

### 4.1 Upload

Upload the `Admin-Panel/` folder to **`/home/cpuser/konsole-api`** with SFTP, `scp`, or cPanel File Manager (zip, upload, extract).

| Upload | Do NOT upload |
|---|---|
| All source files, `package.json`, `package-lock.json` | `node_modules/` (installed on the server) |
| `uploads/` (existing blog/hero images) | your local `.env` (create a new one on the server) |
| `.env.example`, `ecosystem.config.cjs`, `start.cjs` | `insert-admin.js` (contains a hard-coded password) |

Example from your computer:

```bash
cd Admin-Panel
rsync -av --exclude node_modules --exclude .env --exclude insert-admin.js --exclude .git \
  ./ root@VPS_IP:/home/cpuser/konsole-api/
ssh root@VPS_IP "chown -R cpuser:cpuser /home/cpuser/konsole-api"
```

### 4.2 Install and configure

```bash
ssh root@VPS_IP
su - cpuser
cd ~/konsole-api

npm ci --omit=dev
cp .env.example .env
nano .env
```

Set these values in `.env`:

```env
NODE_ENV=production
CLIENT_ORIGIN=https://konsolegroup.com,https://www.konsolegroup.com

DB_HOST=localhost
DB_PORT=3306
DB_USER=cpuser_dbuser
DB_PASSWORD=your-db-password
DB_NAME=cpuser_konsole

JWT_SECRET=paste-generated-secret-here
SESSION_HOURS=24
COOKIE_NAME=circulogy_admin_token
COOKIE_SAMESITE=lax

ADMIN_NAME=Admin
ADMIN_EMAIL=admin@konsolegroup.com
ADMIN_PASSWORD=a-strong-temporary-password
```

Generate `JWT_SECRET` with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

`CLIENT_ORIGIN` must exactly match the site address: `https://`, both with and without `www`, no trailing slash.

### 4.3 Create tables and admin, then start

```bash
npm run db:init        # creates admins, blogs, hero_sections (safe to re-run)
npm run seed           # creates the admin from ADMIN_EMAIL / ADMIN_PASSWORD

pm2 start ecosystem.config.cjs
pm2 save

curl http://127.0.0.1:5000/api/health
# expected: {"status":"ok","database":"connected"}
```

### 4.4 Start automatically after a reboot

```bash
pm2 startup
# It prints a command beginning with "sudo env PATH=...". Copy it, then run it as root:
exit                    # back to root
<paste the printed command here>
```

## Step 5: Connect `api.konsolegroup.com` to the backend (as root)

The API listens only on `127.0.0.1:5000`. Apache must forward the subdomain to it. On cPanel servers, use the userdata include files so cPanel updates don't wipe the config:

```bash
U=cpuser
D=api.konsolegroup.com

for T in std ssl; do
  mkdir -p /etc/apache2/conf.d/userdata/$T/2_4/$U/$D
  cat > /etc/apache2/conf.d/userdata/$T/2_4/$U/$D/proxy.conf <<'CONF'
ProxyPreserveHost On
# keep SSL certificate renewals working
ProxyPass /.well-known !
ProxyPass / http://127.0.0.1:5000/
ProxyPassReverse / http://127.0.0.1:5000/
CONF
done
echo 'RequestHeader set X-Forwarded-Proto "https"' >> /etc/apache2/conf.d/userdata/ssl/2_4/$U/$D/proxy.conf

/scripts/rebuildhttpdconf
/scripts/restartsrv_httpd
```

Check from your own computer's browser:

**https://api.konsolegroup.com/api/health** → `{"status":"ok","database":"connected"}`

Don't continue until this works.

## Step 6: Build and upload the frontend (shared hosting)

On your computer:

```bash
cd Konsole
npm ci

# Tell the frontend where the API is (no /api at the end):
echo "VITE_API_URL=https://api.konsolegroup.com" > .env.production

npm run build
```

Upload the **contents** of `Konsole/dist/` (not the `dist` folder itself) into **`public_html`** on the shared hosting, replacing the old files.

Keep the existing `.htaccess` in `public_html`: it lets page refreshes on routes like `/admin` or `/blog/...` work. If there isn't one, create `public_html/.htaccess`:

```apache
<IfModule mod_rewrite.c>
  RewriteEngine On
  RewriteBase /
  RewriteRule ^index\.html$ - [L]
  RewriteCond %{REQUEST_FILENAME} !-f
  RewriteCond %{REQUEST_FILENAME} !-d
  RewriteRule . /index.html [L]
</IfModule>
```

The API address is built into the frontend at build time. **If the API URL changes, rebuild and re-upload.**

## Step 7: Check that everything works

- [ ] `https://api.konsolegroup.com/api/health` shows `"database":"connected"`
- [ ] Home page loads, and the hero text and image come from the database
- [ ] Blog page lists published posts, and a single post opens
- [ ] `https://www.konsolegroup.com/admin`: sign in with the seeded admin
- [ ] Create, edit and delete a blog post, including an image upload
- [ ] Edit the hero section (text and image)
- [ ] Change the admin password (this signs you out; sign in with the new one)
- [ ] Browser console (F12) shows **no CORS or mixed-content errors**
- [ ] Reboot test (optional): `reboot` the VPS, then the API comes back on its own

---

## Updating the site later

**Backend change:**

```bash
# from your computer
cd Admin-Panel
rsync -av --exclude node_modules --exclude .env --exclude uploads --exclude insert-admin.js --exclude .git \
  ./ root@VPS_IP:/home/cpuser/konsole-api/
ssh root@VPS_IP "chown -R cpuser:cpuser /home/cpuser/konsole-api"

# on the VPS as cpuser
cd ~/konsole-api
npm ci --omit=dev            # only needed if package.json changed
npm run db:init              # only needed if sql/schema.sql changed
pm2 restart konsole-api
```

The `--exclude uploads` keeps images uploaded on the live site from being overwritten.

**Frontend change:** `npm run build` in `Konsole/`, then upload the contents of `dist/` to `public_html` again.

## Useful commands (VPS, as cpuser)

```bash
pm2 status                    # is the API running?
pm2 logs konsole-api          # live logs and errors
pm2 restart konsole-api       # after editing .env or uploading code
pm2 stop konsole-api
```

## Troubleshooting

| Symptom | Cause / fix |
|---|---|
| Browser console: **CORS error** | `CLIENT_ORIGIN` in `.env` doesn't exactly match the site address. Include both `https://konsolegroup.com` and `https://www.konsolegroup.com`, then `pm2 restart konsole-api`. |
| `/api/health` → `"database":"not connected"` | Wrong `DB_*` values. Names on cPanel carry the `cpuser_` prefix. Check the user was added to the database with all privileges. |
| `api.konsolegroup.com` → 503 / Service Unavailable | API not running: `pm2 status`, `pm2 logs konsole-api`. |
| `api.konsolegroup.com` shows a cPanel default page | Step 5 not applied: rerun `rebuildhttpdconf` and `restartsrv_httpd`, and check the `cpuser` and domain in the paths. |
| SSL warning on `api.konsolegroup.com` | AutoSSL ran before DNS pointed to the VPS. Rerun AutoSSL (Step 2.2). |
| Login works, then you're immediately logged out | The site or API isn't on https, or the API isn't on a subdomain of the same domain. |
| Frontend still calls `localhost:5000` | `.env.production` was missing when building. Recreate it, rebuild, re-upload `dist/`. |
| Images missing | `uploads/` wasn't copied to `~/konsole-api/uploads`. |
| `/admin` or `/blog/...` → 404 on refresh | Missing `.htaccess` in `public_html` (see Step 6). |
| `npm run seed` says admin already exists | Fine: the admin is already there. Sign in, or change `ADMIN_EMAIL` to create another. |

## API reference (quick)

| Method | Path | Auth |
|---|---|---|
| GET | `/api/health` | public |
| POST | `/api/auth/login`, `/api/auth/logout` | public |
| GET | `/api/auth/me` | admin |
| POST | `/api/auth/change-password` | email + current password |
| GET | `/api/blogs`, `/api/blogs/:slug` | public (published only) |
| GET/POST | `/api/admin/blogs` | admin |
| GET/PUT/DELETE | `/api/admin/blogs/:id` | admin |
| POST | `/api/admin/blogs/upload` | admin (image upload) |
| GET | `/api/hero` | public |
| PUT | `/api/hero` | admin |
| GET | `/uploads/...` and `/api/uploads/...` | public (images) |

More backend detail: [Admin-Panel/README.md](../Admin-Panel/README.md). If the VPS has no cPanel, see [Plain VPS without cPanel](#plain-vps-without-cpanel) below.

## Notes for the developer

- **Recent changes:** `bcrypt` was replaced with `bcryptjs`, so the server needs no compiled modules. The PM2 entry point is `start.cjs`, used by `ecosystem.config.cjs`. The API listens on `127.0.0.1:5000` by default (override with `HOST` / `PORT`). `PUT /api/hero` now requires an admin login. `/api/health` also reports the database connection.
- **Never commit `.env`.**
- **Leaked password:** `Admin-Panel/insert-admin.js` contains a hard-coded MySQL password and is in the Git history. Delete the file and change that password anywhere it is used.

## Plain VPS without cPanel

Do Steps 1, 3, 4 and 6 as above. In Step 4, upload to e.g. `/opt/konsole-api` instead of `/home/cpuser/konsole-api`. Install MySQL (`dnf install mysql-server`, or `apt install mysql-server`) and create the database and user with SQL. Instead of step 5, use Nginx and Certbot:

```nginx
# /etc/nginx/conf.d/api.konsolegroup.com.conf
server {
  server_name api.konsolegroup.com;
  client_max_body_size 10M;
  location / {
    proxy_pass http://127.0.0.1:5000;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
  }
}
```

Then run `certbot --nginx -d api.konsolegroup.com` for the SSL certificate.
