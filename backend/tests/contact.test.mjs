// The form on the contact page, and the Messages section of the admin panel where it ends up.
import { after, beforeEach, describe, test } from "node:test";
import assert from "node:assert/strict";
import { adminSession, call, db, get, one, post, PROXY_SECRET, put, resetDb } from "./helpers.mjs";

beforeEach(resetDb);
after(() => db.end());

const message = (overrides = {}) => ({
    name: "Mia Taylor", email: "mia@example.com", phone: "0412 345 678", topic: "Sizes", message: "Is the kurti true to size?", ...overrides,
});
const count = async () => (await one("SELECT count(*)::int AS n FROM contact_messages")).n;

describe("contact form", () => {
    test("a message is kept, unread", async () => {
        const res = await post("/api/contact", { ...message(), is_read: true, id: 99 });
        assert.equal(res.status, 201, JSON.stringify(res.body));
        const { created_at, updated_at, ...row } = await one("SELECT * FROM contact_messages");
        assert.ok(created_at && updated_at);
        assert.deepEqual(row, { id: 1, is_read: false, ...message() });

        // Phone and topic are optional.
        assert.equal((await post("/api/contact", message({ phone: "", topic: undefined }))).status, 201);
    });

    test("name, email and message are needed", async () => {
        let res = await post("/api/contact", {});
        assert.equal(res.status, 422);
        assert.deepEqual(Object.keys(res.body.errors), ["name", "email", "message"]);
        res = await post("/api/contact", message({ email: "mia", message: "x".repeat(3001) }));
        assert.equal(res.status, 422);
        assert.deepEqual(Object.keys(res.body.errors), ["email", "message"]);
        assert.equal(await count(), 0);
    });

    test("a program that fills in the hidden field is ignored", async () => {
        const res = await post("/api/contact", message({ website: "https://spam.example" }));
        assert.equal(res.status, 201);
        assert.equal(await count(), 0);
    });

    test("one visitor can send 5 messages a minute and 20 an hour", async () => {
        const send = async (times, visitor) => {
            const codes = [];
            for (let i = 0; i < times; i++) {
                codes.push((await post("/api/contact", message(), { headers: { "x-client-ip": visitor, "x-proxy-secret": PROXY_SECRET } })).status);
            }
            return codes;
        };
        assert.deepEqual(await send(6, "10.0.0.1"), [201, 201, 201, 201, 201, 429]);
        assert.deepEqual(await send(1, "10.0.0.2"), [201]);

        for (let minute = 0; minute < 3; minute++) {
            await db.query("UPDATE rate_limits SET reset_at = now() WHERE key LIKE 'contact:%'");
            assert.deepEqual(await send(5, "10.0.0.3"), Array(5).fill(201));
        }
        await db.query("UPDATE rate_limits SET reset_at = now() WHERE key LIKE 'contact:%'");
        await send(5, "10.0.0.3");
        await db.query("UPDATE rate_limits SET reset_at = now() WHERE key LIKE 'contact:%'");
        assert.deepEqual(await send(1, "10.0.0.3"), [429]);
    });
});

describe("messages in the admin panel", () => {
    test("only the shop can read them", async () => {
        await post("/api/contact", message());
        assert.equal((await get("/api/admin/messages")).status, 401);
        assert.equal((await get("/api/admin/messages/1")).status, 401);
        assert.equal((await get("/api/messages")).status, 404);
    });

    test("read, mark and delete, but never write one or change what a customer wrote", async () => {
        const cookie = await adminSession();
        await post("/api/contact", message());
        await post("/api/contact", message({ name: "Zoe Brown", message: "Do you ship to Perth?" }));
        const unread = async () => (await get("/api/admin/me", { cookie })).body.unread_messages;
        assert.equal(await unread(), 2);

        let res = await get("/api/admin/messages", { cookie });
        assert.deepEqual(res.body.data.map((m) => m.name), ["Zoe Brown", "Mia Taylor"]);
        res = await get("/api/admin/messages?q=perth", { cookie });
        assert.deepEqual(res.body.data.map((m) => m.name), ["Zoe Brown"]);

        res = await put("/api/admin/messages/1", { is_read: true, message: "Changed", email: "x@example.com" }, { cookie });
        assert.equal(res.status, 200, JSON.stringify(res.body));
        assert.equal(await unread(), 1);
        const row = await one("SELECT is_read, message, email FROM contact_messages WHERE id = 1");
        assert.deepEqual(row, { is_read: true, message: "Is the kurti true to size?", email: "mia@example.com" });

        assert.equal((await post("/api/admin/messages", message(), { cookie })).status, 405);
        assert.equal((await call("DELETE", "/api/admin/messages/1", { cookie })).status, 200);
        assert.equal(await count(), 1);
    });
});
