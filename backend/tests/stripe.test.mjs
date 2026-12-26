// Card-payment plumbing: Australian-phone COD orders, the Stripe webhook marking a card order
// paid, and what happens to card orders nobody pays for. The webhook signature is generated
// locally with the Stripe library, and Stripe's API is played by a small local server — no Stripe
// account or network call is needed.
import { after, before, beforeEach, describe, test } from "node:test";
import assert from "node:assert/strict";
import Stripe from "stripe";
import { adminSession, db, get, insert, one, patch, post, resetDb, startStripeMock, until, BASE_URL } from "./helpers.mjs";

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
    async function makeCardOrder(intentId, overrides = {}) {
        return insert("orders", {
            order_number: "NB000777", customer_name: "Mia Taylor", customer_phone: "0412345678",
            shipping_address: "1 King Street", city: "Sydney", shipping_area: "inside_dhaka",
            subtotal: 40, discount: 0, shipping_cost: 10, total: 50,
            payment_method: "card", payment_status: "unpaid", status: "pending", payment_intent_id: intentId,
            ...overrides,
        });
    }

    /** Send a correctly signed event, as Stripe would. */
    async function sendEvent(type, intentId) {
        const payload = JSON.stringify({ id: "evt_1", type, data: { object: { id: intentId } } });
        const header = stripe.webhooks.generateTestHeaderString({ payload, secret: WEBHOOK_SECRET });
        const r = await fetch(`${BASE_URL}/api/webhooks/stripe`, {
            method: "POST",
            headers: { "Content-Type": "application/json", "stripe-signature": header },
            body: payload,
        });
        assert.equal(r.status, 200, await r.text());
        return one("SELECT payment_status, status FROM orders WHERE payment_intent_id = $1", [intentId]);
    }

    test("payment_intent.succeeded marks the order paid and confirmed", async () => {
        await makeCardOrder("pi_test_123");
        assert.deepEqual(await sendEvent("payment_intent.succeeded", "pi_test_123"), { payment_status: "paid", status: "confirmed" });
    });

    test("a repeated payment_intent.succeeded doesn't undo later changes", async () => {
        for (const [i, state] of [
            { payment_status: "paid", status: "shipped" },
            { payment_status: "paid", status: "delivered" },
            { payment_status: "paid", status: "cancelled" },
            { payment_status: "refunded", status: "returned" },
        ].entries()) {
            await makeCardOrder(`pi_again_${i}`, { order_number: `NB00080${i}`, ...state });
            assert.deepEqual(await sendEvent("payment_intent.succeeded", `pi_again_${i}`), state);
        }
    });

    test("a payment for an order that was cancelled is recorded, without reviving the order", async () => {
        await makeCardOrder("pi_test_321", { status: "cancelled" });
        assert.deepEqual(await sendEvent("payment_intent.succeeded", "pi_test_321"), { payment_status: "paid", status: "cancelled" });
    });

    test("a late payment_intent.payment_failed doesn't make a paid order unpaid", async () => {
        await makeCardOrder("pi_test_654", { payment_status: "paid", status: "confirmed" });
        assert.deepEqual(await sendEvent("payment_intent.payment_failed", "pi_test_654"), { payment_status: "paid", status: "confirmed" });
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

describe("card orders", () => {
    let stripeApi;
    before(async () => { stripeApi = await startStripeMock(); });
    after(() => stripeApi.close());
    beforeEach(() => {
        stripeApi.intents.clear();
        stripeApi.failCreate = false;
    });

    const stock = async () => (await one("SELECT stock FROM products WHERE id = $1", [product.id])).stock;
    const state = async (id) => {
        const row = await one("SELECT status, payment_status FROM orders WHERE id = $1", [id]);
        return `${row.status}/${row.payment_status}`;
    };
    const cancel = (client_secret) => post("/api/checkout/payment-intent/cancel", { client_secret });

    /** Order 2 of the 5 pieces by card, up to the point where the card form opens. */
    async function startCardOrder(overrides = {}) {
        const res = await post("/api/checkout/payment-intent", order({ items: [{ product_id: product.id, quantity: 2 }], ...overrides }));
        assert.equal(res.status, 201, JSON.stringify(res.body));
        const row = await one("SELECT id, payment_intent_id FROM orders ORDER BY id DESC LIMIT 1");
        return { id: row.id, intent: row.payment_intent_id, secret: res.body.client_secret };
    }

    /** Make an order look as if nothing happened to it for this long, then visit the shop. */
    async function visitShopAfter(minutes) {
        await db.query("UPDATE orders SET updated_at = now() - make_interval(mins => $1)", [minutes]);
        assert.equal((await get("/api/products")).status, 200);
    }

    test("holds the items while the customer pays", async () => {
        const { id, intent, secret } = await startCardOrder();
        assert.equal(secret, `${intent}_secret_mock`);
        assert.equal(await state(id), "pending/unpaid");
        assert.equal(await stock(), 3);
    });

    test("gives the items and the coupon back when Stripe can't start the payment", async () => {
        await insert("coupons", { code: "ONCE", type: "fixed", value: 5, usage_limit: 1 });
        stripeApi.failCreate = true;
        const res = await post("/api/checkout/payment-intent", order({ coupon_code: "ONCE" }));
        assert.equal(res.status, 502);
        const row = await one("SELECT id FROM orders");
        assert.equal(await state(row.id), "cancelled/unpaid");
        assert.equal(await stock(), 5);
        assert.equal((await one("SELECT used_count FROM coupons")).used_count, 0);
    });

    test("closing the card form cancels the order and its payment", async () => {
        const { id, intent, secret } = await startCardOrder();
        assert.equal((await cancel(`${intent}_secret_guessed`)).status, 404); // somebody else's payment
        assert.equal((await cancel("nonsense")).status, 404);
        assert.equal(await state(id), "pending/unpaid");

        assert.equal((await cancel(secret)).body.data.status, "cancelled");
        assert.equal(await state(id), "cancelled/unpaid");
        assert.equal(stripeApi.intents.get(intent), "canceled");
        assert.equal(await stock(), 5);

        assert.equal((await cancel(secret)).body.data.status, "cancelled"); // a second click changes nothing
        assert.equal(await stock(), 5);
    });

    test("closing the card form just after paying keeps the order", async () => {
        const { id, intent, secret } = await startCardOrder();
        stripeApi.intents.set(intent, "succeeded"); // the webhook hasn't arrived yet
        assert.equal((await cancel(secret)).body.data.status, "paid");
        assert.equal(await state(id), "confirmed/paid");
        assert.equal(await stock(), 3);
    });

    test("an order left unpaid is cancelled after 30 minutes", async () => {
        await insert("coupons", { code: "ONCE", type: "fixed", value: 5, usage_limit: 1 });
        const { id, intent } = await startCardOrder({ coupon_code: "ONCE" });
        assert.equal((await one("SELECT used_count FROM coupons")).used_count, 1);

        await visitShopAfter(29);
        assert.equal(await until(async () => (await state(id)) !== "pending/unpaid", 500), false);

        await visitShopAfter(31);
        assert.ok(await until(async () => (await state(id)) === "cancelled/unpaid"));
        assert.equal(await stock(), 5);
        assert.equal(stripeApi.intents.get(intent), "canceled");
        assert.equal((await one("SELECT used_count FROM coupons")).used_count, 0);
    });

    test("many visits at once give the items back only once", async () => {
        const { id } = await startCardOrder();
        await db.query("UPDATE orders SET updated_at = now() - interval '1 hour'");
        const items = [{ product_id: product.id, quantity: 1 }];
        await Promise.all(Array.from({ length: 12 }, (_, i) =>
            i % 2 ? get(`/api/products/${product.id}`) : post("/api/checkout/quote", { items })));
        assert.ok(await until(async () => (await state(id)) === "cancelled/unpaid"));
        assert.equal(await stock(), 5);
    });

    test("only unpaid card orders are cancelled", async () => {
        const paid = await startCardOrder();
        await db.query("UPDATE orders SET payment_status = 'paid', status = 'confirmed' WHERE id = $1", [paid.id]);
        await post("/api/orders", order());
        const cod = await one("SELECT id FROM orders ORDER BY id DESC LIMIT 1");
        const abandoned = await startCardOrder();

        await visitShopAfter(60);
        assert.ok(await until(async () => (await state(abandoned.id)) === "cancelled/unpaid"));
        assert.equal(await state(paid.id), "confirmed/paid");
        assert.equal(await state(cod.id), "pending/unpaid");
    });

    test("asks Stripe first: a paid order goes ahead, and one being processed waits", async () => {
        const paid = await startCardOrder();
        const waiting = await startCardOrder();
        stripeApi.intents.set(paid.intent, "succeeded"); // its webhook never arrived
        stripeApi.intents.set(waiting.intent, "processing");

        await visitShopAfter(60);
        assert.ok(await until(async () => (await state(paid.id)) === "confirmed/paid"));
        assert.ok(await until(async () => (await one("SELECT updated_at > now() - interval '1 minute' AS tried FROM orders WHERE id = $1", [waiting.id])).tried));
        assert.equal(await state(waiting.id), "pending/unpaid");
        assert.equal(await stock(), 1);
    });

    test("an order the admin cancels can't be paid, and one they reopen is Cash on Delivery", async () => {
        const cookie = await adminSession();
        const { id, intent } = await startCardOrder();
        await patch(`/api/admin/orders/${id}`, { status: "cancelled" }, { cookie });
        assert.equal(stripeApi.intents.get(intent), "canceled");
        assert.equal(await stock(), 5);

        const res = await patch(`/api/admin/orders/${id}`, { status: "pending" }, { cookie });
        assert.match(res.body.message, /Cash on Delivery/);
        assert.equal(res.body.data.payment_method, "cod");
        assert.equal(await stock(), 3);
        // …so it isn't cancelled again for being unpaid.
        await visitShopAfter(60);
        assert.equal(await until(async () => (await state(id)) !== "pending/unpaid", 500), false);
    });

    test("a double click on Cancel gives the items back once", async () => {
        const cookie = await adminSession();
        const { id } = await startCardOrder();
        // Hold the order until both requests are waiting for it, so they really overlap.
        const holder = await db.connect();
        await holder.query("BEGIN");
        await holder.query("SELECT 1 FROM orders WHERE id = $1 FOR UPDATE", [id]);
        const clicks = [1, 2].map(() => patch(`/api/admin/orders/${id}`, { status: "cancelled" }, { cookie }));
        const waiting = "SELECT count(*)::int AS n FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'";
        const overlapped = await until(async () => (await one(waiting)).n === 2);
        await holder.query("COMMIT");
        holder.release();
        await Promise.all(clicks);
        assert.ok(overlapped);
        assert.equal(await state(id), "cancelled/unpaid");
        assert.equal(await stock(), 5);
    });

    test("tells the admin when the order they cancel was already paid", async () => {
        const cookie = await adminSession();
        const { id, intent } = await startCardOrder();
        stripeApi.intents.set(intent, "succeeded");
        const res = await patch(`/api/admin/orders/${id}`, { status: "cancelled" }, { cookie });
        assert.match(res.body.message, /refund/);
        assert.equal(res.body.data.payment_status, "paid");
        assert.equal(await state(id), "cancelled/paid");
    });
});
