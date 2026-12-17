
import express from 'express';
import { pool } from '../config/db.js';
import { requireAdmin } from '../middleware/requireAdmin.js';

const router = express.Router();

const ALLOWED_FIELDS = [
  'title',
  'type',
  'description',
  'content',
  'external_url',
  'pdf_url',
  'featured'
];

const VALID_STATUSES = ['draft', 'published', 'archived'];

function isValidUrl(value) {
  if (!value) return true;

  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol);
  } catch {
    return false;
  }
}

function validateArticle(data, partial = false) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return 'Invalid article data.';
  }

  if (!partial && (!data.title || typeof data.title !== 'string' || !data.title.trim())) {
    return 'Article title is required.';
  }

  if (
    data.title !== undefined &&
    (typeof data.title !== 'string' || !data.title.trim() || data.title.length > 300)
  ) {
    return 'Title must be between 1 and 300 characters.';
  }

  if (
    data.type !== undefined &&
    (typeof data.type !== 'string' || !data.type.trim() || data.type.length > 80)
  ) {
    return 'Invalid article type.';
  }

  for (const field of ['description', 'content']) {
    if (data[field] !== undefined && typeof data[field] !== 'string') {
      return `Invalid ${field}.`;
    }
  }

  for (const field of ['external_url', 'pdf_url']) {
    if (data[field] !== undefined && !isValidUrl(data[field])) {
      return `Invalid ${field}. Only HTTP and HTTPS URLs are allowed.`;
    }
  }

  if (data.featured !== undefined && typeof data.featured !== 'boolean') {
    return 'Featured must be true or false.';
  }

  return null;
}

function getEditableFields(body) {
  const fields = {};

  for (const field of ALLOWED_FIELDS) {
    if (Object.prototype.hasOwnProperty.call(body, field)) {
      fields[field] = body[field];
    }
  }

  return fields;
}

// PUBLIC: Published articles only
router.get('/', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
        id,
        title,
        type,
        description,
        content,
        external_url,
        pdf_url,
        featured,
        published_at,
        created_at
       FROM writing_articles
       WHERE status = 'published'
       ORDER BY featured DESC, published_at DESC NULLS LAST, id DESC`
    );

    return res.json({
      success: true,
      articles: result.rows
    });
  } catch (error) {
    console.error('Public writing retrieval error:', error);

    return res.status(500).json({
      success: false,
      message: 'Unable to retrieve writing articles.'
    });
  }
});

// ADMIN: All articles
router.get('/admin/all', requireAdmin, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT *
       FROM writing_articles
       ORDER BY updated_at DESC, id DESC`
    );

    return res.json({
      success: true,
      articles: result.rows
    });
  } catch (error) {
    console.error('Admin writing retrieval error:', error);

    return res.status(500).json({
      success: false,
      message: 'Unable to retrieve articles.'
    });
  }
});

// ADMIN: Create article
router.post('/', requireAdmin, async (req, res) => {
  try {
    const validationError = validateArticle(req.body);

    if (validationError) {
      return res.status(400).json({
        success: false,
        message: validationError
      });
    }

    const fields = getEditableFields(req.body);
    const columns = Object.keys(fields);

    if (!columns.includes('title')) {
      return res.status(400).json({
        success: false,
        message: 'Article title is required.'
      });
    }

    const values = columns.map(column => fields[column]);
    const placeholders = columns.map((_, index) => `$${index + 1}`);

    const result = await pool.query(
      `INSERT INTO writing_articles (${columns.join(', ')})
       VALUES (${placeholders.join(', ')})
       RETURNING *`,
      values
    );

    return res.status(201).json({
      success: true,
      message: 'Article created successfully as draft.',
      article: result.rows[0]
    });
  } catch (error) {
    console.error('Writing article creation error:', error);

    return res.status(500).json({
      success: false,
      message: 'Unable to create article.'
    });
  }
});

// ADMIN: Update article
router.patch('/:id', requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isSafeInteger(id) || id <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Invalid article ID.'
      });
    }

    const validationError = validateArticle(req.body, true);

    if (validationError) {
      return res.status(400).json({
        success: false,
        message: validationError
      });
    }

    const fields = getEditableFields(req.body);
    const columns = Object.keys(fields);

    if (columns.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No valid fields provided.'
      });
    }

    const values = columns.map(column => fields[column]);
    const assignments = columns.map(
      (column, index) => `${column} = $${index + 1}`
    );

    values.push(id);

    const result = await pool.query(
      `UPDATE writing_articles
       SET ${assignments.join(', ')},
           updated_at = NOW()
       WHERE id = $${values.length}
       RETURNING *`,
      values
    );

    if (result.rowCount === 0) {
      return res.status(404).json({
        success: false,
        message: 'Article not found.'
      });
    }

    return res.json({
      success: true,
      message: 'Article updated successfully.',
      article: result.rows[0]
    });
  } catch (error) {
    console.error('Writing article update error:', error);

    return res.status(500).json({
      success: false,
      message: 'Unable to update article.'
    });
  }
});

// ADMIN: Change article status
router.patch('/:id/status', requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { status } = req.body ?? {};

    if (!Number.isSafeInteger(id) || id <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Invalid article ID.'
      });
    }

    if (!VALID_STATUSES.includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Status must be draft, published or archived.'
      });
    }

    const result = await pool.query(
      `UPDATE writing_articles
       SET status = $1,
           published_at = CASE
             WHEN $1 = 'published'
               THEN COALESCE(published_at, NOW())
             ELSE NULL
           END,
           updated_at = NOW()
       WHERE id = $2
       RETURNING *`,
      [status, id]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({
        success: false,
        message: 'Article not found.'
      });
    }

    return res.json({
      success: true,
      message: `Article status changed to ${status}.`,
      article: result.rows[0]
    });
  } catch (error) {
    console.error('Writing status update error:', error);

    return res.status(500).json({
      success: false,
      message: 'Unable to update article status.'
    });
  }
});

// PUBLIC: Single published article
router.get('/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isSafeInteger(id) || id <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Invalid article ID.'
      });
    }

    const result = await pool.query(
      `SELECT
        id,
        title,
        type,
        description,
        content,
        external_url,
        pdf_url,
        featured,
        published_at,
        created_at
       FROM writing_articles
       WHERE id = $1 AND status = 'published'
       LIMIT 1`,
      [id]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({
        success: false,
        message: 'Published article not found.'
      });
    }

    return res.json({
      success: true,
      article: result.rows[0]
    });
  } catch (error) {
    console.error('Single writing retrieval error:', error);

    return res.status(500).json({
      success: false,
      message: 'Unable to retrieve article.'
    });
  }
});

export default router;
