const crypto = require("crypto");
const pool = require("../db");

// How long a login lasts before the user must sign in again
const SESSION_HOURS = 12;

const hashToken = (token) =>
  crypto.createHash("sha256").update(token).digest("hex");

// Makes a new session for a user and returns the token for the browser
async function createSession(userId) {
  const token = crypto.randomBytes(32).toString("hex");
  await pool.query(
    `INSERT INTO sessions (token_hash, user_id, expires_at)
     VALUES (?, ?, DATE_ADD(NOW(), INTERVAL ? HOUR))`,
    [hashToken(token), userId, SESSION_HOURS],
  );
  // Tidy up old sessions while we're here
  await pool.query("DELETE FROM sessions WHERE expires_at < NOW()");
  return token;
}

async function deleteSession(token) {
  await pool.query("DELETE FROM sessions WHERE token_hash = ?", [
    hashToken(token),
  ]);
}

// Reads "Authorization: Bearer <token>" from the request
const readToken = (req) => {
  const header = req.get("Authorization") || "";
  const match = header.match(/^Bearer\s+([a-f0-9]{64})$/i);
  return match ? match[1].toLowerCase() : null;
};

// Route guard. Usage: router.use(requireAuth("sp_personnel", "admin"))
// No roles listed = any logged-in user.
// Puts the logged-in user in req.user for the route to use.
function requireAuth(...roles) {
  return async (req, res, next) => {
    try {
      const token = readToken(req);
      if (!token) {
        return res.status(401).json({ error: "Please log in." });
      }

      const [[user]] = await pool.query(
        `SELECT u.id, u.full_name, u.email, u.role
         FROM sessions s JOIN users u ON u.id = s.user_id
         WHERE s.token_hash = ? AND s.expires_at > NOW() AND u.is_active = 1`,
        [hashToken(token)],
      );
      if (!user) {
        return res
          .status(401)
          .json({ error: "Your session has ended. Please log in again." });
      }
      if (roles.length && !roles.includes(user.role)) {
        return res
          .status(403)
          .json({ error: "Your account is not allowed to do this." });
      }

      req.user = user;
      req.token = token;
      next();
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  };
}

module.exports = { requireAuth, createSession, deleteSession, SESSION_HOURS };
