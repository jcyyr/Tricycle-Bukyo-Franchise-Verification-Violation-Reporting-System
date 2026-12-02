const express = require("express");
const pool = require("../db");

const router = express.Router();

// Franchise Verification sub-module, used by TOPS Officers in the field.

// A Registered franchise whose expiration date has passed counts as Expired
const STATUS_SQL = `CASE
  WHEN is_archived = 1 THEN 'Archived'
  WHEN vehicle_status = 'Registered' AND expiration_date IS NOT NULL
       AND expiration_date < CURDATE() THEN 'Expired'
  ELSE vehicle_status END`;

// What the officer is allowed to see about a unit
const FILE_COLUMNS = `id, case_no, sticker_no, operator_name, new_mtop, make,
  body_number, mtc_number, motor_no, chassis_no, plate_no, zone,
  franchise_date, expiration_date, remarks, ${STATUS_SQL} AS status`;

const METHODS = ["QR Scan", "Manual Search"];

const isToken = (value) => /^[a-f0-9]{32}$/.test(String(value));

// "ABC 123" / "abc-123" -> "ABC123", so officers can type numbers loosely
const normalize = (value) =>
  String(value || "")
    .toUpperCase()
    .replace(/[\s-]/g, "");

const normalizedColumn = (column) =>
  `REPLACE(REPLACE(UPPER(COALESCE(${column}, '')), ' ', ''), '-', '')`;

// The officer who did the check: the logged-in user, checked by the server
const who = (req) => req.user?.full_name || null;

// Sends the driver's file: the franchise plus its recent violations
async function sendFile(res, franchise) {
  const [violations] = await pool.query(
    `SELECT id, violation, status, occurred_at, location_text
     FROM violation_reports WHERE franchise_id = ?
     ORDER BY occurred_at DESC LIMIT 10`,
    [franchise.id],
  );
  res.json({ franchise, violations });
}

// MANUAL SEARCH: GET /api/verify/search?q=O919PN
// Matches plate, body, MTC, case or sticker number (spaces and dashes ignored)
router.get("/search", async (req, res) => {
  try {
    const q = normalize(req.query.q);
    if (q.length < 2) {
      return res.status(400).json({ error: "Type at least 2 characters." });
    }

    const columns = ["plate_no", "body_number", "mtc_number", "case_no", "sticker_no"];
    const [rows] = await pool.query(
      `SELECT id, operator_name, plate_no, body_number, mtc_number, zone,
         ${STATUS_SQL} AS status
       FROM franchises
       WHERE ${columns.map((c) => `${normalizedColumn(c)} = ?`).join(" OR ")}
       ORDER BY is_archived ASC, operator_name ASC LIMIT 10`,
      columns.map(() => q),
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// RECORD A VERIFICATION: POST /api/verify/log
// { method: "QR Scan", token }  or  { method: "Manual Search", franchise_id, query }
// The result is worked out here from the record, not trusted from the phone.
router.post("/log", async (req, res) => {
  try {
    const { franchise_id, token, method, query } = req.body;
    if (!METHODS.includes(method)) {
      return res.status(400).json({ error: "Invalid method." });
    }

    // A scanned QR that is not one of ours (or was replaced) is "Invalid QR"
    let result = method === "QR Scan" ? "Invalid QR" : "Not Found";
    let franchiseId = null;
    if (franchise_id || isToken(token)) {
      const [[row]] = await pool.query(
        `SELECT id, ${STATUS_SQL} AS status FROM franchises
         WHERE ${franchise_id ? "id = ?" : "qr_token = ?"}`,
        [franchise_id || token],
      );
      if (row) {
        franchiseId = row.id;
        result = row.status;
      }
    }

    const [saved] = await pool.query(
      `INSERT INTO verifications (franchise_id, method, query_text, result, officer_name)
       VALUES (?, ?, ?, ?, ?)`,
      [franchiseId, method, String(query || "").slice(0, 100) || null, result, who(req)],
    );
    res.status(201).json({ id: saved.insertId, result });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// RECENT VERIFICATIONS: GET /api/verify/recent
router.get("/recent", async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT v.*, f.operator_name, f.plate_no
       FROM verifications v
       LEFT JOIN franchises f ON f.id = v.franchise_id
       ORDER BY v.created_at DESC, v.id DESC LIMIT 10`,
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DRIVER'S FILE BY RECORD NUMBER (after a manual search):
// GET /api/verify/id/12
router.get("/id/:id", async (req, res) => {
  try {
    const [[franchise]] = await pool.query(
      `SELECT ${FILE_COLUMNS} FROM franchises WHERE id = ?`,
      [req.params.id],
    );
    if (!franchise) {
      return res.status(404).json({ error: "Record not found." });
    }
    await sendFile(res, franchise);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DRIVER'S FILE FROM A QR CODE: GET /api/verify/:token
router.get("/:token", async (req, res) => {
  try {
    if (!isToken(req.params.token)) {
      return res.status(404).json({ error: "Invalid QR code." });
    }
    const [[franchise]] = await pool.query(
      `SELECT ${FILE_COLUMNS} FROM franchises WHERE qr_token = ?`,
      [req.params.token],
    );
    if (!franchise) {
      return res.status(404).json({
        error: "This QR code is not registered or has been replaced.",
      });
    }
    await sendFile(res, franchise);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
