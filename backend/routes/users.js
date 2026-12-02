const express = require("express");
const bcrypt = require("bcryptjs");
const pool = require("../db");

// User Management (System Administrator only; guarded in index.js).
// Thesis Figure 5: "create, view, and update account information".
const router = express.Router();

const ROLES = ["admin", "sp_personnel", "tops_officer", "treasury"];

// Office shown when an account has no department of its own
const DEFAULT_DEPARTMENT = {
  admin: null,
  sp_personnel: "Sangguniang Panlungsod",
  tops_officer: "Tagaytay Office of Public Safety",
  treasury: "City Treasury",
};

const clean = (v) => String(v ?? "").trim();

// Checks the form; returns an error message, or null when it is fine.
function validate(body, { isNew }) {
  if (!clean(body.full_name) || !clean(body.employee_id) || !clean(body.email)) {
    return "Name, ID number and email are required.";
  }
  if (!/^\S+@\S+\.\S+$/.test(clean(body.email))) return "Enter a valid email.";
  if (!ROLES.includes(body.role)) return "Invalid role.";
  if ((isNew || body.password) && clean(body.password).length < 6) {
    return "Password must be at least 6 characters.";
  }
  return null;
}

function duplicate(err, res) {
  if (err.code === "ER_DUP_ENTRY") {
    res.status(409).json({ error: "That ID number or email already exists." });
    return true;
  }
  return false;
}

// List all accounts (the page does the searching).
router.get("/", async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT id, full_name, employee_id, email, role, department, is_active, created_at
       FROM users ORDER BY created_at, id`,
    );
    const users = rows.map((u) => ({
      ...u,
      is_active: !!u.is_active,
      department: u.department || DEFAULT_DEPARTMENT[u.role] || null,
    }));
    res.json(users);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Could not load users." });
  }
});

// Create an account
router.post("/", async (req, res) => {
  const problem = validate(req.body, { isNew: true });
  if (problem) return res.status(400).json({ error: problem });

  try {
    const { role } = req.body;
    const password_hash = await bcrypt.hash(clean(req.body.password), 10);
    const [result] = await pool.query(
      `INSERT INTO users (full_name, employee_id, email, password_hash, role, department)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        clean(req.body.full_name),
        clean(req.body.employee_id),
        clean(req.body.email).toLowerCase(),
        password_hash,
        role,
        clean(req.body.department) || null,
      ],
    );
    res.status(201).json({ id: result.insertId, message: "Account created." });
  } catch (err) {
    if (duplicate(err, res)) return;
    console.error(err);
    res.status(500).json({ error: "Could not create the account." });
  }
});

// Update an account. A new password is optional.
router.put("/:id", async (req, res) => {
  const problem = validate(req.body, { isNew: false });
  if (problem) return res.status(400).json({ error: problem });

  const id = Number(req.params.id);
  if (id === req.user.id && req.body.role !== "admin") {
    return res
      .status(400)
      .json({ error: "You can't remove your own administrator role." });
  }

  try {
    const fields = [
      clean(req.body.full_name),
      clean(req.body.employee_id),
      clean(req.body.email).toLowerCase(),
      req.body.role,
      clean(req.body.department) || null,
    ];
    let sql = `UPDATE users SET full_name = ?, employee_id = ?, email = ?, role = ?, department = ?`;
    if (req.body.password) {
      sql += `, password_hash = ?`;
      fields.push(await bcrypt.hash(clean(req.body.password), 10));
    }
    const [result] = await pool.query(`${sql} WHERE id = ?`, [...fields, id]);
    if (!result.affectedRows) return res.status(404).json({ error: "User not found." });
    res.json({ message: "Account updated." });
  } catch (err) {
    if (duplicate(err, res)) return;
    console.error(err);
    res.status(500).json({ error: "Could not update the account." });
  }
});

// Activate or deactivate. Deactivating also logs the person out everywhere.
router.patch("/:id/status", async (req, res) => {
  const id = Number(req.params.id);
  const active = !!req.body.is_active;
  if (id === req.user.id && !active) {
    return res.status(400).json({ error: "You can't deactivate your own account." });
  }
  try {
    const [result] = await pool.query(`UPDATE users SET is_active = ? WHERE id = ?`, [
      active ? 1 : 0,
      id,
    ]);
    if (!result.affectedRows) return res.status(404).json({ error: "User not found." });
    if (!active) await pool.query(`DELETE FROM sessions WHERE user_id = ?`, [id]);
    res.json({ message: active ? "Account activated." : "Account deactivated." });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Could not change the account status." });
  }
});

module.exports = router;
