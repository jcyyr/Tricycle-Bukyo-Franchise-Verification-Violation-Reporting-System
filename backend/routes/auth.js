const express = require("express");
const bcrypt = require("bcryptjs");
const pool = require("../db");
const { requireAuth, createSession, deleteSession } = require("../middleware/auth");

const router = express.Router();

// Slows down password guessing: after 5 wrong tries for the same email,
// that email is locked for 15 minutes. (Kept in memory: resets when the
// server restarts.)
const MAX_TRIES = 5;
const LOCK_MINUTES = 15;
const failedTries = new Map(); // email -> { count, lockedUntil }

const isLocked = (email) => {
  const entry = failedTries.get(email);
  return entry && entry.lockedUntil && entry.lockedUntil > Date.now();
};

const recordFailure = (email) => {
  const entry = failedTries.get(email) || { count: 0, lockedUntil: 0 };
  entry.count += 1;
  if (entry.count >= MAX_TRIES) {
    entry.lockedUntil = Date.now() + LOCK_MINUTES * 60 * 1000;
    entry.count = 0;
  }
  failedTries.set(email, entry);
};

// LOG IN: POST /api/auth/login  { email, password }
// Returns the user and a session token. The web app sends the token with
// every request afterwards.
router.post("/login", async (req, res) => {
  try {
    const email = String(req.body.email || "").trim().toLowerCase();
    const password = String(req.body.password || "");

    if (!email || !password) {
      return res
        .status(400)
        .json({ error: "Enter your email address and password." });
    }
    if (isLocked(email)) {
      return res.status(429).json({
        error: `Too many wrong attempts. Try again in ${LOCK_MINUTES} minutes.`,
      });
    }

    const [[user]] = await pool.query(
      `SELECT id, full_name, email, role, password_hash, is_active
       FROM users WHERE LOWER(email) = ?`,
      [email],
    );

    // Same message for a wrong email or a wrong password, so nobody can
    // find out which email addresses have accounts.
    const ok = user && (await bcrypt.compare(password, user.password_hash));
    if (!ok) {
      recordFailure(email);
      return res.status(401).json({ error: "Incorrect email or password." });
    }
    if (!user.is_active) {
      return res.status(403).json({
        error: "This account is deactivated. Contact the System Administrator.",
      });
    }

    failedTries.delete(email);
    const token = await createSession(user.id);

    res.json({
      token,
      user: {
        id: user.id,
        full_name: user.full_name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// WHO AM I: GET /api/auth/me  (checks that the session is still valid)
router.get("/me", requireAuth(), (req, res) => {
  res.json({ user: req.user });
});

// LOG OUT: POST /api/auth/logout  (ends the session on the server too)
router.post("/logout", requireAuth(), async (req, res) => {
  try {
    await deleteSession(req.token);
    res.json({ message: "Logged out" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
