const express = require("express");
const pool = require("../db");

const router = express.Router();

// LIST + FILTER violation reports (Figure 6, process 3.0):
// GET /api/violations?from=2026-12-01&to=2026-12-31&violation=Overloading
//                    &status=Submitted&zone=Zone II&search=ABC
router.get("/", async (req, res) => {
  try {
    const { from, to, violation, status, zone, search } = req.query;
    const conditions = [];
    const params = [];

    if (from) {
      conditions.push("v.occurred_at >= ?");
      params.push(`${from} 00:00:00`);
    }
    if (to) {
      conditions.push("v.occurred_at <= ?");
      params.push(`${to} 23:59:59`);
    }
    if (violation) {
      conditions.push("v.violation = ?");
      params.push(violation);
    }
    if (status) {
      conditions.push("v.status = ?");
      params.push(status);
    }
    if (zone) {
      conditions.push("f.zone = ?");
      params.push(zone);
    }
    if (search) {
      const like = `%${search}%`;
      conditions.push(
        `(v.plate_no LIKE ? OR v.body_number LIKE ? OR v.mtc_number LIKE ?
          OR f.operator_name LIKE ? OR v.location_text LIKE ?)`,
      );
      params.push(like, like, like, like, like);
    }

    const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

    const [rows] = await pool.query(
      `SELECT v.*, f.operator_name, f.zone, u.full_name AS officer_name
       FROM violation_reports v
       LEFT JOIN franchises f ON f.id = v.franchise_id
       LEFT JOIN users u ON u.id = v.officer_id
       ${where}
       ORDER BY v.occurred_at DESC LIMIT 1000`,
      params,
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Violation types that exist so far, for the filter dropdown
router.get("/types", async (req, res) => {
  try {
    const [rows] = await pool.query(
      "SELECT DISTINCT violation FROM violation_reports ORDER BY violation",
    );
    res.json(rows.map((r) => r.violation));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
