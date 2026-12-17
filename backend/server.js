
import 'dotenv/config';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import session from 'express-session';
import connectPgSimple from 'connect-pg-simple';
import rateLimit from 'express-rate-limit';

import { pool } from './config/db.js';
import { verifyOrigin } from './middleware/verifyOrigin.js';

import authRoutes from './routes/authRoutes.js';
import contentRoutes from './routes/contentRoutes.js';
import caseReviewRoutes from './routes/caseReviewRoutes.js';
import publicationRoutes from './routes/publicationRoutes.js';
import contactRoutes from './routes/contactRoutes.js';
import writingRoutes from './routes/writingRoutes.js';
import analyticsRoutes from './routes/analyticsRoutes.js';

const app = express();
const PORT = Number(process.env.PORT || 5000);
const isProduction = process.env.NODE_ENV === 'production';

const allowedOrigins = (process.env.FRONTEND_URL || '')
  .split(',')
  .map(origin => origin.trim().replace(/\/+$/, ''))
  .filter(Boolean);

if (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32) {
  throw new Error('SESSION_SECRET must contain at least 32 characters.');
}

if (!allowedOrigins.length) {
  throw new Error('FRONTEND_URL is missing.');
}

if (isProduction) {
  app.set('trust proxy', 1);
}

app.disable('x-powered-by');

app.use(helmet());

app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin.replace(/\/+$/, ''))) {
      return callback(null, true);
    }

    return callback(new Error('Origin is not allowed by CORS.'));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

app.use('/api', rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: 'draft-8',
  legacyHeaders: false
}));

const PgSession = connectPgSimple(session);

const sessionStore = new PgSession({
  pool,
  tableName: 'user_sessions',
  createTableIfMissing: true,
  pruneSessionInterval: 15
});

app.use(session({
  name: 'lexportfolio.sid',
  secret: process.env.SESSION_SECRET,
  store: sessionStore,
  resave: false,
  saveUninitialized: false,
  rolling: true,
  cookie: {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? 'none' : 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/'
  }
}));

// IMPORTANT: Origin protection must run before API routes.
app.use('/api', verifyOrigin);

app.get('/api/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');

    return res.json({
      success: true,
      database: 'connected',
      environment: process.env.NODE_ENV || 'development',
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('Health check error:', error);

    return res.status(503).json({
      success: false,
      database: 'disconnected'
    });
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/content', contentRoutes);
app.use('/api/cases', caseReviewRoutes);
app.use('/api/publications', publicationRoutes);
app.use('/api/contact', contactRoutes);
app.use('/api/writing', writingRoutes);
app.use('/api/analytics', analyticsRoutes);

app.use('/api', (_req, res) => {
  res.status(404).json({
    success: false,
    message: 'API endpoint not found.'
  });
});

app.use((error, _req, res, next) => {
  console.error('Server error:', error);

  if (res.headersSent) {
    return next(error);
  }

  if (error.message === 'Origin is not allowed by CORS.') {
    return res.status(403).json({
      success: false,
      message: 'This origin is not permitted.'
    });
  }

  return res.status(500).json({
    success: false,
    message: 'An unexpected server error occurred.'
  });
});

const server = app.listen(PORT, () => {
  console.log(`Legal Portfolio API listening on port ${PORT}`);
});

let shuttingDown = false;

async function shutdown(signal) {
  if (shuttingDown) return;

  shuttingDown = true;
  console.log(`${signal} received. Shutting down...`);

  server.close(async error => {
    if (error) console.error(error);

    try {
      await pool.end();
      process.exit(0);
    } catch (closeError) {
      console.error(closeError);
      process.exit(1);
    }
  });
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
