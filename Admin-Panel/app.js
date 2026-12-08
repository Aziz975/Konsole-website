import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import env from './config/env.js';
import pool from './config/db.js';
import { apiLimiter } from './middleware/rateLimiters.js';
import { notFound, errorHandler } from './middleware/errorHandler.js';

import authRoutes from './routes/authRoutes.js';
import blogRoutes from './routes/blogRoutes.js';
import adminBlogRoutes from './routes/adminBlogRoutes.js';
import heroRoutes from './routes/hero.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const app = express();

// The API always runs behind a reverse proxy (Nginx/Apache). Without this, every
// visitor shares one rate-limit bucket and req.protocol/secure cookies are wrong.
app.set('trust proxy', 1);

// Security
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

// Serve uploaded images (also under /api/uploads, in case the API is ever mounted at /api).
const uploadsStatic = express.static(path.join(__dirname, 'uploads'));
app.use('/uploads', uploadsStatic);
app.use('/api/uploads', uploadsStatic);

// CORS
app.use(
  cors({
    origin(origin, cb) {
      if (!origin || env.clientOrigins.includes(origin)) {
        return cb(null, true);
      }

      return cb(new Error('Origin not allowed by CORS'));
    },
    credentials: true,
  })
);

app.use(express.json({ limit: '2mb' }));
app.use(cookieParser());

if (!env.isProd) app.use(morgan('dev'));

// Health check
app.get('/api/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', database: 'connected' });
  } catch (err) {
    res.status(503).json({
      status: 'error',
      database: 'not connected',
      ...(env.isProd ? {} : { detail: err.message }),
    });
  }
});

// API rate limiter
app.use('/api', apiLimiter);

// Existing routes
app.use('/api/auth', authRoutes);
app.use('/api/blogs', blogRoutes);
app.use('/api/admin/blogs', adminBlogRoutes);

// Hero route - must be before notFound
app.use('/api/hero', heroRoutes);

// 404 and error handlers MUST REMAIN LAST
app.use(notFound);
app.use(errorHandler);

export default app;
