const crypto = require("crypto");
const express = require("express");
const pool = require("../db");

const router = express.Router();

// column for franchise user form
const fields = [
  "case_no",
  "sticker_no",
  "operator_name",
  "new_mtop",
  "make",
  "body_number",
  "mtc_number",
  "motor_no",
  "chassis_no",
  "plate_no",
  "or_number",
  "cr_number",
  "prev_operator_name",
  "vehicle_status",
  "prev_motor_no",
  "prev_chassis_no",
  "date_processed",
  "franchise_date",
  "expiration_date",
  "zone",
  "remarks",
];

// Statuses SP can set by hand. "Expired" is never saved: it is worked out
// from the expiration date, and "Archived" is a separate flag.
const SAVED_STATUSES = ["Registered", "Dropped"];

// A Registered franchise whose expiration date has passed shows as Expired
const STATUS_SQL = `CASE
  WHEN vehicle_status = 'Registered' AND expiration_date IS NOT NULL
       AND expiration_date < CURDATE() THEN 'Expired'
  ELSE vehicle_status END`;

const SELECT_ROW = `SELECT *, ${STATUS_SQL} AS display_status FROM franchises`;

// Turns empty text into null so empty boxes are stored as "nothing"
const clean = (value) => {
  if (value === undefined || value === null) return null;
  const text = String(value).trim();
  return text === "" ? null : text;
};

// Builds the list of values in the same order as the fields list
const readBody = (body) => {
  const data = {};
  fields.forEach((f) => {
    data[f] = clean(body[f]);
  });
  if (!SAVED_STATUSES.includes(data.vehicle_status)) {
    data.vehicle_status = "Registered";
  }
  return data;
};

// "plate_no" -> "Plate no"
const label = (f) => {
  const text = f.replace(/_/g, " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
};

// Who made the change: the logged-in user, checked by the server
const whoDidIt = (req) => req.user?.full_name || null;

// Saves one line in the edit history
const logHistory = (conn, franchiseId, action, details, req) =>
  conn.query(
    `INSERT INTO franchise_history (franchise_id, action, details, performed_by)
     VALUES (?, ?, ?, ?)`,
    [franchiseId, action, details || null, whoDidIt(req)],
  );

// LIST + SEARCH:
// GET /api/franchises?status=Registered&zone=Zone I-A&search=cruz
// status can be Registered, Expired, Dropped, Archived, or empty for all active
router.get("/", async (req, res) => {
  try {
    const { status, zone, search } = req.query;
    const conditions = [];
    const params = [];

    if (status === "Archived") {
      conditions.push("is_archived = 1");
    } else {
      conditions.push("is_archived = 0");
      if (status) {
        conditions.push(`${STATUS_SQL} = ?`);
        params.push(status);
      }
    }

    if (zone) {
      conditions.push("zone = ?");
      params.push(zone);
    }

    if (search) {
      const like = `%${search}%`;
      conditions.push(
        `(operator_name LIKE ? OR sticker_no LIKE ? OR new_mtop LIKE ?
          OR plate_no LIKE ? OR motor_no LIKE ? OR chassis_no LIKE ?
          OR body_number LIKE ? OR mtc_number LIKE ? OR case_no LIKE ?)`,
      );
      params.push(like, like, like, like, like, like, like, like, like);
    }

    const [rows] = await pool.query(
      `${SELECT_ROW} WHERE ${conditions.join(" AND ")}
       ORDER BY operator_name ASC LIMIT 1000`,
      params,
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// NUMBERS FOR THE DASHBOARD: GET /api/franchises/stats
router.get("/stats", async (req, res) => {
  try {
    const [[totals]] = await pool.query(
      `SELECT
         SUM(is_archived = 0) AS active,
         SUM(is_archived = 0 AND ${STATUS_SQL} = 'Registered') AS registered,
         SUM(is_archived = 0 AND ${STATUS_SQL} = 'Expired') AS expired,
         SUM(is_archived = 0 AND ${STATUS_SQL} = 'Dropped') AS dropped,
         SUM(is_archived = 1) AS archived,
         SUM(is_archived = 0 AND vehicle_status = 'Registered'
             AND expiration_date BETWEEN CURDATE()
             AND DATE_ADD(CURDATE(), INTERVAL 30 DAY)) AS expiring_soon
       FROM franchises`,
    );

    const [byZone] = await pool.query(
      `SELECT COALESCE(zone, 'No zone') AS zone,
         SUM(${STATUS_SQL} = 'Registered') AS registered,
         SUM(${STATUS_SQL} = 'Expired') AS expired,
         SUM(${STATUS_SQL} = 'Dropped') AS dropped,
         COUNT(*) AS total
       FROM franchises WHERE is_archived = 0
       GROUP BY COALESCE(zone, 'No zone') ORDER BY zone`,
    );

    const [expiring] = await pool.query(
      `${SELECT_ROW}
       WHERE is_archived = 0 AND vehicle_status = 'Registered'
         AND expiration_date BETWEEN CURDATE()
         AND DATE_ADD(CURDATE(), INTERVAL 30 DAY)
       ORDER BY expiration_date ASC LIMIT 10`,
    );

    const [recent] = await pool.query(
      `SELECT h.*, f.operator_name
       FROM franchise_history h
       JOIN franchises f ON f.id = h.franchise_id
       ORDER BY h.created_at DESC, h.id DESC LIMIT 8`,
    );

    // Turn MySQL's text sums into plain numbers (empty table gives null)
    const numbers = Object.fromEntries(
      Object.entries(totals).map(([k, v]) => [k, Number(v) || 0]),
    );
    const zones = byZone.map((z) => ({
      zone: z.zone,
      registered: Number(z.registered) || 0,
      expired: Number(z.expired) || 0,
      dropped: Number(z.dropped) || 0,
      total: Number(z.total) || 0,
    }));

    res.json({ totals: numbers, byZone: zones, expiring, recent });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// EDIT HISTORY OF ONE RECORD: GET /api/franchises/:id/history
router.get("/:id/history", async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT * FROM franchise_history WHERE franchise_id = ?
       ORDER BY created_at DESC, id DESC`,
      [req.params.id],
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// CREATE a new record: POST /api/franchises
router.post("/", async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const data = readBody(req.body);

    if (!data.operator_name) {
      return res.status(400).json({ error: "Operator name is required." });
    }

    const columns = fields.join(", ");
    const placeholders = fields.map(() => "?").join(", ");
    const values = fields.map((f) => data[f]);

    await conn.beginTransaction();
    const [result] = await conn.query(
      `INSERT INTO franchises (${columns}) VALUES (${placeholders})`,
      values,
    );
    await logHistory(
      conn,
      result.insertId,
      "Created",
      `Status: ${data.vehicle_status}`,
      req,
    );
    await conn.commit();

    res.status(201).json({ id: result.insertId, message: "Record saved" });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ error: err.message });
  } finally {
    conn.release();
  }
});

// UPDATE an existing record: PUT /api/franchises/:id
router.put("/:id", async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const data = readBody(req.body);

    if (!data.operator_name) {
      return res.status(400).json({ error: "Operator name is required." });
    }

    await conn.beginTransaction();
    const [[old]] = await conn.query(
      "SELECT * FROM franchises WHERE id = ? FOR UPDATE",
      [req.params.id],
    );
    if (!old) {
      await conn.rollback();
      return res.status(404).json({ error: "Record not found." });
    }

    // List what changed, e.g. 'Plate no: "ABC 123" → "XYZ 789"'
    const changes = fields
      .filter((f) => (old[f] ?? null) !== data[f])
      .map((f) => `${label(f)}: "${old[f] ?? ""}" → "${data[f] ?? ""}"`);

    if (changes.length === 0) {
      await conn.rollback();
      return res.json({ message: "No changes to save" });
    }

    const setClause = fields.map((f) => `${f} = ?`).join(", ");
    const values = fields.map((f) => data[f]);
    await conn.query(`UPDATE franchises SET ${setClause} WHERE id = ?`, [
      ...values,
      req.params.id,
    ]);

    const onlyStatus =
      changes.length === 1 && old.vehicle_status !== data.vehicle_status;
    await logHistory(
      conn,
      req.params.id,
      onlyStatus ? "Status Changed" : "Updated",
      changes.join("\n"),
      req,
    );
    await conn.commit();

    res.json({ message: "Record updated" });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ error: err.message });
  } finally {
    conn.release();
  }
});

// QR CODE: POST /api/franchises/:id/qr  { regenerate: true }
// Gives the record a secret code for its QR. The code stays the same after
// edits, so a printed QR keeps working. Regenerate only when a sticker is
// lost or stolen: the old QR stops working.
router.post("/:id/qr", async (req, res) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [[row]] = await conn.query(
      "SELECT id, qr_token FROM franchises WHERE id = ? FOR UPDATE",
      [req.params.id],
    );
    if (!row) {
      await conn.rollback();
      return res.status(404).json({ error: "Record not found." });
    }

    if (row.qr_token && !req.body.regenerate) {
      await conn.rollback();
      return res.json({ qr_token: row.qr_token });
    }

    const token = crypto.randomBytes(16).toString("hex");
    await conn.query("UPDATE franchises SET qr_token = ? WHERE id = ?", [
      token,
      row.id,
    ]);
    await logHistory(
      conn,
      row.id,
      row.qr_token ? "QR Regenerated" : "QR Generated",
      row.qr_token ? "The old QR code no longer works." : null,
      req,
    );
    await conn.commit();

    res.json({ qr_token: token });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ error: err.message });
  } finally {
    conn.release();
  }
});

// ARCHIVE or RESTORE: PATCH /api/franchises/:id/archive  { archived: true }
router.patch("/:id/archive", async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const archived = req.body.archived !== false;
    const reason = clean(req.body.reason);

    await conn.beginTransaction();
    const [result] = await conn.query(
      `UPDATE franchises SET is_archived = ?, archived_at = ?
       WHERE id = ? AND is_archived = ?`,
      [archived ? 1 : 0, archived ? new Date() : null, req.params.id, archived ? 0 : 1],
    );
    if (result.affectedRows === 0) {
      await conn.rollback();
      return res
        .status(404)
        .json({ error: archived ? "Record not found or already archived." : "Record not found or not archived." });
    }
    await logHistory(
      conn,
      req.params.id,
      archived ? "Archived" : "Restored",
      reason ? `Reason: ${reason}` : null,
      req,
    );
    await conn.commit();

    res.json({ message: archived ? "Record archived" : "Record restored" });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ error: err.message });
  } finally {
    conn.release();
  }
});

module.exports = router;
