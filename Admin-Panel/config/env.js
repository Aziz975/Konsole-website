import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

// Always load .env from the project root, no matter which folder the command is run from.
const envPath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../.env');

// The .env file is optional: the same variables can be set as environment variables
// (PM2, systemd, or cPanel "Setup Node.js App"). Values already set in the environment
// win over the .env file.
if (fs.existsSync(envPath)) {
  const loaded = dotenv.config({ path: envPath, quiet: true });
  if (loaded.error) {
    throw new Error(`Could not read ${envPath}: ${loaded.error.message}`);
  }
}

const required = ['DB_HOST', 'DB_USER', 'DB_NAME', 'JWT_SECRET'];
const missing = required.filter((key) => !process.env[key]);
if (missing.length) {
  throw new Error(
    `Missing required settings: ${missing.join(', ')}. ` +
      `Add them to ${envPath} as NAME=value lines, or set them as environment variables.`
  );
}

const isProd = process.env.NODE_ENV === 'production';

if (process.env.JWT_SECRET.length < 32) {
  const msg = 'JWT_SECRET should be at least 32 characters long.';
  if (isProd) throw new Error(msg);
  console.warn(`[warn] ${msg}`);
}

const sameSite = (process.env.COOKIE_SAMESITE || 'lax').toLowerCase();
if (!['lax', 'strict', 'none'].includes(sameSite)) {
  throw new Error('COOKIE_SAMESITE must be one of: lax, strict, none');
}

const env = {
  isProd,
  port: Number(process.env.PORT) || 5000,
  // Listen on localhost only by default; the web server (Nginx/Apache) proxies to it.
  host: process.env.HOST || '127.0.0.1',
  clientOrigins: (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean),
  db: {
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME,
  },
  jwtSecret: process.env.JWT_SECRET,
  sessionHours: Number(process.env.SESSION_HOURS) || 24,
  cookieName: process.env.COOKIE_NAME || 'circulogy_admin_token',
  cookieSameSite: sameSite,
};

export default env;
