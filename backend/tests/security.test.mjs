// Protections against abuse: login and order limits, password rules, sessions, order tracking,
// blog HTML, public settings, and the scripts that lock accounts down.
import { after, beforeEach, describe, test } from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { fileURLToPath } from "node:url";
import bcrypt from "bcryptjs";
import { adminSession, call, createAdmin, DATABASE_URL, db, get, insert, one, post, PROXY_SECRET, put, resetDb } from "./helpers.mjs";

beforeEach(resetDb);
after(() => db.end());

const createCustomer = async (fields = {}) => insert("users", {
    name: "Rahima", phone: "01712345678", email: "rahima@example.com", password: await bcrypt.hash("secret123", 4), ...fields,
});
const login = (password = "secret123", { login: name = "01712345678", ...headers } = {}) =>
    post("/api/auth/login", { login: name, password }, { headers });
const statuses = async (count, request) => {
    const out = [];
    for (let i = 0; i < count; i++) out.push((await request(i)).status);
    return out;
};

describe("login limits", () => {
    test("writing another address in X-Forwarded-For doesn't help", async () => {
        await createCustomer();
        const codes = await statuses(11, (i) => login("wrong", { "x-forwarded-for": `10.1.1.${i}, 203.0.113.7` }));
        assert.deepEqual(codes, [...Array(10).fill(422), 429]);
    });

    test("X-Client-IP only counts when the frontend's secret comes with it", async () => {
        await createCustomer();
        const fake = await statuses(11, (i) => login("wrong", { "x-client-ip": `10.1.1.${i}`, "x-proxy-secret": "guess", "x-forwarded-for": "203.0.113.7" }));
        assert.equal(fake.at(-1), 429);

        const real = await statuses(11, (i) => login("wrong", { "x-client-ip": `10.1.1.${i}`, "x-proxy-secret": PROXY_SECRET, "x-forwarded-for": "203.0.113.7" }));
        assert.deepEqual(real, Array(11).fill(422)); // eleven visitors behind the same server
    });

    test("one account can't be guessed at from many addresses", async () => {
        await createCustomer();
        await createCustomer({ phone: "01812345678", email: "karim@example.com" });
        const from = (i) => ({ "x-forwarded-for": `10.2.${i >> 8}.${i & 255}` });
        const codes = await statuses(60, (i) => login("wrong", from(i)));
        assert.deepEqual(codes, Array(60).fill(422));
        assert.equal((await login("secret123", from(1000))).status, 429);
        assert.equal((await login("secret123", { ...from(1001), login: "01812345678" })).status, 200); // another account

        await db.query("UPDATE rate_limits SET reset_at = now() - interval '1 second'");
        assert.equal((await login("secret123", from(1002))).status, 200);
        const counts = await db.query("SELECT count FROM rate_limits WHERE key LIKE 'login:account:%'");
        assert.deepEqual(counts.rows, [{ count: 0 }, { count: 0 }]); // correct passwords don't count
    });

    test("% and _ in an email are ordinary characters", async () => {
        await createCustomer();
        await createAdmin();
        for (const name of ["%@%", "r%@example.com", "rahim_@example.com"]) {
            assert.equal((await login("secret123", { login: name })).status, 422, name);
        }
        assert.equal((await post("/api/admin/login", { email: "%@example.com", password: "secret123" })).status, 422);
        assert.equal((await login("secret123", { login: "RAHIMA@Example.com" })).status, 200);
        assert.equal((await post("/api/admin/login", { email: "Admin@example.com", password: "secret123" })).status, 200);

        const res = await post("/api/auth/register", {
            name: "Rahim", phone: "01912345678", email: "rahim_@example.com", password: "blue-river-9", password_confirmation: "blue-river-9",
        });
        assert.equal(res.status, 201, JSON.stringify(res.body)); // not the same as rahima@example.com
    });

    test("an old, weaker hash is replaced at the next login", async () => {
        const { id } = await createCustomer();
        assert.equal((await login()).status, 200);
        assert.match((await one("SELECT password FROM users WHERE id = $1", [id])).password, /^\$2b\$12\$/);
        assert.equal((await login()).status, 200);
    });
});

describe("passwords and sessions", () => {
    test("new passwords must be hard to guess", async () => {
        const register = (password) => post("/api/auth/register", {
            name: "Rahima", phone: "01712345678", password, password_confirmation: password,
        });
        for (const password of ["short77", "12345678", "Password123", "aaaaaaaaaa", "01712345678", "+8801712345678"]) {
            const res = await register(password);
            assert.equal(res.status, 422, password);
            assert.ok(res.body.errors.password, password);
        }
        await db.query("TRUNCATE rate_limits");
        const { body } = await register("blue-river-9");
        assert.ok(body.token);

        const res = await put("/api/account/password", {
            current_password: "blue-river-9", password: "12345678", password_confirmation: "12345678",
        }, { token: body.token });
        assert.equal(res.status, 422);
        assert.ok(res.body.errors.password);
    });

    test("customers are signed out after 30 days", async () => {
        await createCustomer();
        const { token } = (await login()).body;
        const status = async () => (await get("/api/account", { token })).status;
        const { days } = await one("SELECT extract(epoch FROM expires_at - now()) / 86400 AS days FROM api_tokens");
        assert.ok(days > 29.9 && days <= 30, `${days} days`);
        assert.equal(await status(), 200);

        await db.query("UPDATE api_tokens SET expires_at = now() - interval '1 minute'");
        assert.equal(await status(), 401);
        // Sessions from before there was an expiry date.
        await db.query("UPDATE api_tokens SET expires_at = NULL, created_at = now() - interval '29 days'");
        assert.equal(await status(), 200);
        await db.query("UPDATE api_tokens SET created_at = now() - interval '31 days'");
        assert.equal(await status(), 401);
    });

    test("admin writes from a page without an origin are refused", async () => {
        const cookie = await adminSession();
        const res = await call("POST", "/api/admin/features", { cookie, body: { title: "x", icon: "gem" }, headers: { Origin: "null" } });
        assert.equal(res.status, 403);
    });
});

describe("orders", () => {
    let product;
    const order = (overrides = {}) => ({
        customer_name: "Rahima", customer_phone: "01712345678", shipping_address: "House 1, Road 2",
        city: "Dhaka", shipping_area: "inside_dhaka", items: [{ product_id: product.id, quantity: 1 }], ...overrides,
    });
    const track = (number, phone) => get(`/api/orders/track?order_number=${encodeURIComponent(number)}&phone=${encodeURIComponent(phone)}`);

    beforeEach(async () => {
        const category = await insert("categories", { name: "Sarees", slug: "sarees" });
        product = await insert("products", { category_id: category.id, name: "Saree", slug: "saree", price: 1000, stock: 500 });
    });

    test("one order can't take the whole stock", async () => {
        const line = (quantity, color = null) => ({ product_id: product.id, quantity, color });
        for (const items of [[line(21)], [line(11), line(10, "Red")], [line(1e12)]]) {
            const res = await post("/api/orders", order({ items }));
            assert.equal(res.status, 422);
            assert.match(res.body.errors.items[0], /up to 20 pieces/);
        }
        assert.equal((await post("/api/orders", order({ items: [line(20)] }))).status, 201);
        assert.equal((await one("SELECT stock FROM products")).stock, 480);
    });

    test("one visitor can place 15 orders an hour", async () => {
        const nextMinute = () => db.query("UPDATE rate_limits SET reset_at = now() WHERE key LIKE 'orders:%'");
        const first = await statuses(10, () => post("/api/orders", order()));
        await nextMinute();
        const later = await statuses(6, () => post("/api/orders", order()));
        assert.deepEqual([...first, ...later], [...Array(15).fill(201), 429]);
    });

    test("an order can't be found by counting", async () => {
        const { order_number } = (await post("/api/orders", order())).body.data;
        const { body } = await track(` ${order_number} `, "+880 1712-345678");
        assert.equal(body.data.shipping_address, "House 1, Road 2");
        assert.equal((await track("NB000001", "01712345678")).status, 404);
        assert.equal((await track("NB000001-22222", "01712345678")).status, 404);
    });

    test("old order numbers don't show who ordered or where they live", async () => {
        await post("/api/orders", order());
        await db.query("UPDATE orders SET order_number = 'NB000001'");
        const res = await track("NB000001", "01712345678");
        assert.equal(res.status, 200);
        assert.equal(res.body.data.status, "pending");
        for (const field of ["customer_name", "shipping_address", "city"]) assert.equal(res.body.data[field], null, field);
    });

    test("an order without a phone number can't be tracked", async () => {
        const { order_number } = (await post("/api/orders", order())).body.data;
        for (const stored of [null, "", "n/a", "12"]) {
            await db.query("UPDATE orders SET customer_phone = $1", [stored]);
            for (const phone of ["abc", "0", "12", "01712345678"]) assert.equal((await track(order_number, phone)).status, 404, `${stored} / ${phone}`);
        }
    });

    test("an impossible product id is an ordinary error", async () => {
        assert.equal((await get("/api/products/99999999999")).status, 404);
        assert.equal((await post("/api/orders", order({ items: [{ product_id: 99999999999, quantity: 1 }] }))).status, 422);
    });
});

describe("what the public can see", () => {
    test("only the shop's own settings are public", async () => {
        await insert("site_settings", { key: "brand_name", value: "Noor Banu" });
        await insert("site_settings", { key: "smtp_password", value: "hidden" });
        assert.deepEqual((await get("/api/settings")).body.data, { brand_name: "Noor Banu" });
    });

    test("blog posts can't run code", async () => {
        const content = `<h2 onclick="alert(1)">Title</h2><script>alert(1)</script><img src="x" onerror="alert(1)">`
            + `<p style="text-align: center; position: fixed">Some <b>bold</b> text, <a href="javascript:alert(1)">bad</a> and `
            + `<a href="/shop?category=sarees">good</a> links</p><iframe src="https://evil.example"></iframe><svg onload="alert(1)"></svg>`
            + `<ul><li>One</li></ul><blockquote>Quote</blockquote><img src="/uploads/blog/a.jpg" alt="A">`;
        const clean = `<h2>Title</h2><img src="x" /><p style="text-align:center">Some <b>bold</b> text, <a>bad</a> and `
            + `<a href="/shop?category=sarees">good</a> links</p><ul><li>One</li></ul><blockquote>Quote</blockquote><img src="/uploads/blog/a.jpg" alt="A" />`;

        // Already in the database (e.g. imported)…
        const { id } = await insert("blogs", { title: "Old", slug: "old", content });
        const cookie = await adminSession();
        assert.equal((await get("/api/blogs/old")).body.data.content, clean);
        assert.equal((await get("/api/blogs")).body.data[0].content, clean);
        assert.equal((await get(`/api/admin/blogs/${id}`, { cookie })).body.data.content, clean);

        // …or saved in the admin panel.
        let res = await call("POST", "/api/admin/blogs", { cookie, body: { title: "New", content } });
        assert.equal(res.status, 201, JSON.stringify(res.body));
        assert.equal((await one("SELECT content FROM blogs WHERE slug = 'new'")).content, clean);
        res = await call("POST", "/api/admin/blogs", { cookie, body: { title: "Empty", content: "<script>alert(1)</script>" } });
        assert.equal(res.status, 422);
        assert.ok(res.body.errors.content);
    });

    test("files are never treated as another type", async () => {
        assert.equal((await get("/api/settings")).headers.get("x-content-type-options"), "nosniff");
    });
});

describe("scripts", () => {
    /** Run a script from backend/ against the test database. Resolves to { code, output }. */
    const run = (script, env = {}) => new Promise((resolve) => {
        execFile(process.execPath, [`scripts/${script}`], {
            cwd: fileURLToPath(new URL("..", import.meta.url)),
            env: { ...process.env, ...env, DATABASE_URL },
        }, (error, stdout, stderr) => resolve({ code: error?.code ?? 0, output: stdout + stderr }));
    });

    test("set-admin-password signs out everyone who used the old password", async () => {
        const cookie = await adminSession();
        const setPassword = (ADMIN_PASSWORD) => run("set-admin-password.mjs", { ADMIN_EMAIL: "Admin@Example.com", ADMIN_PASSWORD });
        const signIn = async (password) => (await post("/api/admin/login", { email: "admin@example.com", password })).status;

        assert.equal((await setPassword("too-short")).code, 1);
        assert.equal((await get("/api/admin/me", { cookie })).status, 200);

        const { code, output } = await setPassword("a much longer one");
        assert.equal(code, 0, output);
        assert.equal((await get("/api/admin/me", { cookie })).status, 401);
        assert.equal(await signIn("secret123"), 422);
        assert.equal(await signIn("a much longer one"), 200);
        assert.equal((await one("SELECT count(*)::int AS n FROM users")).n, 1);
    });

    test("lock-demo-data closes the demo accounts and coupons, and nothing else", async () => {
        const password = await bcrypt.hash("demo1234", 4);
        await createCustomer({ phone: "01711000101", email: null, password }); // demo customer
        await createCustomer({ phone: "01811000202", email: null }); // demo customer with a password of their own
        await createCustomer();
        for (const code of ["EID25", "REAL10"]) await insert("coupons", { code, type: "percent", value: 10 });
        const demo = (await login("demo1234", { login: "01711000101" })).body.token;
        const own = (await login("secret123", { login: "01811000202" })).body.token;

        const { code, output } = await run("lock-demo-data.mjs");
        assert.equal(code, 0, output);
        assert.equal((await login("demo1234", { login: "01711000101" })).status, 422);
        assert.equal((await get("/api/account", { token: demo })).status, 401);
        assert.equal((await get("/api/account", { token: own })).status, 200);
        assert.equal((await login()).status, 200);
        const { rows } = await db.query("SELECT code FROM coupons WHERE is_active");
        assert.deepEqual(rows, [{ code: "REAL10" }]);
    });
});
