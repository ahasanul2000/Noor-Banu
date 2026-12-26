// Admin API: sign-in, the panel's read endpoints, order status (incl. restocking) and the generic editors.
// Ported from the Laravel app's tests/Feature/AdminOrderTest.php, plus the new editors.
import { after, beforeEach, describe, test } from "node:test";
import assert from "node:assert/strict";
import { BASE_URL, call, createAdmin, CUSTOMER, db, get, insert, one, patch, post, resetDb } from "./helpers.mjs";

beforeEach(resetDb);
after(() => db.end());

async function signIn(email = "admin@example.com", password = "secret123") {
    const res = await post("/api/admin/login", { email, password });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    const cookie = res.headers.get("set-cookie").split(";")[0];
    return cookie;
}

async function adminSession() {
    await createAdmin();
    return signIn();
}

async function seedOrder() {
    const category = await insert("categories", { name: "Sarees", slug: "sarees" });
    const product = await insert("products", { category_id: category.id, name: "Saree", slug: "saree", price: 1000, stock: 3 });
    const res = await post("/api/orders", { ...CUSTOMER, items: [{ product_id: product.id, quantity: 2 }] });
    assert.equal(res.status, 201);
    const order = await one("SELECT id FROM orders");
    return { product, order };
}

const stockOf = async (id) => (await one("SELECT stock FROM products WHERE id = $1", [id])).stock;

describe("admin access", () => {
    test("admin endpoints need an admin session", async () => {
        for (const path of ["/api/admin/me", "/api/admin/dashboard", "/api/admin/orders", "/api/admin/customers", "/api/admin/products"]) {
            assert.equal((await get(path)).status, 401, path);
        }
        assert.equal((await post("/api/admin/products", { name: "x" })).status, 401);
    });

    test("customers and wrong passwords cannot sign in", async () => {
        await insert("users", { name: "C", email: "c@example.com", phone: "01812345678", password: "$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi" });
        await createAdmin();
        assert.equal((await post("/api/admin/login", { email: "c@example.com", password: "password" })).status, 422);
        assert.equal((await post("/api/admin/login", { email: "admin@example.com", password: "nope" })).status, 422);
    });

    test("writes from the frontend's origin are allowed", async () => {
        const cookie = await adminSession();
        const res = await fetch(`${BASE_URL}/api/admin/features`, {
            method: "POST",
            headers: { "Content-Type": "application/json", Cookie: cookie, Origin: "http://localhost:3000" },
            body: JSON.stringify({ title: "x", icon: "gem" }),
        });
        assert.equal(res.status, 201);
    });

    test("cross-site writes are refused", async () => {
        const cookie = await adminSession();
        const res = await fetch(`${BASE_URL}/api/admin/features`, {
            method: "POST",
            headers: { "Content-Type": "application/json", Cookie: cookie, Origin: "https://evil.example" },
            body: JSON.stringify({ title: "x", icon: "gem" }),
        });
        assert.equal(res.status, 403);
    });

    test("logout ends the session", async () => {
        const cookie = await adminSession();
        await call("POST", "/api/admin/logout", { cookie });
        assert.equal((await get("/api/admin/me", { cookie })).status, 401);
    });
});

describe("admin orders", () => {
    test("panel data and status updates restock on cancel", async () => {
        const cookie = await adminSession();
        const { product, order } = await seedOrder();
        assert.equal(await stockOf(product.id), 1);

        for (const path of ["/api/admin/me", "/api/admin/dashboard", "/api/admin/orders?status=pending", "/api/admin/customers",
            "/api/admin/products", "/api/admin/products/options", `/api/admin/products/${product.id}`]) {
            assert.equal((await get(path, { cookie })).status, 200, path);
        }
        assert.equal((await get("/api/admin/me", { cookie })).body.pending_orders, 1);

        let list = await get("/api/admin/orders?status=pending", { cookie });
        assert.equal(list.body.data.length, 1);
        assert.deepEqual(list.body.meta.counts, { pending: 1 });

        const detail = await get(`/api/admin/orders/${order.id}`, { cookie });
        assert.equal(detail.body.data.order_items.length, 1);
        assert.equal((await get("/api/admin/orders/999", { cookie })).status, 404);

        const customers = await get("/api/admin/customers", { cookie });
        assert.equal(customers.body.meta.total, 0); // the guest order created no account
        const customer = await insert("users", { name: "Karim", phone: "01912345678", password: "hash" });
        const profile = await get(`/api/admin/customers/${customer.id}`, { cookie });
        assert.equal(profile.body.data.name, "Karim");
        assert.equal(profile.body.data.password, undefined);

        let res = await call("PATCH", `/api/admin/orders/${order.id}`, { cookie, body: { status: "confirmed" } });
        assert.equal(res.status, 200);
        res = await call("PATCH", `/api/admin/orders/${order.id}`, { cookie, body: { payment_status: "paid" } });
        assert.equal(res.status, 200);
        let row = await one("SELECT status, payment_status FROM orders WHERE id = $1", [order.id]);
        assert.deepEqual([row.status, row.payment_status], ["confirmed", "paid"]);

        await call("PATCH", `/api/admin/orders/${order.id}`, { cookie, body: { status: "cancelled" } });
        assert.equal(await stockOf(product.id), 3);
        // Cancelled -> returned keeps the stock as is (both are restocked statuses).
        await call("PATCH", `/api/admin/orders/${order.id}`, { cookie, body: { status: "returned" } });
        assert.equal(await stockOf(product.id), 3);
        // Reopening takes the stock again.
        await call("PATCH", `/api/admin/orders/${order.id}`, { cookie, body: { status: "pending" } });
        assert.equal(await stockOf(product.id), 1);

        res = await call("PATCH", `/api/admin/orders/${order.id}`, { cookie, body: { status: "bogus" } });
        assert.equal(res.status, 422);
        assert.ok(res.body.errors.status);
    });

    test("only orders that can be sent count as to do", async () => {
        const cookie = await adminSession();
        const card = { payment_method: "card", payment_status: "unpaid" };
        for (const [i, fields] of [
            { status: "pending" },
            { status: "confirmed" },
            { status: "confirmed", ...card, payment_status: "paid" },
            { status: "pending", ...card }, // still paying
            { status: "processing" },
            { status: "shipped" },
            { status: "cancelled" },
        ].entries()) {
            await insert("orders", { ...CUSTOMER, order_number: `NB00000${i}`, postcode: `200${i}`, subtotal: 40, discount: 0, shipping_cost: 10, total: 50, ...fields });
        }
        const list = await get("/api/admin/orders?status=todo", { cookie });
        assert.deepEqual(list.body.data.map((o) => o.order_number), ["NB000002", "NB000001", "NB000000"]);
        assert.equal(list.body.meta.status, "todo");
        assert.equal(list.body.meta.todo, 3);
        assert.equal((await get("/api/admin/me", { cookie })).body.pending_orders, 3);
        assert.equal((await get("/api/admin/dashboard", { cookie })).body.data.stats.pending, 3);

        const found = await get("/api/admin/orders?q=2005", { cookie });
        assert.deepEqual(found.body.data.map((o) => o.order_number), ["NB000005"]);
    });

    test("the delivery details can be corrected", async () => {
        const cookie = await adminSession();
        const { order } = await seedOrder();
        const save = (body) => patch(`/api/admin/orders/${order.id}`, body, { cookie });
        const details = {
            customer_name: "Mia Taylor", customer_phone: "0412345678", customer_email: "new@example.com",
            shipping_address: "8 Queen Street", city: "Fremantle", state: "WA", postcode: "6160",
        };
        assert.equal((await save(details)).status, 200);
        assert.deepEqual(await one(`SELECT ${Object.keys(details).join(", ")} FROM orders`), details);

        const res = await save({ customer_email: "nobody", state: "Perth", postcode: "61600" });
        assert.equal(res.status, 422);
        assert.deepEqual(Object.keys(res.body.errors), ["customer_email", "state", "postcode"]);
        // Orders from before the shop sold in Australia have none of these.
        assert.equal((await save({ customer_email: "", state: "", postcode: "" })).status, 200);
    });
});

describe("admin editors", () => {
    test("products: slug, sizes and validation", async () => {
        const cookie = await adminSession();
        const category = await insert("categories", { name: "Kurtis", slug: "kurtis" });
        const base = { name: "Silk Kurti", category_id: category.id, price: "2500", image: "products/a.jpg", is_active: true };

        let res = await call("POST", "/api/admin/products", {
            cookie,
            body: { ...base, variants: [{ size: " M ", stock: "4" }, { size: "", stock: 9 }, { size: "M", stock: 1 }, { size: "L", stock: "-2" }] },
        });
        assert.equal(res.status, 201, JSON.stringify(res.body));
        assert.equal(res.body.data.slug, "silk-kurti");
        assert.deepEqual(res.body.data.variants, [{ size: "M", stock: 4 }, { size: "L", stock: 0 }]);

        // Same name again gets a unique slug.
        res = await call("POST", "/api/admin/products", { cookie, body: base });
        assert.equal(res.body.data.slug, "silk-kurti-2");

        res = await call("POST", "/api/admin/products", { cookie, body: { ...base, sale_price: "3000" } });
        assert.equal(res.status, 422);
        assert.equal(res.body.errors.sale_price[0], "Sale price must be lower than the regular price.");

        res = await call("POST", "/api/admin/products", { cookie, body: { ...base, slug: "silk-kurti" } });
        assert.equal(res.status, 422);
        assert.ok(res.body.errors.slug);

        res = await call("POST", "/api/admin/products", { cookie, body: { name: "", price: "" } });
        assert.equal(res.status, 422);
        for (const field of ["name", "price", "category_id", "image"]) assert.ok(res.body.errors[field], field);

        // The new product shows up in the shop API with its computed fields.
        const shop = await get("/api/products/silk-kurti");
        assert.equal(shop.body.data.total_stock, 4);
        assert.equal(shop.body.data.final_price, 2500);
    });

    test("coupons: saved in capitals, percent capped at 100", async () => {
        const cookie = await adminSession();
        let res = await call("POST", "/api/admin/coupons", { cookie, body: { code: "eid20", type: "percent", value: "20", is_active: true } });
        assert.equal(res.status, 201, JSON.stringify(res.body));
        assert.equal(res.body.data.code, "EID20");
        assert.equal(res.body.data.min_order_amount, 0);

        res = await call("POST", "/api/admin/coupons", { cookie, body: { code: "EID20", type: "percent", value: "10" } });
        assert.equal(res.status, 422);
        assert.ok(res.body.errors.code);

        res = await call("POST", "/api/admin/coupons", { cookie, body: { code: "BIG", type: "percent", value: "150" } });
        assert.equal(res.status, 422);
        assert.ok(res.body.errors.value);
    });

    test("update and delete, unknown sections 404", async () => {
        const cookie = await adminSession();
        let res = await call("POST", "/api/admin/features", { cookie, body: { title: "Free delivery", icon: "truck", is_active: true } });
        const id = res.body.data.id;
        res = await call("PUT", `/api/admin/features/${id}`, { cookie, body: { title: "Fast delivery", icon: "truck", is_active: false } });
        assert.equal(res.status, 200);
        assert.equal(res.body.data.title, "Fast delivery");
        assert.equal((await get("/api/features")).body.data.length, 0); // inactive is hidden from the shop

        assert.equal((await call("DELETE", `/api/admin/features/${id}`, { cookie })).status, 200);
        assert.equal((await call("DELETE", `/api/admin/features/${id}`, { cookie })).status, 404);
        assert.equal((await call("POST", "/api/admin/users", { cookie, body: {} })).status, 404);
    });

    test("image upload stores the file and rejects non-images", async () => {
        const cookie = await adminSession();
        // 1×1 transparent PNG
        const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=", "base64");
        let form = new FormData();
        form.append("file", new Blob([png], { type: "image/png" }), "dot.png");
        form.append("folder", "products");
        let res = await call("POST", "/api/admin/upload", { cookie, form });
        assert.equal(res.status, 200, JSON.stringify(res.body));
        assert.match(res.body.path, /^products\/.+\.png$/);
        const served = await fetch(`${BASE_URL}/uploads/${res.body.path}`);
        assert.equal(served.status, 200);

        form = new FormData();
        form.append("file", new Blob(["hello"], { type: "text/plain" }), "x.txt");
        form.append("folder", "products");
        res = await call("POST", "/api/admin/upload", { cookie, form });
        assert.equal(res.status, 422);

        form = new FormData();
        form.append("file", new Blob([png], { type: "image/png" }), "dot.png");
        form.append("folder", "../../etc");
        res = await call("POST", "/api/admin/upload", { cookie, form });
        assert.equal(res.status, 422);
    });
});
