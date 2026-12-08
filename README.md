# Konsole deployment

> **Recommended: PHP backend on the same cPanel as the website. No VPS or Node.js needed.**
> Follow **[php-backend/README.md](php-backend/README.md)**.
>
> The rest of this file and [DEPLOY-BLUEHOST-VPS.md](DEPLOY-BLUEHOST-VPS.md) describe the older Node.js backend (`Admin-Panel/`) on a VPS. If you use it, set `VITE_API_URL=https://api.konsolegroup.com` in `Konsole/.env.production` before building.

The frontend is a Vite/React static site for cPanel. The Express/MySQL API runs separately on the Blurhost VPS at `https://api.konsolegroup.com`.

## 1. Configure DNS and HTTPS

- Point `api.konsolegroup.com` to the VPS public IPv4 address.
- Point `www.konsolegroup.com` to the cPanel website using the DNS values provided by cPanel.
- Enable HTTPS for both hostnames. Redirect `konsolegroup.com` to `www.konsolegroup.com` if the root domain is also used.

## 2. Deploy the API and database to the VPS

Use Ubuntu/Debian with Node.js 20 or newer, MySQL, and Nginx. Keep MySQL bound to localhost; do not expose port 3306 publicly.

1. Copy `Admin-Panel` to a persistent location on the VPS, such as `/opt/konsole-api`. Do not copy `node_modules` or a local `.env`.
2. Create a MySQL database and a dedicated user with access only to that database. The user must be allowed to create tables; `npm run db:init` creates the database if permissions allow it.
3. In `Admin-Panel`, copy `.env.example` to `.env` and set the real database credentials, a unique admin email/password, and a random `JWT_SECRET` of at least 32 characters. Keep `.env` private and out of version control. Set:

   ```dotenv
   NODE_ENV=production
   PORT=5000
   CLIENT_ORIGIN=https://www.konsolegroup.com
   COOKIE_SAMESITE=lax
   ```

4. Install and initialize:

   ```sh
   npm ci
   npm run db:init
   npm run seed
   ```

5. Run the API under a process manager such as systemd or PM2, bound to port 5000 on localhost. Configure Nginx for `api.konsolegroup.com` to reverse-proxy to `http://127.0.0.1:5000`, preserving the `Host` and forwarding `X-Forwarded-For` and `X-Forwarded-Proto`. Issue a TLS certificate for the API hostname.

   The API health check is `https://api.konsolegroup.com/api/health`.

The API stores uploaded images in `Admin-Panel/uploads`. Keep this directory persistent and writable by the API process when updating the backend; it is intentionally excluded from Git.

## 3. Build and upload the frontend to cPanel

From the `Konsole` directory, build the production bundle:

```sh
npm ci
npm run build
```

`Konsole/.env.production` sets the public API origin to `https://api.konsolegroup.com`. This is a public URL, not a secret. Upload the **contents** of `Konsole/dist` to the cPanel document root for `www.konsolegroup.com` (usually `public_html`). Include the `.htaccess` file; it routes React Router paths such as `/admin` to `index.html`.

After deployment, verify the home page and a nested route, then open `/api/health` on the API hostname. Test blog loading, admin login, image uploads, and hero editing. The admin credentials are the values configured in the VPS `.env`; do not share them in chat.
