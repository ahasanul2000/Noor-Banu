// Shared helpers for the API tests.
//
// The tests talk to a running server over HTTP and reset its database between tests, so they
// must point at a throwaway database — never the real store:
//
//   TEST_DATABASE_URL=postgresql://postgres@localhost:5432/noor_banu_test   (default)
//   TEST_BASE_URL=http://localhost:3002                                     (default)
//
// Start that server with: npm run test:server   (then run: npm test)
import { createServer } from "node:http";
import pg from "pg";
import bcrypt from "bcryptjs";

export const BASE_URL = process.env.TEST_BASE_URL || "http://localhost:3002";
export const DATABASE_URL = process.env.TEST_DATABASE_URL || "postgresql://postgres@localhost:5432/noor_banu_test?schema=public";
// The same values as in "npm run test:server".
export const PROXY_SECRET = process.env.PROXY_SECRET || "test-proxy-secret";
const STRIPE_MOCK_PORT = Number(process.env.STRIPE_MOCK_PORT || 12111);

if (!/test/i.test(new URL(DATABASE_URL).pathname)) {
    throw new Error(`Refusing to run tests against "${DATABASE_URL}": the database name must contain "test".`);
}

export const db = new pg.Pool({ connectionString: DATABASE_URL, options: "-c TimeZone=UTC" });

const TABLES = [
    "order_items", "orders", "lookbooks", "products", "categories", "coupons", "api_tokens", "users",
    "site_settings", "subscribers", "blogs", "hero_slides", "testimonials", "features", "instagram_posts", "rate_limits",
];

export async function resetDb() {
    await db.query(`TRUNCATE ${TABLES.join(", ")} RESTART IDENTITY CASCADE`);
}

export async function insert(table, row) {
    const cols = Object.keys(row);
    const values = cols.map((c) => (row[c] !== null && typeof row[c] === "object" && !(row[c] instanceof Date) ? JSON.stringify(row[c]) : row[c]));
    const { rows } = await db.query(
        `INSERT INTO ${table} (${cols.join(", ")}) VALUES (${cols.map((_, i) => `$${i + 1}`).join(", ")}) RETURNING *`,
        values
    );
    return rows[0];
}

export async function one(sql, params = []) {
    const { rows } = await db.query(sql, params);
    return rows[0];
}

export async function createAdmin(email = "admin@example.com", password = "secret123") {
    return insert("users", { name: "Admin User", email, password: await bcrypt.hash(password, 4), is_admin: true });
}

/** Create an admin and sign in. Resolves to the session cookie. */
export async function adminSession(email = "admin@example.com", password = "secret123") {
    await createAdmin(email, password);
    const res = await post("/api/admin/login", { email, password });
    if (res.status !== 200) throw new Error(`Admin sign-in failed: ${JSON.stringify(res.body)}`);
    return res.headers.get("set-cookie").split(";")[0];
}

/** Wait for something the server does after it has answered. */
export async function until(check, ms = 5000) {
    const end = Date.now() + ms;
    while (Date.now() < end) {
        if (await check()) return true;
        await new Promise((resolve) => setTimeout(resolve, 50));
    }
    return false;
}

/**
 * A stand-in for Stripe's API: just what card orders use. `intents` maps each PaymentIntent id to
 * its status, which a test can change (e.g. to "succeeded", as if the customer had paid).
 */
export async function startStripeMock() {
    const mock = { intents: new Map(), failCreate: false };
    const show = (id) => ({ id, object: "payment_intent", status: mock.intents.get(id), client_secret: `${id}_secret_mock` });
    const server = createServer((req, res) => {
        req.resume();
        const [, id, action] = req.url.match(/^\/v1\/payment_intents(?:\/(\w+))?(?:\/(\w+))?$/) ?? [];
        const reply = (status, body) => {
            res.writeHead(status, { "Content-Type": "application/json" });
            res.end(JSON.stringify(body));
        };
        const refuse = (status, code) => reply(status, { error: { type: "invalid_request_error", code, message: code } });

        if (req.method === "POST" && !id) {
            if (mock.failCreate) return refuse(400, "amount_too_small");
            const created = `pi_mock${mock.intents.size + 1}`;
            mock.intents.set(created, "requires_payment_method");
            return reply(200, show(created));
        }
        if (!mock.intents.has(id)) return refuse(404, "resource_missing");
        if (action === "cancel") {
            if (!mock.intents.get(id).startsWith("requires_")) return refuse(400, "payment_intent_unexpected_state");
            mock.intents.set(id, "canceled");
        }
        return reply(200, show(id));
    });
    await new Promise((resolve, reject) => server.once("error", reject).listen(STRIPE_MOCK_PORT, "127.0.0.1", resolve));
    mock.close = () => new Promise((resolve) => {
        server.close(resolve);
        server.closeAllConnections();
    });
    return mock;
}

/** fetch wrapper: returns { status, body, headers }. */
export async function call(method, path, { body, token, cookie, form, headers: extra } = {}) {
    const headers = { Accept: "application/json", ...extra };
    if (body !== undefined) headers["Content-Type"] = "application/json";
    if (token) headers.Authorization = `Bearer ${token}`;
    if (cookie) headers.Cookie = cookie;
    const res = await fetch(`${BASE_URL}${path}`, {
        method,
        headers,
        body: form ?? (body !== undefined ? JSON.stringify(body) : undefined),
        redirect: "manual",
    });
    const text = await res.text();
    let parsed = text;
    try {
        parsed = JSON.parse(text);
    } catch {
        /* not JSON */
    }
    return { status: res.status, body: parsed, headers: res.headers };
}

export const get = (path, opts) => call("GET", path, opts);
export const patch = (path, body, opts = {}) => call("PATCH", path, { ...opts, body });
export const post = (path, body, opts = {}) => call("POST", path, { ...opts, body });
export const put = (path, body, opts = {}) => call("PUT", path, { ...opts, body });
