
import express from 'express';
import rateLimit from 'express-rate-limit';
import { pool } from '../config/db.js';
import { requireAdmin } from '../middleware/requireAdmin.js';

const router = express.Router();

const contactLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many messages submitted. Please try again later.'
  }
});

function cleanText(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

// PUBLIC: Submit a contact message
router.post('/', contactLimiter, async (req, res) => {
  try {
    const name = cleanText(req.body?.name);
    const email = cleanText(req.body?.email).toLowerCase();
    const subject = cleanText(req.body?.subject);
    const message = cleanText(req.body?.message);

    if (!name || !email || !message) {
      return res.status(400).json({
        success: false,
        message: 'Name, email and message are required.'
      });
    }

    if (name.length > 150) {
      return res.status(400).json({
        success: false,
        message: 'Name must not exceed 150 characters.'
      });
    }

    if (email.length > 255 || !isValidEmail(email)) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid email address.'
      });
    }

    if (subject.length > 255) {
      return res.status(400).json({
        success: false,
        message: 'Subject must not exceed 255 characters.'
      });
    }

    if (message.length < 10 || message.length > 5000) {
      return res.status(400).json({
        success: false,
        message: 'Message must contain between 10 and 5000 characters.'
      });
    }

    const result = await pool.query(
      `INSERT INTO contact_messages
        (name, email, subject, message)
       VALUES ($1, $2, $3, $4)
       RETURNING id, created_at`,
      [
        name,
        email,
        subject || null,
        message
      ]
    );

    return res.status(201).json({
      success: true,
      message: 'Your message has been submitted successfully.',
      submission: result.rows[0]
    });

  } catch (error) {
    console.error('Contact submission error:', error);

    return res.status(500).json({
      success: false,
      message: 'Unable to submit your message. Please try again later.'
    });
  }
});

// All routes below this point require Admin authentication.
router.use(requireAdmin);

// ADMIN: Retrieve all messages
router.get('/admin/all', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
        id,
        name,
        email,
        subject,
        message,
        is_read,
        created_at
       FROM contact_messages
       ORDER BY
        is_read ASC,
        created_at DESC,
        id DESC`
    );

    return res.json({
      success: true,
      messages: result.rows
    });

  } catch (error) {
    console.error('Admin message retrieval error:', error);

    return res.status(500).json({
      success: false,
      message: 'Unable to retrieve messages.'
    });
  }
});

// ADMIN: Unread message count
router.get('/admin/unread-count', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT COUNT(*)::INTEGER AS unread_count
       FROM contact_messages
       WHERE is_read = FALSE`
    );

    return res.json({
      success: true,
      unread_count: result.rows[0].unread_count
    });

  } catch (error) {
    console.error('Unread count error:', error);

    return res.status(500).json({
      success: false,
      message: 'Unable to retrieve unread message count.'
    });
  }
});

// ADMIN: Mark message as read or unread
router.patch('/admin/:id/read', async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { is_read } = req.body ?? {};

    if (!Number.isSafeInteger(id) || id <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Invalid message ID.'
      });
    }

    if (typeof is_read !== 'boolean') {
      return res.status(400).json({
        success: false,
        message: 'is_read must be true or false.'
      });
    }

    const result = await pool.query(
      `UPDATE contact_messages
       SET is_read = $1
       WHERE id = $2
       RETURNING id, is_read`,
      [is_read, id]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({
        success: false,
        message: 'Message not found.'
      });
    }

    return res.json({
      success: true,
      message: is_read
        ? 'Message marked as read.'
        : 'Message marked as unread.',
      data: result.rows[0]
    });

  } catch (error) {
    console.error('Message status update error:', error);

    return res.status(500).json({
      success: false,
      message: 'Unable to update message status.'
    });
  }
});

// ADMIN: Delete a message
router.delete('/admin/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isSafeInteger(id) || id <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Invalid message ID.'
      });
    }

    const result = await pool.query(
      `DELETE FROM contact_messages
       WHERE id = $1
       RETURNING id`,
      [id]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({
        success: false,
        message: 'Message not found.'
      });
    }

    return res.json({
      success: true,
      message: 'Message deleted successfully.'
    });

  } catch (error) {
    console.error('Message deletion error:', error);

    return res.status(500).json({
      success: false,
      message: 'Unable to delete message.'
    });
  }
});

export default router;
