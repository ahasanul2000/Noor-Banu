// One-time: convert all stored money from Bangladeshi Taka to Australian Dollars.
//
// Usage (from backend/):
//   node scripts/convert-prices-to-aud.mjs            # uses rate 80 (1 AUD = 80 BDT)
//   RATE=85 node scripts/convert-prices-to-aud.mjs    # custom rate
//
// Divides product, order and coupon amounts by RATE (rounded to 2 decimals).
// Shipping fees are NOT divided (a tiny divided fee is meaningless) — they are
// set to sensible AUD defaults you can change in admin → settings.
// Safe to interrupt; runs in a transaction. Refuses to run twice (sets a flag).

import "dotenv/config";
import pg from "pg";

const RATE = Number(process.env.RATE || 80);
if (!(RATE > 0)) {
  console.error("RATE must be a positive number.");
  process.exit(1);
}

const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
await db.connect();

try {
  await db.query("BEGIN");

  // Guard: don't convert twice.
  const flag = await db.query("SELECT value FROM site_settings WHERE key = 'currency_converted_to_aud'");
  if (flag.rows.length && flag.rows[0].value === "1") {
    console.log("Already converted to AUD (flag set). Nothing to do.");
    await db.query("ROLLBACK");
    await db.end();
    process.exit(0);
  }

  const div = `/ ${RATE}`;
  const r2 = (expr) => `ROUND((${expr})::numeric, 2)`;

  // Catalogue
  await db.query(`UPDATE products SET price = ${r2(`price ${div}`)}`);
  await db.query(`UPDATE products SET sale_price = ${r2(`sale_price ${div}`)} WHERE sale_price IS NOT NULL`);

  // Orders (demo history — keep dashboard totals consistent)
  await db.query(`UPDATE orders SET subtotal = ${r2(`subtotal ${div}`)}, discount = ${r2(`discount ${div}`)}, shipping_cost = ${r2(`shipping_cost ${div}`)}, total = ${r2(`total ${div}`)}`);
  await db.query(`UPDATE order_items SET unit_price = ${r2(`unit_price ${div}`)}, line_total = ${r2(`line_total ${div}`)}`);

  // Coupons: only fixed-amount value is money; percentage stays as-is.
  await db.query(`UPDATE coupons SET value = ${r2(`value ${div}`)} WHERE type = 'fixed'`);
  await db.query(`UPDATE coupons SET min_order_amount = ${r2(`min_order_amount ${div}`)}`);
  await db.query(`UPDATE coupons SET max_discount = ${r2(`max_discount ${div}`)} WHERE max_discount IS NOT NULL`);

  // Shipping fees → sensible AUD defaults (change these in admin → settings).
  const setSetting = (key, value) =>
    db.query(
      `INSERT INTO site_settings (key, value) VALUES ($1, $2)
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
      [key, value]
    );
  await setSetting("shipping_inside_dhaka", "9.95");   // Metro
  await setSetting("shipping_outside_dhaka", "14.95");  // Regional
  // free_shipping_threshold: convert if it was a Taka amount, else leave.
  const thr = await db.query("SELECT value FROM site_settings WHERE key = 'free_shipping_threshold'");
  if (thr.rows.length && Number(thr.rows[0].value) > 0) {
    await setSetting("free_shipping_threshold", String(Math.round((Number(thr.rows[0].value) / RATE) * 100) / 100));
  }

  await setSetting("currency_converted_to_aud", "1");

  await db.query("COMMIT");
  console.log(`Converted all money to AUD at 1 AUD = ${RATE} BDT.`);
  console.log("Shipping set to Metro A$9.95 / Regional A$14.95 — adjust in admin → settings.");
} catch (e) {
  await db.query("ROLLBACK");
  console.error("Failed, rolled back:", e.message);
  process.exitCode = 1;
}

await db.end();
