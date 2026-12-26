// Set (or create) an admin user's password in the database.
//
// Usage (from the backend/ folder):
//   ADMIN_EMAIL="admin@noorbanu.com" ADMIN_PASSWORD="your-new-pass" node scripts/set-admin-password.mjs
//
// If a user with that email exists, its password is updated and is_admin is set true.
// If not, a new admin user is created. Uses DATABASE_URL from .env.
// Everyone signed in with that account is signed out, so an old session can't be used any more.

import "dotenv/config";
import bcrypt from "bcryptjs";
import pg from "pg";

const MIN_LENGTH = 12;
const email = process.env.ADMIN_EMAIL?.trim();
// The login form ignores spaces around the password, so they can't be part of it.
const password = process.env.ADMIN_PASSWORD?.trim();

if (!email || !password) {
  console.error("Set ADMIN_EMAIL and ADMIN_PASSWORD. Example:");
  console.error('  ADMIN_EMAIL="admin@noorbanu.com" ADMIN_PASSWORD="your-new-pass" node scripts/set-admin-password.mjs');
  process.exit(1);
}
if (password.length < MIN_LENGTH) {
  console.error(`The admin password must be at least ${MIN_LENGTH} characters. Nothing was changed.`);
  process.exit(1);
}

const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
await db.connect();

try {
  const hash = await bcrypt.hash(password, 12);
  await db.query("BEGIN");
  // The login form ignores upper and lower case in the email, so do the same here.
  const { rows } = await db.query("SELECT id FROM users WHERE lower(email) = lower($1) ORDER BY id LIMIT 1", [email]);

  if (rows.length) {
    await db.query("UPDATE users SET password = $1, is_admin = true, updated_at = now() WHERE id = $2", [hash, rows[0].id]);
    const { rowCount } = await db.query("DELETE FROM api_tokens WHERE user_id = $1", [rows[0].id]);
    await db.query("COMMIT");
    console.log(`Updated password for existing admin: ${email} (signed out ${rowCount} old session${rowCount === 1 ? "" : "s"})`);
  } else {
    await db.query(
      "INSERT INTO users (name, email, password, is_admin, created_at, updated_at) VALUES ($1, $2, $3, true, now(), now())",
      ["Admin", email, hash]
    );
    await db.query("COMMIT");
    console.log(`Created new admin: ${email}`);
  }
} catch (error) {
  await db.query("ROLLBACK");
  console.error("Nothing was changed:", error.message);
  process.exitCode = 1;
} finally {
  await db.end();
}
