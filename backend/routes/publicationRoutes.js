
import express from 'express';
import { pool } from '../config/db.js';
import { requireAdmin } from '../middleware/requireAdmin.js';

const router = express.Router();

const FIELDS = [
  'title',
  'publication_type',
  'journal_name',
  'publication_year',
  'authors',
  'publisher',
  'description',
  'abstract',
  'keywords',
  'doi',
  'isbn',
  'issn',
  'external_url',
  'pdf_url',
  'is_featured',
  'display_order'
];

const ALIASES = {
  type: 'publication_type',
  journal: 'journal_name',
  year: 'publication_year',
  featured: 'is_featured'
};

const STATUSES = ['draft', 'published', 'archived'];

function validId(id) {
  return /^\d+$/.test(String(id));
}

function normalizeBody(body = {}) {
  const normalized = { ...body };

  for (const [oldName, newName] of Object.entries(ALIASES)) {
    if (
      Object.prototype.hasOwnProperty.call(normalized, oldName) &&
      !Object.prototype.hasOwnProperty.call(normalized, newName)
    ) {
      normalized[newName] = normalized[oldName];
    }

    delete normalized[oldName];
  }

  return normalized;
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

// ADMIN: all publications
router.get('/admin/all', requireAdmin, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT *
       FROM publications
       ORDER BY publication_year DESC NULLS LAST, id DESC`
    );

    res.json({
      success: true,
      publications: result.rows
    });
  } catch (error) {
    console.error('Admin publication list:', error);
    res.status(500).json({
      success: false,
      message: 'Could not load publications.'
    });
  }
});

// ADMIN: create publication; always draft
router.post('/', requireAdmin, async (req, res) => {
  try {
    const body = normalizeBody(req.body);

    if (typeof body.title !== 'string' || !body.title.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Publication title is required.'
      });
    }

    const fields = getFields(body);
    const values = fields.map(field => body[field]);

    fields.push('slug', 'status');
    values.push(makeSlug(body.title), 'draft');

    const placeholders = values.map((_, i) => `$${i + 1}`);

    const result = await pool.query(
      `INSERT INTO publications (${fields.join(', ')})
       VALUES (${placeholders.join(', ')})
       RETURNING *`,
      values
    );

    res.status(201).json({
      success: true,
      message: 'Publication created as draft.',
      publication: result.rows[0]
    });
  } catch (error) {
    console.error('Create publication:', error);
    res.status(500).json({
      success: false,
      message: 'Could not create the publication.'
    });
  }
});

// ADMIN: update publication
router.patch('/:id', requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    if (!validId(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid publication ID.'
      });
    }

    const body = normalizeBody(req.body);
    const fields = getFields(body);

    if (!fields.length) {
      return res.status(400).json({
        success: false,
        message: 'No editable fields were provided.'
      });
    }

    if (
      body.title !== undefined &&
      (typeof body.title !== 'string' || !body.title.trim())
    ) {
      return res.status(400).json({
        success: false,
        message: 'Publication title cannot be empty.'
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
      `UPDATE publications
       SET ${assignments.join(', ')},
           updated_at = NOW()
       WHERE id = $${values.length}
       RETURNING *`,
      values
    );

    if (!result.rowCount) {
      return res.status(404).json({
        success: false,
        message: 'Publication not found.'
      });
    }

    res.json({
      success: true,
      message: 'Publication updated.',
      publication: result.rows[0]
    });
  } catch (error) {
    console.error('Update publication:', error);
    res.status(500).json({
      success: false,
      message: 'Could not update the publication.'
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
        message: 'Invalid publication ID.'
      });
    }

    if (!STATUSES.includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid status.'
      });
    }

    const result = await pool.query(
      `UPDATE publications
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
        message: 'Publication not found.'
      });
    }

    res.json({
      success: true,
      message: `Publication status changed to ${status}.`,
      publication: result.rows[0]
    });
  } catch (error) {
    console.error('Publication status:', error);
    res.status(500).json({
      success: false,
      message: 'Could not change publication status.'
    });
  }
});

// PUBLIC: published publications
router.get('/', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT *
       FROM publications
       WHERE status = 'published'
       ORDER BY is_featured DESC,
                publication_year DESC NULLS LAST,
                published_at DESC NULLS LAST`
    );

    res.json({
      success: true,
      publications: result.rows
    });
  } catch (error) {
    console.error('Public publications:', error);
    res.status(500).json({
      success: false,
      message: 'Could not load publications.'
    });
  }
});

// PUBLIC: one publication by ID or slug
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const isId = validId(id);

    const result = await pool.query(
      `SELECT *
       FROM publications
       WHERE status = 'published'
         AND ${isId ? 'id = $1' : 'slug = $1'}
       LIMIT 1`,
      [id]
    );

    if (!result.rowCount) {
      return res.status(404).json({
        success: false,
        message: 'Published publication not found.'
      });
    }

    res.json({
      success: true,
      publication: result.rows[0]
    });
  } catch (error) {
    console.error('Public publication detail:', error);
    res.status(500).json({
      success: false,
      message: 'Could not load the publication.'
    });
  }
});

export default router;
