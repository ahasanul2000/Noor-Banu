// E-mails about orders and messages. A local server plays Resend, so nothing is really sent.
import { after, before, beforeEach, describe, test } from "node:test";
import assert from "node:assert/strict";
import Stripe from "stripe";
import { BASE_URL, CUSTOMER, db, insert, one, post, resetDb, startEmailMock, startStripeMock, until } from "./helpers.mjs";

let email;
let product;

before(async () => { email = await startEmailMock(); });
after(async () => {
    await email.close();
    await db.end();
});

beforeEach(async () => {
    await resetDb();
    email.failures = 0;
    const category = await insert("categories", { name: "Kurtis", slug: "kurtis" });
    product = await insert("products", { category_id: category.id, name: "Silk <b>Kurti</b>", slug: "kurti", price: 39.5, variants: [{ size: "M", stock: 9 }] });
    for (const [key, value] of [
        ["shipping_inside_dhaka", "10"], ["contact_email", "hello@shop.example"], ["order_alert_email", "owner@shop.example"],
    ]) await insert("site_settings", { key, value });
});

const order = (overrides = {}) => ({ ...CUSTOMER, items: [{ product_id: product.id, size: "M", quantity: 2 }], ...overrides });
/** Wait until `count` e-mails about this order (or message) are in, and a little longer for any that shouldn't come. */
async function mailsAbout(name, count) {
    const about = () => email.mails.filter((mail) => mail.key.includes(name));
    await until(() => about().length >= count, 8000);
    await new Promise((resolve) => setTimeout(resolve, 300));
    assert.deepEqual(about().map((mail) => mail.key), [...new Set(about().map((mail) => mail.key))]);
    assert.equal(about().length, count, JSON.stringify(about()));
    return about();
}

describe("order e-mails", () => {
    test("Cash on Delivery: one to the customer and one to the shop", async () => {
        const res = await post("/api/orders", order({ customer_name: "Mia <script>", note: "Leave at the\ndoor & ring" }));
        assert.equal(res.status, 201, JSON.stringify(res.body));
        assert.equal(res.body.email_confirmation, true);
        const number = res.body.data.order_number;

        const [customer, shop] = await mailsAbout(number, 2);
        assert.deepEqual(customer.to, ["mia@example.com"]);
        assert.equal(customer.from, "Noor Banu <orders@example.com>");
        assert.equal(customer.reply_to, "hello@shop.example");
        assert.equal(customer.subject, `Your Noor Banu order ${number}`);
        for (const part of ["2 × Silk <b>Kurti</b> · Size M: A$79.00", "Delivery (Metro): A$10.00", "Total: A$89.00", "A$89.00 ready in cash",
            "Unit 4, 12 King Street\nSydney NSW 2000\n0412345678", "2–5 business days", `/track-order?order=${number}&phone=0412345678`]) {
            assert.ok(customer.text.includes(part), `${part}\n---\n${customer.text}`);
        }
        assert.ok(customer.html.includes("Mia &lt;script&gt;") && customer.html.includes("Silk &lt;b&gt;Kurti&lt;/b&gt;"));
        assert.ok(!/<script|<b>/.test(customer.html));

        assert.deepEqual(shop.to, ["owner@shop.example"]);
        assert.equal(shop.reply_to, "mia@example.com");
        assert.equal(shop.subject, `New order ${number}: A$89.00, Cash on Delivery`);
        assert.ok(shop.text.includes("Leave at the\ndoor & ring"));
        assert.ok(shop.html.includes("Leave at the<br>door &amp; ring"));
        assert.ok(shop.text.includes("/admin/orders/1"));
    });

    test("without a separate address the shop's contact address gets the alert, and without any nobody does", async () => {
        await db.query("UPDATE site_settings SET value = '' WHERE key = 'order_alert_email'");
        let { order_number } = (await post("/api/orders", order())).body.data;
        assert.deepEqual((await mailsAbout(order_number, 2)).map((mail) => mail.to[0]), ["mia@example.com", "hello@shop.example"]);

        await db.query("UPDATE site_settings SET value = '' WHERE key = 'contact_email'");
        ({ order_number } = (await post("/api/orders", order())).body.data);
        const [customer] = await mailsAbout(order_number, 1);
        assert.equal(customer.reply_to, undefined);
        assert.match(customer.text, /Send us a message: http\S+\/contact/);
    });

    test("a failed e-mail is tried again and doesn't stop the order", async () => {
        email.failures = 2;
        const res = await post("/api/orders", order());
        assert.equal(res.status, 201);
        await mailsAbout(res.body.data.order_number, 2);
    });
});

describe("card orders", () => {
    let stripeApi;
    before(async () => { stripeApi = await startStripeMock(); });
    after(() => stripeApi.close());
    beforeEach(() => stripeApi.intents.clear());

    const stripe = new Stripe("sk_test_dummy_key_for_signing_only");
    async function paid(intent) {
        const payload = JSON.stringify({ id: "evt_1", type: "payment_intent.succeeded", data: { object: { id: intent } } });
        const secret = process.env.STRIPE_WEBHOOK_SECRET || "whsec_test_secret";
        const res = await fetch(`${BASE_URL}/api/webhooks/stripe`, {
            method: "POST",
            headers: { "Content-Type": "application/json", "stripe-signature": stripe.webhooks.generateTestHeaderString({ payload, secret }) },
            body: payload,
        });
        assert.equal(res.status, 200, await res.text());
    }
    async function startCardOrder() {
        const res = await post("/api/checkout/payment-intent", order());
        assert.equal(res.status, 201, JSON.stringify(res.body));
        assert.equal(res.body.email_confirmation, true);
        return one("SELECT id, order_number, payment_intent_id AS intent FROM orders ORDER BY id DESC LIMIT 1");
    }

    test("nothing is sent before the payment, and one e-mail each after it", async () => {
        const { order_number, intent } = await startCardOrder();
        await mailsAbout(order_number, 0);

        await Promise.all([paid(intent), paid(intent), paid(intent)]); // Stripe may repeat itself
        await paid(intent);
        const mails = await mailsAbout(order_number, 2);
        const customer = mails.find((mail) => mail.key.endsWith("-customer"));
        const shop = mails.find((mail) => mail.key.endsWith("-shop"));
        assert.ok(customer.text.includes("You paid A$89.00 by card."));
        assert.equal(shop.subject, `New order ${order_number}: A$89.00, paid by card`);
    });

    test("a payment for a cancelled order asks the shop for a refund and tells the customer nothing wrong", async () => {
        const { id, order_number, intent } = await startCardOrder();
        await db.query("UPDATE orders SET status = 'cancelled' WHERE id = $1", [id]);
        await paid(intent);
        const [mail] = await mailsAbout(order_number, 1);
        assert.deepEqual(mail.to, ["owner@shop.example"]);
        assert.match(mail.subject, /^Refund needed/);
    });
});

describe("contact messages", () => {
    test("go to the shop, and a reply goes to the customer", async () => {
        const res = await post("/api/contact", { name: "Mia\r\nBcc: x@example.com", email: "mia@example.com", topic: "Sizes", message: "<img src=x>\nHello" });
        assert.equal(res.status, 201, JSON.stringify(res.body));
        const [mail] = await mailsAbout("message-1-", 1);
        assert.deepEqual(mail.to, ["owner@shop.example"]);
        assert.equal(mail.reply_to, "mia@example.com");
        assert.equal(mail.subject, "Message from Mia Bcc: x@example.com: Sizes");
        assert.ok(mail.html.includes("&lt;img src=x&gt;<br>Hello"));
        assert.ok(mail.text.includes("/admin/messages/1"));
    });
});
