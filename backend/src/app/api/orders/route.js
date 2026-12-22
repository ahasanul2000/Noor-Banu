import { handle, HttpError, json, readJson } from "@/lib/server/http";
import { placeOrder, SHIPPING_AREAS } from "@/lib/server/checkout";
import { customerFromRequest } from "@/lib/server/auth";
import { toCustomerArray } from "@/lib/server/orders";
import { throttle } from "@/lib/server/rateLimit";
import { getSetting } from "@/lib/server/settings";
import { PHONE, validate, validateItems } from "@/lib/server/validate";

// Cash on Delivery orders. Card orders go through /api/checkout/payment-intent.
export const POST = handle(async (request) => {
    await throttle(request, "orders", 10);
    if ((await getSetting("cod_enabled", "1")) === "0") {
        throw new HttpError(403, "Cash on Delivery is not available. Please pay by card.");
    }
    const body = await readJson(request);
    const data = validate(
        body,
        {
            customer_name: { required: true, string: true, max: 120 },
            customer_phone: { required: true, string: true, regex: PHONE },
            customer_email: { email: true, max: 150 },
            shipping_address: { required: true, string: true, max: 500 },
            city: { required: true, string: true, max: 100 },
            shipping_area: { required: true, in: Object.keys(SHIPPING_AREAS) },
            note: { string: true, max: 1000 },
            coupon_code: { string: true, max: 50 },
        },
        { "customer_phone.regex": "Please enter a valid phone number." }
    );
    const items = validateItems(body.items);

    // Guests can order too; a valid customer token links the order to their account.
    const customer = await customerFromRequest(request);
    const { coupon_code, ...fields } = data;
    const order = await placeOrder({ ...fields, user_id: customer?.user.id ?? null }, items, coupon_code);

    return json({ message: "Order placed successfully", data: toCustomerArray(order) }, 201);
});
