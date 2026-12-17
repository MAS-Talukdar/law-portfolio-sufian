import express from "express";
import { pool } from "../config/db.js";
import { requireAdmin } from "../middleware/requireAdmin.js";

const router = express.Router();

const CASE_FIELDS = [
  "title",
  "case_no",
  "citation",
  "petitioner",
  "respondent",
  "court",
  "decision_date",
  "decision_year",
  "legal_subject",
  "legal_topics",
  "legislation",
  "summary",
  "key_extracts",
  "analysis",
  "pdf_url",
  "source_url",
  "featured",
  "display_order",
];

const ALLOWED_STATUSES = ["draft", "published", "archived"];

function isValidId(id) {
  return /^\d+$/.test(String(id));
}

function getProvidedFields(body, allowedFields) {
  return allowedFields.filter((field) =>
    Object.prototype.hasOwnProperty.call(body, field),
  );
}

/*
|--------------------------------------------------------------------------
| ADMIN: Get all case reviews
| IMPORTANT: Keep this route before GET /:id.
|--------------------------------------------------------------------------
*/
router.get("/admin/all", requireAdmin, async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT *
      FROM case_reviews
      ORDER BY display_order ASC, id DESC
    `);

    return res.json({
      success: true,
      cases: result.rows,
    });
  } catch (error) {
    console.error("Admin case list error:", error);
    return res.status(500).json({
      success: false,
      message: "Could not load case reviews.",
    });
  }
});

/*
|--------------------------------------------------------------------------
| ADMIN: Create a case review
|--------------------------------------------------------------------------
*/
router.post("/", requireAdmin, async (req, res) => {
  try {
    const body = req.body || {};

    if (typeof body.title !== "string" || !body.title.trim()) {
      return res.status(400).json({
        success: false,
        message: "Case title is required.",
      });
    }

    const fields = getProvidedFields(body, CASE_FIELDS);
    const values = fields.map((field) => body[field]);

    // New case reviews are always drafts.
    fields.push("status");
    values.push("draft");

    const placeholders = values.map((_, index) => `$${index + 1}`);

    const result = await pool.query(
      `INSERT INTO case_reviews (${fields.join(", ")})
       VALUES (${placeholders.join(", ")})
       RETURNING *`,
      values,
    );

    return res.status(201).json({
      success: true,
      message: "Case review created as draft.",
      case: result.rows[0],
    });
  } catch (error) {
    console.error("Create case review error:", error);
    return res.status(500).json({
      success: false,
      message: "Could not create the case review.",
    });
  }
});

/*
|--------------------------------------------------------------------------
| ADMIN: Update a case review
|--------------------------------------------------------------------------
*/
router.patch("/:id", requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid case review ID.",
      });
    }

    const fields = getProvidedFields(req.body || {}, CASE_FIELDS);

    if (fields.length === 0) {
      return res.status(400).json({
        success: false,
        message: "No editable fields were provided.",
      });
    }

    if (
      Object.prototype.hasOwnProperty.call(req.body, "title") &&
      (typeof req.body.title !== "string" || !req.body.title.trim())
    ) {
      return res.status(400).json({
        success: false,
        message: "Case title cannot be empty.",
      });
    }

    const values = fields.map((field) => req.body[field]);

    const assignments = fields.map(
      (field, index) => `${field} = $${index + 1}`,
    );

    values.push(id);

    const result = await pool.query(
      `UPDATE case_reviews
       SET ${assignments.join(", ")},
           updated_at = NOW()
       WHERE id = $${values.length}
       RETURNING *`,
      values,
    );

    if (!result.rows[0]) {
      return res.status(404).json({
        success: false,
        message: "Case review not found.",
      });
    }

    return res.json({
      success: true,
      message: "Case review updated.",
      case: result.rows[0],
    });
  } catch (error) {
    console.error("Update case review error:", error);
    return res.status(500).json({
      success: false,
      message: "Could not update the case review.",
    });
  }
});

/*
|--------------------------------------------------------------------------
| ADMIN: Change publication status
|--------------------------------------------------------------------------
*/
router.patch("/:id/status", requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body || {};

    if (!isValidId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid case review ID.",
      });
    }

    if (!ALLOWED_STATUSES.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid status.",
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
      [status, id],
    );

    if (!result.rows[0]) {
      return res.status(404).json({
        success: false,
        message: "Case review not found.",
      });
    }

    return res.json({
      success: true,
      message: `Case review status changed to ${status}.`,
      case: result.rows[0],
    });
  } catch (error) {
    console.error("Case review status error:", error);
    return res.status(500).json({
      success: false,
      message: "Could not change case review status.",
    });
  }
});

/*
|--------------------------------------------------------------------------
| PUBLIC: Get published case reviews
|--------------------------------------------------------------------------
*/
router.get("/", async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT *
      FROM case_reviews
      WHERE status = 'published'
      ORDER BY featured DESC, display_order ASC, published_at DESC NULLS LAST
    `);

    return res.json({
      success: true,
      cases: result.rows,
    });
  } catch (error) {
    console.error("Public case list error:", error);
    return res.status(500).json({
      success: false,
      message: "Could not load case reviews.",
    });
  }
});

/*
|--------------------------------------------------------------------------
| PUBLIC: Get one published case review
| Keep this dynamic route after all fixed routes.
|--------------------------------------------------------------------------
*/
router.get("/:id", async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidId(id)) {
      return res.status(404).json({
        success: false,
        message: "Case review not found.",
      });
    }

    const result = await pool.query(
      `SELECT *
       FROM case_reviews
       WHERE id = $1
         AND status = 'published'
       LIMIT 1`,
      [id],
    );

    if (!result.rows[0]) {
      return res.status(404).json({
        success: false,
        message: "Case review not found.",
      });
    }

    return res.json({
      success: true,
      case: result.rows[0],
    });
  } catch (error) {
    console.error("Public case detail error:", error);
    return res.status(500).json({
      success: false,
      message: "Could not load the case review.",
    });
  }
});

export default router;
