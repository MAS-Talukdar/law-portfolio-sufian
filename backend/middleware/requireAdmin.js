import { pool } from "../config/db.js";

export async function requireAdmin(req, res, next) {
  try {
    const adminId = req.session?.adminId;

    if (!adminId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const result = await pool.query(
      `SELECT id, email, is_active
       FROM admin_users
       WHERE id = $1
       LIMIT 1`,
      [adminId],
    );

    const admin = result.rows[0];

    if (!admin || !admin.is_active) {
      if (req.session) {
        req.session.destroy((error) => {
          if (error) {
            console.error("Session destroy error:", error);
          }
        });
      }

      return res.status(401).json({
        success: false,
        message: "Your admin session is no longer valid.",
      });
    }

    req.admin = {
      id: admin.id,
      email: admin.email,
    };

    return next();
  } catch (error) {
    console.error("Admin authentication error:", error);

    return res.status(500).json({
      success: false,
      message: "Authentication service error.",
    });
  }
}
