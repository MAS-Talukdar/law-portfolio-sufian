
import express from 'express';
import bcrypt from 'bcrypt';
import rateLimit from 'express-rate-limit';

import { pool } from '../config/db.js';
import { requireAdmin } from '../middleware/requireAdmin.js';

const router = express.Router();

const COOKIE_NAME = 'lexportfolio.sid';

const isProduction = process.env.NODE_ENV === 'production';

const cookieOptions = {
  httpOnly: true,
  secure: isProduction,
  sameSite: isProduction ? 'none' : 'lax',
  path: '/'
};

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many login attempts. Please try again later.'
  }
});

// POST /api/auth/login
router.post('/login', loginLimiter, async (req, res) => {
  try {
    const rawEmail = req.body?.email;
    const password = req.body?.password;

    if (typeof rawEmail !== 'string' || typeof password !== 'string') {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required.'
      });
    }

    const email = rawEmail.trim().toLowerCase();

    if (
      !email ||
      email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      !password ||
      Buffer.byteLength(password, 'utf8') > 72
    ) {
      return res.status(400).json({
        success: false,
        message: 'Invalid email or password format.'
      });
    }

    const result = await pool.query(
      `SELECT id, email, password_hash, active
       FROM admin_users
       WHERE email = $1
       LIMIT 1`,
      [email]
    );

    const admin = result.rows[0];

    if (!admin || !admin.active) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.'
      });
    }

    const passwordMatches = await bcrypt.compare(
      password,
      admin.password_hash
    );

    if (!passwordMatches) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.'
      });
    }

    // Regenerate session to prevent session fixation.
    req.session.regenerate(async (sessionError) => {
      if (sessionError) {
        console.error('Session regeneration error:', sessionError);

        return res.status(500).json({
          success: false,
          message: 'Unable to establish an admin session.'
        });
      }

      try {
        req.session.adminId = admin.id;

        await new Promise((resolve, reject) => {
          req.session.save((error) => {
            if (error) reject(error);
            else resolve();
          });
        });

        await pool.query(
          `UPDATE admin_users
           SET last_login = NOW()
           WHERE id = $1`,
          [admin.id]
        );

        return res.status(200).json({
          success: true,
          message: 'Login successful.',
          admin: {
            id: admin.id,
            email: admin.email
          }
        });
      } catch (error) {
        console.error('Login session save error:', error);

        req.session.destroy(() => {});

        return res.status(500).json({
          success: false,
          message: 'Unable to complete login.'
        });
      }
    });
  } catch (error) {
    console.error('Admin login error:', error);

    return res.status(500).json({
      success: false,
      message: 'Authentication service error.'
    });
  }
});

// GET /api/auth/me
router.get('/me', requireAdmin, (req, res) => {
  return res.status(200).json({
    success: true,
    admin: {
      id: req.admin.id,
      email: req.admin.email
    }
  });
});

// POST /api/auth/logout
router.post('/logout', (req, res) => {
  if (!req.session) {
    res.clearCookie(COOKIE_NAME, cookieOptions);

    return res.status(200).json({
      success: true,
      message: 'Logged out successfully.'
    });
  }

  req.session.destroy((error) => {
    if (error) {
      console.error('Logout session error:', error);

      return res.status(500).json({
        success: false,
        message: 'Unable to complete logout.'
      });
    }

    res.clearCookie(COOKIE_NAME, cookieOptions);

    return res.status(200).json({
      success: true,
      message: 'Logged out successfully.'
    });
  });
});

export default router;
