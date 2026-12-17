
import express from 'express';
import { pool } from '../config/db.js';
import { requireAdmin } from '../middleware/requireAdmin.js';

const router = express.Router();

const ALLOWED_SECTIONS = [
  'home',
  'about',
  'research',
  'education',
  'skills',
  'writing'
];

function isAllowedSection(section) {
  return ALLOWED_SECTIONS.includes(section);
}

function isPlainObject(value) {
  return (
    value !== null &&
    typeof value === 'object' &&
    !Array.isArray(value)
  );
}

/*
|--------------------------------------------------------------------------
| ADMIN: Get all editable sections
|--------------------------------------------------------------------------
*/
router.get('/admin/all', requireAdmin, async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT section_key, content, created_at, updated_at
      FROM portfolio_sections
      ORDER BY section_key ASC
    `);

    return res.json({
      success: true,
      sections: result.rows
    });
  } catch (error) {
    console.error('Admin content list error:', error);

    return res.status(500).json({
      success: false,
      message: 'Could not load portfolio content.'
    });
  }
});

/*
|--------------------------------------------------------------------------
| ADMIN: Update or create a section
|--------------------------------------------------------------------------
*/
router.put('/admin/:section', requireAdmin, async (req, res) => {
  try {
    const { section } = req.params;
    const { content } = req.body || {};

    if (!isAllowedSection(section)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid portfolio section.'
      });
    }

    if (!isPlainObject(content)) {
      return res.status(400).json({
        success: false,
        message: 'Content must be a JSON object.'
      });
    }

    const result = await pool.query(
      `INSERT INTO portfolio_sections (
         section_key,
         content,
         updated_at
       )
       VALUES ($1, $2::jsonb, NOW())
       ON CONFLICT (section_key)
       DO UPDATE SET
         content = EXCLUDED.content,
         updated_at = NOW()
       RETURNING section_key, content, created_at, updated_at`,
      [section, JSON.stringify(content)]
    );

    return res.json({
      success: true,
      message: 'Portfolio content saved successfully.',
      section: result.rows[0]
    });
  } catch (error) {
    console.error('Save portfolio content error:', error);

    return res.status(500).json({
      success: false,
      message: 'Could not save portfolio content.'
    });
  }
});

/*
|--------------------------------------------------------------------------
| PUBLIC: Get one section
|--------------------------------------------------------------------------
*/
router.get('/:section', async (req, res) => {
  try {
    const { section } = req.params;

    if (!isAllowedSection(section)) {
      return res.status(404).json({
        success: false,
        message: 'Portfolio section not found.'
      });
    }

    const result = await pool.query(
      `SELECT section_key, content, updated_at
       FROM portfolio_sections
       WHERE section_key = $1
       LIMIT 1`,
      [section]
    );

    if (!result.rows[0]) {
      return res.json({
        success: true,
        section,
        content: {}
      });
    }

    return res.json({
      success: true,
      section: result.rows[0].section_key,
      content: result.rows[0].content,
      updated_at: result.rows[0].updated_at
    });
  } catch (error) {
    console.error('Public content retrieval error:', error);

    return res.status(500).json({
      success: false,
      message: 'Could not load portfolio content.'
    });
  }
});

export default router;
