// Card-payment plumbing: Australian-phone COD orders, and the Stripe webhook
// marking a card order paid. The webhook signature is generated locally with the
// Stripe library — no Stripe account or network call is needed.
import { after, beforeEach, describe, test } from "node:test";
import assert from "node:assert/strict";
import Stripe from "stripe";
import { db, insert, one, post, resetDb, BASE_URL } from "./helpers.mjs";

const WEBHOOK_SECRET = process.env.STRIPE_WEBHOOK_SECRET || "whsec_test_secret";
const stripe = new Stripe("sk_test_dummy_key_for_signing_only");

let product;

beforeEach(async () => {
    await resetDb();
    const cat = await insert("categories", { name: "Kurtis", slug: "kurtis" });
    product = await insert("products", { category_id: cat.id, name: "Kurti", slug: "kurti", price: 40, stock: 5 });
    for (const [key, value] of [["shipping_inside_dhaka", "10"], ["shipping_outside_dhaka", "15"], ["free_shipping_threshold", "150"]]) {
        await insert("site_settings", { key, value });
    }
});

after(() => db.end());

const order = (o = {}) => ({
    customer_name: "Mia Taylor",
    customer_phone: "0412 345 678",
    shipping_address: "1 King Street",
    city: "Sydney",
    shipping_area: "inside_dhaka",
    items: [{ product_id: product.id, quantity: 1 }],
    ...o,
});

describe("Cash on Delivery with an Australian phone number", () => {
    test("accepts an AU mobile number and creates a COD order", async () => {
        const res = await post("/api/orders", order());
        assert.equal(res.status, 201, JSON.stringify(res.body));
        const row = await one("SELECT payment_method, payment_status FROM orders LIMIT 1");
        assert.equal(row.payment_method, "cod");
        assert.equal(row.payment_status, "unpaid");
    });

    test("is refused when cod_enabled is 0", async () => {
        await insert("site_settings", { key: "cod_enabled", value: "0" });
        const res = await post("/api/orders", order());
        assert.equal(res.status, 403);
        assert.equal((await one("SELECT count(*)::int AS n FROM orders")).n, 0);
    });

    test("still rejects an obviously invalid phone", async () => {
        const res = await post("/api/orders", order({ customer_phone: "abc" }));
        assert.equal(res.status, 422);
    });
});

describe("Stripe webhook", () => {
    async function makeCardOrder(intentId) {
        return insert("orders", {
            order_number: "NB000777", customer_name: "Mia Taylor", customer_phone: "0412345678",
            shipping_address: "1 King Street", city: "Sydney", shipping_area: "inside_dhaka",
            subtotal: 40, discount: 0, shipping_cost: 10, total: 50,
            payment_method: "card", payment_status: "unpaid", status: "pending", payment_intent_id: intentId,
        });
    }

    test("payment_intent.succeeded marks the order paid and confirmed", async () => {
        await makeCardOrder("pi_test_123");
        const payload = JSON.stringify({ id: "evt_1", type: "payment_intent.succeeded", data: { object: { id: "pi_test_123" } } });
        const header = stripe.webhooks.generateTestHeaderString({ payload, secret: WEBHOOK_SECRET });

        const r = await fetch(`${BASE_URL}/api/webhooks/stripe`, {
            method: "POST",
            headers: { "Content-Type": "application/json", "stripe-signature": header },
            body: payload,
        });
        assert.equal(r.status, 200, await r.text());

        const row = await one("SELECT payment_status, status FROM orders WHERE payment_intent_id = 'pi_test_123'");
        assert.equal(row.payment_status, "paid");
        assert.equal(row.status, "confirmed");
    });

    test("rejects a forged signature", async () => {
        await makeCardOrder("pi_test_456");
        const r = await fetch(`${BASE_URL}/api/webhooks/stripe`, {
            method: "POST",
            headers: { "Content-Type": "application/json", "stripe-signature": "t=1,v1=forged" },
            body: JSON.stringify({ type: "payment_intent.succeeded", data: { object: { id: "pi_test_456" } } }),
        });
        assert.equal(r.status, 400);
        const row = await one("SELECT payment_status FROM orders WHERE payment_intent_id = 'pi_test_456'");
        assert.equal(row.payment_status, "unpaid"); // unchanged — forged event ignored
    });
});
