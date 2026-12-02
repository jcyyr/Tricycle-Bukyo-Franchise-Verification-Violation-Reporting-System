// Creates (or resets) the four demo accounts shown on the login page.
// Run from the project folder:   node backend/database/seed-demo-users.js
//
// FOR DEMOS AND TESTING ONLY. The password "0000" is shared and public.
// Never run this on the real City Hall server.
require("dotenv").config({ path: require("path").join(__dirname, "..", ".env") });
const bcrypt = require("bcryptjs");
const pool = require("../db");

const DEMO_PASSWORD = "0000";

const accounts = [
  { employee_id: "DEMO-ADMIN", full_name: "System Administrator", email: "systemadmin@tagaytayfranchise.demo", role: "admin" },
  { employee_id: "DEMO-SP", full_name: "SP Personnel", email: "sp.personnel@tagaytayfranchise.demo", role: "sp_personnel" },
  { employee_id: "DEMO-TOPS", full_name: "TOPS Field Officer", email: "tops@tagaytayfranchise.demo", role: "tops_officer" },
  { employee_id: "DEMO-TREASURY", full_name: "Treasury Personnel", email: "treasury@tagaytayfranchise.demo", role: "treasury" },
];

(async () => {
  const hash = await bcrypt.hash(DEMO_PASSWORD, 10);
  for (const a of accounts) {
    await pool.query(
      `INSERT INTO users (employee_id, full_name, email, password_hash, role, is_active)
       VALUES (?, ?, ?, ?, ?, 1)
       ON DUPLICATE KEY UPDATE full_name = VALUES(full_name), email = VALUES(email),
         password_hash = VALUES(password_hash), role = VALUES(role), is_active = 1`,
      [a.employee_id, a.full_name, a.email, hash, a.role],
    );
    console.log(`Ready: ${a.email} (${a.role})`);
  }
  await pool.end();
})().catch(async (err) => {
  console.error(err.message);
  await pool.end();
  process.exit(1);
});
