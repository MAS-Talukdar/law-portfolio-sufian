
import express from 'express';
import { pool } from '../config/db.js';
import { requireAdmin } from '../middleware/requireAdmin.js';

const router = express.Router();

const FIELDS = [
  'title',
  'category',
  'excerpt',
  'body',
  'cover_image_url',
  'tags'
];

const STATUSES = ['draft', 'published', 'archived'];

function validId(id) {
  return /^\d+$/.test(String(id));
}

function makeSlug(value) {
  return String(value || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 220);
}

function getFields(body) {
  return FIELDS.filter(field =>
    Object.prototype.hasOwnProperty.call(body, field)
  );
}

function validateBody(body, partial = false) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return 'Invalid article data.';
  }

  if (
    !partial &&
    (typeof body.title !== 'string' || !body.title.trim())
  ) {
    return 'Article title is required.';
  }

  if (
    body.title !== undefined &&
    (typeof body.title !== 'string' || !body.title.trim())
  ) {
    return 'Article title cannot be empty.';
  }

  for (const field of [
    'category',
    'excerpt',
    'body',
    'cover_image_url'
  ]) {
    if (
      body[field] !== undefined &&
      body[field] !== null &&
      typeof body[field] !== 'string'
    ) {
      return `Invalid ${field}.`;
    }
  }

  if (
    body.tags !== undefined &&
    (!Array.isArray(body.tags) ||
      !body.tags.every(tag => typeof tag === 'string'))
  ) {
    return 'Tags must be an array of strings.';
  }

  if (body.cover_image_url) {
    try {
      const url = new URL(body.cover_image_url);

      if (!['http:', 'https:'].includes(url.protocol)) {
        return 'Cover image URL must use HTTP or HTTPS.';
      }
    } catch {
      return 'Invalid cover image URL.';
    }
  }

  return null;
}

// PUBLIC: published articles
router.get('/', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, slug, title, category, excerpt,
              cover_image_url, tags, published_at, created_at
       FROM writing_articles
       WHERE status = 'published'
       ORDER BY published_at DESC NULLS LAST, id DESC`
    );

    res.json({
      success: true,
      articles: result.rows
    });
  } catch (error) {
    console.error('Public writing list:', error);
    res.status(500).json({
      success: false,
      message: 'Unable to retrieve writing articles.'
    });
  }
});

// ADMIN: all articles
router.get('/admin/all', requireAdmin, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT *
       FROM writing_articles
       ORDER BY updated_at DESC, id DESC`
    );

    res.json({
      success: true,
      articles: result.rows
    });
  } catch (error) {
    console.error('Admin writing list:', error);
    res.status(500).json({
      success: false,
      message: 'Unable to retrieve articles.'
    });
  }
});

// ADMIN: create article as draft
router.post('/', requireAdmin, async (req, res) => {
  try {
    const body = req.body || {};
    const validationError = validateBody(body);

    if (validationError) {
      return res.status(400).json({
        success: false,
        message: validationError
      });
    }

    const fields = getFields(body);
    const values = fields.map(field => body[field]);

    fields.push('slug', 'status');
    values.push(makeSlug(body.title), 'draft');

    const placeholders = values.map((_, i) => `$${i + 1}`);

    const result = await pool.query(
      `INSERT INTO writing_articles (${fields.join(', ')})
       VALUES (${placeholders.join(', ')})
       RETURNING *`,
      values
    );

    res.status(201).json({
      success: true,
      message: 'Article created as draft.',
      article: result.rows[0]
    });
  } catch (error) {
    console.error('Create writing article:', error);

    if (error.code === '23505') {
      return res.status(409).json({
        success: false,
        message: 'An article with this slug already exists. Change the title and try again.'
      });
    }

    res.status(500).json({
      success: false,
      message: 'Unable to create article.'
    });
  }
});

// ADMIN: update article
router.patch('/:id', requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    if (!validId(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid article ID.'
      });
    }

    const body = req.body || {};
    const validationError = validateBody(body, true);

    if (validationError) {
      return res.status(400).json({
        success: false,
        message: validationError
      });
    }

    const fields = getFields(body);

    if (!fields.length) {
      return res.status(400).json({
        success: false,
        message: 'No editable fields provided.'
      });
    }

    const values = fields.map(field => body[field]);
    const assignments = fields.map(
      (field, i) => `${field} = $${i + 1}`
    );

    if (body.title !== undefined) {
      values.push(makeSlug(body.title));
      assignments.push(`slug = $${values.length}`);
    }

    values.push(id);

    const result = await pool.query(
      `UPDATE writing_articles
       SET ${assignments.join(', ')},
           updated_at = NOW()
       WHERE id = $${values.length}
       RETURNING *`,
      values
    );

    if (!result.rowCount) {
      return res.status(404).json({
        success: false,
        message: 'Article not found.'
      });
    }

    res.json({
      success: true,
      message: 'Article updated.',
      article: result.rows[0]
    });
  } catch (error) {
    console.error('Update writing article:', error);

    if (error.code === '23505') {
      return res.status(409).json({
        success: false,
        message: 'An article with this slug already exists.'
      });
    }

    res.status(500).json({
      success: false,
      message: 'Unable to update article.'
    });
  }
});

// ADMIN: change status
router.patch('/:id/status', requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body || {};

    if (!validId(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid article ID.'
      });
    }

    if (!STATUSES.includes(status)) {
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

    if (!result.rowCount) {
      return res.status(404).json({
        success: false,
        message: 'Article not found.'
      });
    }

    res.json({
      success: true,
      message: `Article status changed to ${status}.`,
      article: result.rows[0]
    });
  } catch (error) {
    console.error('Writing status update:', error);
    res.status(500).json({
      success: false,
      message: 'Unable to update article status.'
    });
  }
});

// PUBLIC: one published article by ID or slug
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const isId = validId(id);

    const result = await pool.query(
      `SELECT id, slug, title, category, excerpt, body,
              cover_image_url, tags, published_at, created_at
       FROM writing_articles
       WHERE status = 'published'
         AND ${isId ? 'id = $1' : 'slug = $1'}
       LIMIT 1`,
      [id]
    );

    if (!result.rowCount) {
      return res.status(404).json({
        success: false,
        message: 'Published article not found.'
      });
    }

    res.json({
      success: true,
      article: result.rows[0]
    });
  } catch (error) {
    console.error('Public writing detail:', error);
    res.status(500).json({
      success: false,
      message: 'Unable to retrieve article.'
    });
  }
});

export default router;
