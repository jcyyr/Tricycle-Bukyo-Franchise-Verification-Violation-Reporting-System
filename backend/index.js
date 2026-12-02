require("dotenv").config({ path: require("path").join(__dirname, ".env") });
const express = require("express");
const cors = require("cors");
const pool = require("./db");

const app = express();
app.use(cors());
app.use(express.json());

app.get("/", (req, res) => {
  res.send("Server is running");
});

app.get("/api/db-test", async (req, res) => {
  try {
    const [rows] = await pool.query("SELECT 1 + 1 AS result");
    res.json({ message: "Database connected", rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Each area of the system has its own file in the routes folder.
// requireAuth(...) is the role-based access control: only a logged-in user
// with one of the listed roles gets in. Everyone else gets 401 or 403.
const { requireAuth } = require("./middleware/auth");

app.use("/api/auth", require("./routes/auth")); // login is open to everyone
app.use("/api/users", requireAuth("admin"), require("./routes/users"));
app.use("/api/admin", requireAuth("admin"), require("./routes/admin"));
app.use(
  "/api/franchises",
  requireAuth("sp_personnel", "admin"),
  require("./routes/franchises"),
);
app.use(
  "/api/violations",
  requireAuth("sp_personnel", "treasury", "admin"),
  require("./routes/violations"),
);
app.use(
  "/api/verify",
  requireAuth("tops_officer", "admin"),
  require("./routes/verify"),
);

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
