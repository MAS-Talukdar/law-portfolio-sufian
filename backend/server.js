
import 'dotenv/config';
import contentRoutes from './routes/contentRoutes.js';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import session from 'express-session';
import connectPgSimple from 'connect-pg-simple';
import rateLimit from 'express-rate-limit';
import caseReviewRoutes from './routes/caseReviewRoutes.js';
import { pool } from './config/db.js';
import authRoutes from './routes/authRoutes.js';
import publicationRoutes from './routes/publicationRoutes.js';
import contactRoutes from './routes/contactRoutes.js';
import writingRoutes from './routes/writingRoutes.js';
import { verifyOrigin } from './middleware/verifyOrigin.js';

const app = express();

const PORT = process.env.PORT || 5000;
const NODE_ENV = process.env.NODE_ENV || 'development';
const IS_PRODUCTION = NODE_ENV === 'production';

const allowedOrigins = (process.env.FRONTEND_URL || '')
  .split(',')
  .map(origin => origin.trim())
  .filter(Boolean);

if (!process.env.SESSION_SECRET ||
    process.env.SESSION_SECRET.length < 32) {
  throw new Error('SESSION_SECRET must contain at least 32 characters.');
}

if (allowedOrigins.length === 0) {
  throw new Error('FRONTEND_URL is missing.');
}

// TRUST PROXY
if (IS_PRODUCTION) {
  app.set('trust proxy', 1);
}

// SECURITY
app.disable('x-powered-by');
app.use(helmet());

app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) {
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

// GENERAL API RATE LIMIT
app.use('/api', rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many requests. Please try again later.'
  }
}));

// SESSION STORE
const PgSession = connectPgSimple(session);

const sessionStore = new PgSession({
  pool,
  tableName: 'user_sessions',
  createTableIfMissing: true,
  pruneSessionInterval: 15
});

// SESSION CONFIGURATION
app.use(session({
  name: 'lexportfolio.sid',
  secret: process.env.SESSION_SECRET,
  store: sessionStore,
  resave: false,
  saveUninitialized: false,
  rolling: true,
  cookie: {
    httpOnly: true,
    secure: IS_PRODUCTION,
    sameSite: IS_PRODUCTION ? 'none' : 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/'
  }
}));

// HEALTH CHECK
app.get('/api/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');

    return res.status(200).json({
      success: true,
      message: 'Legal Portfolio API is running.',
      database: 'connected',
      environment: NODE_ENV,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('Health check error:', error);

    return res.status(503).json({
      success: false,
      message: 'Database connection failed.',
      database: 'disconnected'
    });
  }
});

// AUTHENTICATION ROUTES
app.use('/api/auth', authRoutes);
app.use('/api/content', contentRoutes);
app.use('/api/cases', caseReviewRoutes);
app.use('/api/publications', publicationRoutes);
app.use('/api/contact', contactRoutes);
app.use('/api/writing', writingRoutes);
app.use(verifyOrigin);

// API 404
app.use('/api', (req, res) => {
  res.status(404).json({
    success: false,
    message: 'API endpoint not found.'
  });
});

// GLOBAL ERROR HANDLER
app.use((error, req, res, next) => {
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

// START SERVER
const server = app.listen(PORT, () => {
  console.log('--------------------------------');
  console.log('Legal Portfolio Backend');
  console.log(`Environment: ${NODE_ENV}`);
  console.log(`Port: ${PORT}`);
  console.log('--------------------------------');
});

// GRACEFUL SHUTDOWN
let shuttingDown = false;

async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;

  console.log(`${signal} received. Shutting down...`);

  server.close(async (error) => {
    if (error) {
      console.error('Server shutdown error:', error);
    }

    try {
      await pool.end();
      console.log('Database connections closed.');
      process.exit(0);
    } catch (shutdownError) {
      console.error('Database shutdown error:', shutdownError);
      process.exit(1);
    }
  });

  setTimeout(() => {
    console.error('Forced shutdown.');
    process.exit(1);
  }, 10000).unref();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
