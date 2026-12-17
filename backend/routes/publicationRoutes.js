
import express from 'express';
import { pool } from '../config/db.js';
import { requireAdmin } from '../middleware/requireAdmin.js';

const router = express.Router();

const PUBLICATION_FIELDS = [
  'title',
  'type',
  'journal',
  'year',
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
  'featured'
];

const ALLOWED_STATUSES = ['draft', 'published', 'archived'];

function isValidId(id) {
  return /^\d+$/.test(String(id));
}

function getProvidedFields(body, allowedFields) {
  return allowedFields.filter(field =>
    Object.prototype.hasOwnProperty.call(body, field)
  );
}

/*
|--------------------------------------------------------------------------
| ADMIN: Get all publications
| IMPORTANT: Keep fixed admin routes before dynamic routes.
|--------------------------------------------------------------------------
*/
router.get('/admin/all', requireAdmin, async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT *
      FROM publications
      ORDER BY year DESC NULLS LAST, id DESC
    `);

    return res.json({
      success: true,
      publications: result.rows
    });
  } catch (error) {
    console.error('Admin publication list error:', error);
    return res.status(500).json({
      success: false,
      message: 'Could not load publications.'
    });
  }
});

/*
|--------------------------------------------------------------------------
| ADMIN: Create publication
|--------------------------------------------------------------------------
*/
router.post('/', requireAdmin, async (req, res) => {
  try {
    const body = req.body || {};

    if (typeof body.title !== 'string' || !body.title.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Publication title is required.'
      });
    }

    const fields = getProvidedFields(body, PUBLICATION_FIELDS);
    const values = fields.map(field => body[field]);

    // Every new publication starts as a draft.
    fields.push('status');
    values.push('draft');

    const placeholders = values.map((_, index) => `$${index + 1}`);

    const result = await pool.query(
      `INSERT INTO publications (${fields.join(', ')})
       VALUES (${placeholders.join(', ')})
       RETURNING *`,
      values
    );

    return res.status(201).json({
      success: true,
      message: 'Publication created as draft.',
      publication: result.rows[0]
    });
  } catch (error) {
    console.error('Create publication error:', error);
    return res.status(500).json({
      success: false,
      message: 'Could not create the publication.'
    });
  }
});

/*
|--------------------------------------------------------------------------
| ADMIN: Update publication
|--------------------------------------------------------------------------
*/
router.patch('/:id', requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidId(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid publication ID.'
      });
    }

    const fields = getProvidedFields(
      req.body || {},
      PUBLICATION_FIELDS
    );

    if (fields.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No editable fields were provided.'
      });
    }

    if (
      Object.prototype.hasOwnProperty.call(req.body, 'title') &&
      (typeof req.body.title !== 'string' || !req.body.title.trim())
    ) {
      return res.status(400).json({
        success: false,
        message: 'Publication title cannot be empty.'
      });
    }

    const values = fields.map(field => req.body[field]);

    const assignments = fields.map(
      (field, index) => `${field} = $${index + 1}`
    );

    values.push(id);

    const result = await pool.query(
      `UPDATE publications
       SET ${assignments.join(', ')},
           updated_at = NOW()
       WHERE id = $${values.length}
       RETURNING *`,
      values
    );

    if (!result.rows[0]) {
      return res.status(404).json({
        success: false,
        message: 'Publication not found.'
      });
    }

    return res.json({
      success: true,
      message: 'Publication updated.',
      publication: result.rows[0]
    });
  } catch (error) {
    console.error('Update publication error:', error);
    return res.status(500).json({
      success: false,
      message: 'Could not update the publication.'
    });
  }
});

/*
|--------------------------------------------------------------------------
| ADMIN: Change publication status
|--------------------------------------------------------------------------
*/
router.patch('/:id/status', requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body || {};

    if (!isValidId(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid publication ID.'
      });
    }

    if (!ALLOWED_STATUSES.includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid status.'
      });
    }

    const result = await pool.query(
      `UPDATE publications
       SET status = $1,
           updated_at = NOW()
       WHERE id = $2
       RETURNING *`,
      [status, id]
    );

    if (!result.rows[0]) {
      return res.status(404).json({
        success: false,
        message: 'Publication not found.'
      });
    }

    return res.json({
      success: true,
      message: `Publication status changed to ${status}.`,
      publication: result.rows[0]
    });
  } catch (error) {
    console.error('Publication status error:', error);
    return res.status(500).json({
      success: false,
      message: 'Could not change publication status.'
    });
  }
});

/*
|--------------------------------------------------------------------------
| PUBLIC: Get published publications
|--------------------------------------------------------------------------
*/
router.get('/', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT *
      FROM publications
      WHERE status = 'published'
      ORDER BY featured DESC, year DESC NULLS LAST, id DESC
    `);

    return res.json({
      success: true,
      publications: result.rows
    });
  } catch (error) {
    console.error('Public publication list error:', error);
    return res.status(500).json({
      success: false,
      message: 'Could not load publications.'
    });
  }
});

/*
|--------------------------------------------------------------------------
| PUBLIC: Get one published publication
|--------------------------------------------------------------------------
*/
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidId(id)) {
      return res.status(404).json({
        success: false,
        message: 'Publication not found.'
      });
    }

    const result = await pool.query(
      `SELECT *
       FROM publications
       WHERE id = $1
         AND status = 'published'
       LIMIT 1`,
      [id]
    );

    if (!result.rows[0]) {
      return res.status(404).json({
        success: false,
        message: 'Publication not found.'
      });
    }

    return res.json({
      success: true,
      publication: result.rows[0]
    });
  } catch (error) {
    console.error('Public publication detail error:', error);
    return res.status(500).json({
      success: false,
      message: 'Could not load the publication.'
    });
  }
});

export default router;
