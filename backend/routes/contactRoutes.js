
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

function clean(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function validEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

// PUBLIC: submit contact message
router.post('/', contactLimiter, async (req, res) => {
  try {
    const name = clean(req.body?.name);
    const email = clean(req.body?.email).toLowerCase();
    const subject = clean(req.body?.subject);
    const message = clean(req.body?.message);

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

    if (email.length > 255 || !validEmail(email)) {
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
        (sender_name, sender_email, subject, message)
       VALUES ($1, $2, $3, $4)
       RETURNING id, created_at`,
      [name, email, subject || null, message]
    );

    res.status(201).json({
      success: true,
      message: 'Your message has been submitted successfully.',
      submission: result.rows[0]
    });
  } catch (error) {
    console.error('Contact submission:', error);
    res.status(500).json({
      success: false,
      message: 'Unable to submit your message. Please try again later.'
    });
  }
});

// All following routes require Admin
router.use(requireAdmin);

// ADMIN: all messages
router.get('/admin/all', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id,
              sender_name AS name,
              sender_email AS email,
              subject,
              message,
              status,
              (status = 'read') AS is_read,
              admin_note,
              read_at,
              created_at
       FROM contact_messages
       ORDER BY
         CASE status
           WHEN 'unread' THEN 0
           WHEN 'read' THEN 1
           ELSE 2
         END,
         created_at DESC,
         id DESC`
    );

    res.json({
      success: true,
      messages: result.rows
    });
  } catch (error) {
    console.error('Admin messages:', error);
    res.status(500).json({
      success: false,
      message: 'Unable to retrieve messages.'
    });
  }
});

// ADMIN: unread count
router.get('/admin/unread-count', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT COUNT(*)::INTEGER AS unread_count
       FROM contact_messages
       WHERE status = 'unread'`
    );

    res.json({
      success: true,
      unread_count: result.rows[0].unread_count
    });
  } catch (error) {
    console.error('Unread count:', error);
    res.status(500).json({
      success: false,
      message: 'Unable to retrieve unread message count.'
    });
  }
});

// ADMIN: mark read/unread
router.patch('/admin/:id/read', async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { is_read } = req.body || {};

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

    const status = is_read ? 'read' : 'unread';

    const result = await pool.query(
      `UPDATE contact_messages
       SET status = $1,
           read_at = CASE
             WHEN $1 = 'read' THEN COALESCE(read_at, NOW())
             ELSE NULL
           END
       WHERE id = $2
       RETURNING id, status, read_at`,
      [status, id]
    );

    if (!result.rowCount) {
      return res.status(404).json({
        success: false,
        message: 'Message not found.'
      });
    }

    res.json({
      success: true,
      message: is_read ? 'Message marked as read.' : 'Message marked as unread.',
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Update message status:', error);
    res.status(500).json({
      success: false,
      message: 'Unable to update message status.'
    });
  }
});

// ADMIN: archive message
router.patch('/admin/:id/archive', async (req, res) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isSafeInteger(id) || id <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Invalid message ID.'
      });
    }

    const result = await pool.query(
      `UPDATE contact_messages
       SET status = 'archived'
       WHERE id = $1
       RETURNING id, status`,
      [id]
    );

    if (!result.rowCount) {
      return res.status(404).json({
        success: false,
        message: 'Message not found.'
      });
    }

    res.json({
      success: true,
      message: 'Message archived.',
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Archive message:', error);
    res.status(500).json({
      success: false,
      message: 'Unable to archive message.'
    });
  }
});

// ADMIN: delete message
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

    if (!result.rowCount) {
      return res.status(404).json({
        success: false,
        message: 'Message not found.'
      });
    }

    res.json({
      success: true,
      message: 'Message deleted successfully.'
    });
  } catch (error) {
    console.error('Delete message:', error);
    res.status(500).json({
      success: false,
      message: 'Unable to delete message.'
    });
  }
});

export default router;
