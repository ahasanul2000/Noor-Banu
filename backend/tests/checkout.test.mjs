// Ported from the Laravel app's tests/Feature/CheckoutTest.php.
import { after, beforeEach, describe, test } from "node:test";
import assert from "node:assert/strict";
import { CUSTOMER, db, get, insert, one, post, resetDb } from "./helpers.mjs";

let kurti;
let saree;

beforeEach(async () => {
    await resetDb();
    const category = await insert("categories", { name: "Kurtis", slug: "kurtis" });
    kurti = await insert("products", {
        category_id: category.id, name: "Kurti", slug: "kurti", price: 1000,
        variants: [{ size: "M", stock: 3 }, { size: "L", stock: 0 }],
    });
    saree = await insert("products", {
        category_id: category.id, name: "Saree", slug: "saree", price: 5000, sale_price: 4000, stock: 2,
        colors: [{ name: "Red" }],
    });
    for (const [key, value] of [["shipping_inside_dhaka", "70"], ["shipping_outside_dhaka", "130"], ["free_shipping_threshold", "5000"]]) {
        await insert("site_settings", { key, value });
    }
});

after(() => db.end());

const customer = (overrides = {}) => ({ ...CUSTOMER, shipping_area: "outside_dhaka", ...overrides });

const sizeStock = async (id, size) => {
    const p = await one("SELECT variants, stock FROM products WHERE id = $1", [id]);
    return size ? p.variants.find((v) => v.size === size).stock : p.stock;
};

describe("checkout", () => {
    test("order is priced on the server and stock is reserved", async () => {
        const res = await post("/api/orders", customer({
            total: 1,
            items: [{ product_id: kurti.id, size: "M", quantity: 2, price: 1 }],
        }));
        assert.equal(res.status, 201, JSON.stringify(res.body));
        assert.equal(res.body.data.subtotal, 2000);
        assert.equal(res.body.data.shipping_cost, 130);
        assert.equal(res.body.data.total, 2130);
        assert.equal(res.body.data.payment_method, "cod");
        assert.equal(await sizeStock(kurti.id, "M"), 1);
        assert.match((await one("SELECT order_number FROM orders")).order_number, /^NB000001-[2-9A-HJKMNP-Z]{5}$/);
    });

    test("sale price and free shipping threshold apply", async () => {
        const res = await post("/api/checkout/quote", {
            items: [{ product_id: saree.id, quantity: 2 }],
            shipping_area: "inside_dhaka",
        });
        assert.equal(res.status, 200);
        assert.equal(res.body.data.subtotal, 8000);
        assert.equal(res.body.data.shipping_cost, 0);
        assert.equal(res.body.data.total, 8000);
    });

    test("cannot order more than stock or without a size", async () => {
        let res = await post("/api/orders", customer({ items: [{ product_id: kurti.id, size: "M", quantity: 4 }] }));
        assert.equal(res.status, 422);
        assert.ok(res.body.errors["items.0"]);

        res = await post("/api/orders", customer({ items: [{ product_id: kurti.id, size: "L", quantity: 1 }] }));
        assert.equal(res.status, 422);

        res = await post("/api/orders", customer({ items: [{ product_id: kurti.id, quantity: 1 }] }));
        assert.equal(res.status, 422);

        // Two lines for the same size can't jointly exceed stock either.
        res = await post("/api/orders", customer({
            items: [
                { product_id: kurti.id, size: "M", quantity: 2 },
                { product_id: kurti.id, size: "M", quantity: 2 },
            ],
        }));
        assert.equal(res.status, 422);

        assert.equal((await one("SELECT COUNT(*)::int AS n FROM orders")).n, 0);
        assert.equal(await sizeStock(kurti.id, "M"), 3);
    });

    test("coupon discount, minimum and usage limit", async () => {
        await insert("coupons", { code: "SAVE10", type: "percent", value: 10, min_order_amount: 1500, max_discount: 150, usage_limit: 1 });

        let res = await post("/api/checkout/quote", {
            items: [{ product_id: kurti.id, size: "M", quantity: 1 }],
            coupon_code: "SAVE10",
        });
        assert.equal(res.body.data.discount, 0);
        assert.equal(res.body.data.coupon_code, null);
        assert.match(res.body.data.coupon_error, /Minimum order amount/);

        res = await post("/api/orders", customer({ coupon_code: "save10", items: [{ product_id: kurti.id, size: "M", quantity: 2 }] }));
        assert.equal(res.status, 201, JSON.stringify(res.body));
        assert.equal(res.body.data.discount, 150);
        assert.equal(res.body.data.total, 1980);

        res = await post("/api/orders", customer({ coupon_code: "SAVE10", items: [{ product_id: saree.id, quantity: 1 }] }));
        assert.equal(res.status, 422);
        assert.ok(res.body.errors.coupon_code);
        assert.equal((await one("SELECT used_count FROM coupons")).used_count, 1);
    });

    test("an order needs a complete Australian address and an email", async () => {
        const items = [{ product_id: kurti.id, size: "M", quantity: 1 }];
        let res = await post("/api/orders", { items });
        assert.equal(res.status, 422);
        assert.deepEqual(Object.keys(res.body.errors), [
            "customer_name", "customer_phone", "customer_email", "shipping_address", "city", "state", "postcode", "shipping_area",
        ]);
        for (const [field, value] of [
            ["customer_email", "mia@example"], ["state", "New South Wales"], ["state", "DHAKA"], ["postcode", "20000"], ["postcode", "ABCD"],
        ]) {
            res = await post("/api/orders", customer({ items, [field]: value }));
            assert.equal(res.status, 422, `${field}: ${value}`);
            assert.deepEqual(Object.keys(res.body.errors), [field]);
        }
        assert.equal((await one("SELECT count(*)::int AS n FROM orders")).n, 0);

        // Postcodes in the Northern Territory start with 0; forms may send a number.
        res = await post("/api/orders", customer({ items, city: " Darwin ", state: "NT", postcode: "0800" }));
        assert.equal(res.status, 201, JSON.stringify(res.body));
        const row = await one("SELECT customer_phone, customer_email, shipping_address, city, state, postcode FROM orders");
        assert.deepEqual(row, {
            customer_phone: "0412345678", customer_email: "mia@example.com",
            shipping_address: "Unit 4, 12 King Street", city: "Darwin", state: "NT", postcode: "0800",
        });
    });

    test("phone numbers: Australian ones, and complete ones from other countries", async () => {
        await db.query("UPDATE products SET stock = 50 WHERE id = $1", [saree.id]);
        const save = async (customer_phone) => {
            await db.query("TRUNCATE rate_limits");
            const res = await post("/api/orders", customer({ customer_phone, items: [{ product_id: saree.id, quantity: 1 }] }));
            return res.status === 201 ? res.body.data.customer_phone : res.body.errors.customer_phone[0];
        };
        for (const [typed, saved] of [
            ["+61 412 345 678", "0412345678"], ["+61 (0)412 345 678", "0412345678"], ["(02) 9876 5432", "0298765432"],
            ["+880 1712-345678", "01712345678"], ["01712345678", "01712345678"], ["+64 21 123 4567", "+64211234567"],
        ]) assert.equal(await save(typed), saved, typed);
        for (const typed of ["12345", "0412 345 67", "+61 412 345 67", "abc"]) {
            assert.equal(await save(typed), "Please enter a valid phone number (e.g. 0412 345 678).", typed);
        }
    });

    test("order tracking requires matching phone", async () => {
        const items = [{ product_id: kurti.id, size: "M", quantity: 1 }];
        const track = (number, phone) => get(`/api/orders/track?order_number=${number}&phone=${encodeURIComponent(phone)}`);

        for (const [placed, others] of [
            ["0412 345 678", ["0412345678", "+61412345678", "+61 412 345 678", "0061 412 345 678"]],
            ["01712345678", ["+8801712345678", "+880 1712-345678"]],
        ]) {
            const number = (await post("/api/orders", customer({ customer_phone: placed, items }))).body.data.order_number;
            for (const phone of [placed, ...others]) assert.equal((await track(number, phone)).status, 200, `${placed} / ${phone}`);

            const { data } = (await track(number.toLowerCase(), placed)).body;
            assert.equal(data.status, "pending");
            assert.equal(data.shipping_address, "Unit 4, 12 King Street");
            assert.equal(data.postcode, "2000");
            assert.equal(data.admin_note, undefined);
            for (const phone of ["0411 111 111", "01811111111", "+1 412 345 678", "345678"]) assert.equal((await track(number, phone)).status, 404, phone);
        }
    });

    test("price filter uses the sale price", async () => {
        assert.equal((await get("/api/products?min_price=0")).body.data.length, 2);
        assert.equal((await get("/api/products?max_price=4500")).body.data.length, 2);
        const res = await get("/api/products?min_price=2000&max_price=4500");
        assert.equal(res.body.data.length, 1);
        assert.equal(res.body.data[0].name, "Saree");
    });

    test("inactive products are hidden", async () => {
        await db.query("UPDATE products SET is_active = false WHERE id = $1", [saree.id]);
        assert.equal((await get("/api/products")).body.data.length, 1);
        assert.equal((await get(`/api/products/${saree.id}`)).status, 404);
    });

    test("validation errors use the Laravel shape", async () => {
        const res = await post("/api/orders", customer({ postcode: "12", items: [{ product_id: kurti.id, size: "M", quantity: 1 }] }));
        assert.equal(res.status, 422);
        assert.deepEqual(res.body.errors, { postcode: ["A postcode has 4 digits (e.g. 2000)."] });
    });
});
