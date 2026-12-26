/**
 * Make the demo data from seed-demo.mjs safe on a site that is open to the public. The password
 * and coupon codes it uses are written in this repository, so anyone who reads it could sign in
 * as a demo customer or use the discounts.
 *
 *   DATABASE_URL="<online url>" npm run db:lock-demo
 *
 * Demo customers who still have the demo password get a random one and are signed out, and the demo
 * coupons are switched off. Nothing is deleted. It is safe to run more than once.
 */
import "dotenv/config";
import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import pg from "pg";

const DEMO_PASSWORD = "demo1234";
const DEMO_PHONES = [
    "01711000101", "01811000202", "01911000303", "01611000404", "01511000505", "01311000606", "01711000707", "01811000808",
];
const DEMO_COUPONS = ["EID25", "BRIDAL5000", "PUJA15"];

const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
await db.connect();
console.log(`Database: ${db.database} on ${db.host}`);

try {
    await db.query("BEGIN");

    const { rows: customers } = await db.query("SELECT id, password FROM users WHERE phone = ANY($1) AND is_admin = false", [DEMO_PHONES]);
    let locked = 0;
    for (const { id, password } of customers) {
        if (!(await bcrypt.compare(DEMO_PASSWORD, password))) continue;
        const hash = await bcrypt.hash(randomBytes(24).toString("base64url"), 12);
        await db.query("UPDATE users SET password = $1, updated_at = now() WHERE id = $2", [hash, id]);
        await db.query("DELETE FROM api_tokens WHERE user_id = $1", [id]);
        locked++;
    }

    const { rows: coupons } = await db.query(
        "UPDATE coupons SET is_active = false, updated_at = now() WHERE code = ANY($1) AND is_active RETURNING code",
        [DEMO_COUPONS]
    );

    await db.query("COMMIT");
    console.log(`Demo customers with the demo password: ${locked} (now a random password)`);
    console.log(`Demo coupons switched off: ${coupons.map((c) => c.code).join(", ") || "none were on"}`);
} catch (error) {
    await db.query("ROLLBACK");
    console.error("Nothing was changed:", error.message);
    process.exitCode = 1;
} finally {
    await db.end();
}
