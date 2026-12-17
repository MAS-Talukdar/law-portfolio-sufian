
import express from 'express';
import { pool } from '../config/db.js';
import { requireAdmin } from '../middleware/requireAdmin.js';

const router = express.Router();

const FIELDS = [
  'case_title',
  'case_number',
  'citation',
  'petitioner',
  'respondent',
  'court',
  'decision_date',
  'decision_year',
  'legal_subject',
  'legal_topics',
  'legislation',
  'case_summary',
  'judgment_extracts',
  'legal_analysis',
  'pdf_url',
  'source_url',
  'is_featured',
  'display_order'
];

const ALIASES = {
  title: 'case_title',
  case_no: 'case_number',
  summary: 'case_summary',
  key_extracts: 'judgment_extracts',
  analysis: 'legal_analysis',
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

function getFields(body) {
  return FIELDS.filter(field =>
    Object.prototype.hasOwnProperty.call(body, field)
  );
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

// ADMIN: all case reviews
router.get('/admin/all', requireAdmin, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT *
       FROM case_reviews
       ORDER BY display_order ASC, updated_at DESC, id DESC`
    );

    res.json({ success: true, cases: result.rows });
  } catch (error) {
    console.error('Admin case list:', error);
    res.status(500).json({
      success: false,
      message: 'Could not load case reviews.'
    });
  }
});

// ADMIN: create case review; always draft
router.post('/', requireAdmin, async (req, res) => {
  try {
    const body = normalizeBody(req.body);

    if (
      typeof body.case_title !== 'string' ||
      !body.case_title.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: 'Case title is required.'
      });
    }

    const fields = getFields(body);
    const values = fields.map(field => body[field]);

    fields.push('slug', 'status');
    values.push(makeSlug(body.case_title), 'draft');

    const placeholders = values.map((_, i) => `$${i + 1}`);

    const result = await pool.query(
      `INSERT INTO case_reviews (${fields.join(', ')})
       VALUES (${placeholders.join(', ')})
       RETURNING *`,
      values
    );

    res.status(201).json({
      success: true,
      message: 'Case review created as draft.',
      case: result.rows[0]
    });
  } catch (error) {
    console.error('Create case review:', error);
    res.status(500).json({
      success: false,
      message: 'Could not create the case review.'
    });
  }
});

// ADMIN: update case review
router.patch('/:id', requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    if (!validId(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid case review ID.'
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
      body.case_title !== undefined &&
      (typeof body.case_title !== 'string' || !body.case_title.trim())
    ) {
      return res.status(400).json({
        success: false,
        message: 'Case title cannot be empty.'
      });
    }

    const values = fields.map(field => body[field]);
    const assignments = fields.map(
      (field, i) => `${field} = $${i + 1}`
    );

    if (body.case_title !== undefined) {
      values.push(makeSlug(body.case_title));
      assignments.push(`slug = $${values.length}`);
    }

    values.push(id);

    const result = await pool.query(
      `UPDATE case_reviews
       SET ${assignments.join(', ')},
           updated_at = NOW()
       WHERE id = $${values.length}
       RETURNING *`,
      values
    );

    if (!result.rowCount) {
      return res.status(404).json({
        success: false,
        message: 'Case review not found.'
      });
    }

    res.json({
      success: true,
      message: 'Case review updated.',
      case: result.rows[0]
    });
  } catch (error) {
    console.error('Update case review:', error);
    res.status(500).json({
      success: false,
      message: 'Could not update the case review.'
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
        message: 'Invalid case review ID.'
      });
    }

    if (!STATUSES.includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid status.'
      });
    }

    const result = await pool.query(
      `UPDATE case_reviews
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
        message: 'Case review not found.'
      });
    }

    res.json({
      success: true,
      message: `Case review status changed to ${status}.`,
      case: result.rows[0]
    });
  } catch (error) {
    console.error('Change case status:', error);
    res.status(500).json({
      success: false,
      message: 'Could not change case review status.'
    });
  }
});

// PUBLIC: published case reviews
router.get('/', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT *
       FROM case_reviews
       WHERE status = 'published'
       ORDER BY is_featured DESC,
                display_order ASC,
                published_at DESC NULLS LAST`
    );

    res.json({ success: true, cases: result.rows });
  } catch (error) {
    console.error('Public case list:', error);
    res.status(500).json({
      success: false,
      message: 'Could not load case reviews.'
    });
  }
});

// PUBLIC: one published case by ID or slug
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const isId = validId(id);

    const result = await pool.query(
      `SELECT *
       FROM case_reviews
       WHERE status = 'published'
         AND ${isId ? 'id = $1' : 'slug = $1'}
       LIMIT 1`,
      [isId ? id : id]
    );

    if (!result.rowCount) {
      return res.status(404).json({
        success: false,
        message: 'Published case review not found.'
      });
    }

    res.json({ success: true, case: result.rows[0] });
  } catch (error) {
    console.error('Public case detail:', error);
    res.status(500).json({
      success: false,
      message: 'Could not load the case review.'
    });
  }
});

export default router;
