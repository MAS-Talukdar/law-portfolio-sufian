
import express from 'express';
import { pool } from '../config/db.js';
import { requireAdmin } from '../middleware/requireAdmin.js';

const router = express.Router();

const CASE_FIELDS = {
  title: 'title',
  caseNumber: 'case_no',
  citation: 'citation',
  petitioner: 'petitioner',
  respondent: 'respondent',
  court: 'court',
  decisionDate: 'decision_date',
  legalSubject: 'legal_subject',
  legalTopics: 'legal_topics',
  legislation: 'legislation',
  summary: 'summary',
  keyExtracts: 'key_extracts',
  analysis: 'analysis',
  pdfUrl: 'pdf_url',
  sourceUrl: 'source_url',
  featured: 'featured'
};

const TEXT_FIELDS = [
  'title',
  'case_no',
  'citation',
  'petitioner',
  'respondent',
  'court',
  'legal_subject',
  'legal_topics',
  'legislation',
  'summary',
  'key_extracts',
  'analysis'
];

function cleanText(value, maxLength = 20000) {
  if (value === undefined || value === null) return null;

  if (typeof value !== 'string' && typeof value !== 'number') {
    throw new Error('Invalid text field value.');
  }

  const cleaned = String(value).trim();

  if (cleaned.length > maxLength) {
    throw new Error('A text field exceeds its maximum length.');
  }

  return cleaned || null;
}

function validateUrl(value, fieldName) {
  if (value === undefined || value === null || value === '') {
    return null;
  }

  if (typeof value !== 'string' || value.length > 2048) {
    throw new Error(`${fieldName} must be a valid URL.`);
  }

  try {
    const url = new URL(value);

    if (!['http:', 'https:'].includes(url.protocol)) {
      throw new Error();
    }

    return url.toString();
  } catch {
    throw new Error(`${fieldName} must be a valid HTTP or HTTPS URL.`);
  }
}

function mapInput(body = {}) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new Error('Invalid request body.');
  }

  const values = {};

  for (const [inputName, columnName] of Object.entries(CASE_FIELDS)) {
    if (!Object.prototype.hasOwnProperty.call(body, inputName)) {
      continue;
    }

    if (columnName === 'pdf_url' || columnName === 'source_url') {
      values[columnName] = validateUrl(body[inputName], inputName);
    } else if (columnName === 'featured') {
      if (typeof body[inputName] !== 'boolean') {
        throw new Error('Featured must be true or false.');
      }

      values[columnName] = body[inputName];
    } else {
      values[columnName] = cleanText(body[inputName]);
    }
  }

  return values;
}

function handleError(res, error, message = 'Unable to process the case request.') {
  console.error('Case API error:', error);

  if (
    error.message?.startsWith('Invalid') ||
    error.message?.includes('must be') ||
    error.message?.includes('exceeds')
  ) {
    return res.status(400).json({
      success: false,
      message: error.message
    });
  }

  return res.status(500).json({
    success: false,
    message
  });
}

/*
|--------------------------------------------------------------------------
| PUBLIC ROUTES
|--------------------------------------------------------------------------
| These routes must stay above router.use(requireAdmin).
*/

// GET /api/cases
// Visitors can see published cases only.
router.get('/', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT *
       FROM case_reviews
       WHERE status = 'published'
       ORDER BY featured DESC, published_at DESC NULLS LAST, id DESC`
    );

    return res.json({
      success: true,
      cases: result.rows
    });
  } catch (error) {
    return handleError(res, error, 'Unable to load published cases.');
  }
});

// GET /api/cases/:id
// Visitors can see an individual published case.
router.get('/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isSafeInteger(id) || id < 1) {
      return res.status(400).json({
        success: false,
        message: 'Invalid case ID.'
      });
    }

    const result = await pool.query(
      `SELECT *
       FROM case_reviews
       WHERE id = $1 AND status = 'published'
       LIMIT 1`,
      [id]
    );

    if (!result.rows.length) {
      return res.status(404).json({
        success: false,
        message: 'Published case not found.'
      });
    }

    return res.json({
      success: true,
      case: result.rows[0]
    });
  } catch (error) {
    return handleError(res, error, 'Unable to load case details.');
  }
});

/*
|--------------------------------------------------------------------------
| ADMIN ROUTES
|--------------------------------------------------------------------------
| Everything below this middleware requires an authenticated Admin.
*/

router.use(requireAdmin);

// GET /api/cases/admin/all
router.get('/admin/all', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT *
       FROM case_reviews
       ORDER BY updated_at DESC NULLS LAST, id DESC`
    );

    return res.json({
      success: true,
      cases: result.rows
    });
  } catch (error) {
    return handleError(res, error, 'Unable to load admin case records.');
  }
});

// POST /api/cases
// New cases are always created as Draft.
router.post('/', async (req, res) => {
  try {
    const values = mapInput(req.body);

    if (!values.title) {
      return res.status(400).json({
        success: false,
        message: 'Case title is required.'
      });
    }

    const columns = Object.keys(values);
    const parameters = Object.values(values);

    columns.push('status', 'published_at');
    parameters.push('draft', null);

    const placeholders = parameters.map((_, index) => `$${index + 1}`);

    const result = await pool.query(
      `INSERT INTO case_reviews (${columns.join(', ')})
       VALUES (${placeholders.join(', ')})
       RETURNING *`,
      parameters
    );

    return res.status(201).json({
      success: true,
      message: 'Case review created as Draft.',
      case: result.rows[0]
    });
  } catch (error) {
    return handleError(res, error, 'Unable to create case review.');
  }
});

// PATCH /api/cases/:id
// Update case information without changing its publication status.
router.patch('/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isSafeInteger(id) || id < 1) {
      return res.status(400).json({
        success: false,
        message: 'Invalid case ID.'
      });
    }

    const values = mapInput(req.body);
    const columns = Object.keys(values);

    if (!columns.length) {
      return res.status(400).json({
        success: false,
        message: 'No valid fields were provided for updating.'
      });
    }

    const assignments = columns.map(
      (column, index) => `${column} = $${index + 1}`
    );

    const parameters = [...Object.values(values), id];

    const result = await pool.query(
      `UPDATE case_reviews
       SET ${assignments.join(', ')},
           updated_at = NOW()
       WHERE id = $${parameters.length}
       RETURNING *`,
      parameters
    );

    if (!result.rows.length) {
      return res.status(404).json({
        success: false,
        message: 'Case review not found.'
      });
    }

    return res.json({
      success: true,
      message: 'Case review updated successfully.',
      case: result.rows[0]
    });
  } catch (error) {
    return handleError(res, error, 'Unable to update case review.');
  }
});

// PATCH /api/cases/:id/status
// Admin controls Draft, Published and Archived status.
router.patch('/:id/status', async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { status } = req.body || {};

    if (!Number.isSafeInteger(id) || id < 1) {
      return res.status(400).json({
        success: false,
        message: 'Invalid case ID.'
      });
    }

    const allowedStatuses = ['draft', 'published', 'archived'];

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Status must be draft, published or archived.'
      });
    }

    const result = await pool.query(
      `UPDATE case_reviews
       SET status = $1,
           published_at = CASE
             WHEN $1 = 'published'
               THEN COALESCE(published_at, NOW())
             WHEN $1 = 'draft'
               THEN NULL
             ELSE published_at
           END,
           updated_at = NOW()
       WHERE id = $2
       RETURNING *`,
      [status, id]
    );

    if (!result.rows.length) {
      return res.status(404).json({
        success: false,
        message: 'Case review not found.'
      });
    }

    return res.json({
      success: true,
      message: `Case status changed to ${status}.`,
      case: result.rows[0]
    });
  } catch (error) {
    return handleError(res, error, 'Unable to change case status.');
  }
});

export default router;
