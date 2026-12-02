const express = require("express");
const db = require("../db");

const router = express.Router();

// Everything the System Administrator dashboard shows, in one request.
// Mounted behind requireAuth("admin") in index.js.
router.get("/stats", async (req, res) => {
  try {
    const [[users]] = await db.query(`
      SELECT COUNT(*) AS total,
             COALESCE(SUM(is_active = 1), 0) AS active,
             COALESCE(SUM(is_active = 0), 0) AS inactive
      FROM users`);

    // Archived records are left out, like on the SP dashboard.
    const [[franchises]] = await db.query(`
      SELECT COUNT(*) AS total,
             COALESCE(SUM(vehicle_status = 'Registered'
               AND (expiration_date IS NULL OR expiration_date >= CURDATE())), 0) AS registered,
             COALESCE(SUM(vehicle_status = 'Registered'
               AND expiration_date < CURDATE()), 0) AS expired,
             COALESCE(SUM(vehicle_status = 'Dropped'), 0) AS dropped
      FROM franchises
      WHERE is_archived = 0`);

    const [[violations]] = await db.query(`
      SELECT COUNT(*) AS total,
             COALESCE(SUM(payment_status = 'Paid'), 0) AS paid,
             COALESCE(SUM(payment_status = 'Unpaid'), 0) AS unpaid,
             COALESCE(SUM(payment_status = 'Partially Paid'), 0) AS partial
      FROM violation_reports`);

    // System activity = every recorded action: franchise changes (SP),
    // field verifications (TOPS) and violation reports (TOPS).
    const [[activity]] = await db.query(`
      SELECT (SELECT COUNT(*) FROM franchise_history)
           + (SELECT COUNT(*) FROM verifications)
           + (SELECT COUNT(*) FROM violation_reports) AS total`);

    res.json({
      users,
      franchises,
      violations,
      activities: activity.total,
      database: "Connected",
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Could not load the dashboard." });
  }
});

module.exports = router;
