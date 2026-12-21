// Set (or create) an admin user's password in the database.
//
// Usage (from the backend/ folder):
//   ADMIN_EMAIL="admin@noorbanu.com" ADMIN_PASSWORD="your-new-pass" node scripts/set-admin-password.mjs
//
// If a user with that email exists, its password is updated and is_admin is set true.
// If not, a new admin user is created. Uses DATABASE_URL from .env.

import "dotenv/config";
import bcrypt from "bcryptjs";
import pg from "pg";

const email = process.env.ADMIN_EMAIL;
const password = process.env.ADMIN_PASSWORD;

if (!email || !password) {
  console.error("Set ADMIN_EMAIL and ADMIN_PASSWORD. Example:");
  console.error('  ADMIN_EMAIL="admin@noorbanu.com" ADMIN_PASSWORD="your-new-pass" node scripts/set-admin-password.mjs');
  process.exit(1);
}

const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
await db.connect();

const hash = await bcrypt.hash(password, 10);
const existing = await db.query("SELECT id FROM users WHERE email = $1", [email]);

if (existing.rows.length) {
  await db.query(
    "UPDATE users SET password = $1, is_admin = true, updated_at = now() WHERE email = $2",
    [hash, email]
  );
  console.log(`Updated password for existing admin: ${email}`);
} else {
  await db.query(
    "INSERT INTO users (name, email, password, is_admin, created_at, updated_at) VALUES ($1, $2, $3, true, now(), now())",
    ["Admin", email, hash]
  );
  console.log(`Created new admin: ${email}`);
}

await db.end();
