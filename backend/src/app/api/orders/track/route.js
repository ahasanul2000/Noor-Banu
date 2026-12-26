import { handle, json } from "@/lib/server/http";
import { prisma } from "@/lib/server/db";
import { toCustomerArray } from "@/lib/server/orders";
import { throttle } from "@/lib/server/rateLimit";
import { validate } from "@/lib/server/validate";
import { normalisePhone } from "@/lib/phone";

// The same for "+61 412 345 678" and "0412345678". Empty when it isn't a phone number.
const phoneKey = (phone) => {
    const digits = String(normalisePhone(phone) ?? "").replace(/\D/g, "");
    return digits.length >= 6 ? digits : "";
};

/** Customers track an order with its number plus the phone number used to place it. */
export const GET = handle(async (request) => {
    await throttle(request, "track", 20);
    const data = validate(Object.fromEntries(request.nextUrl.searchParams), {
        order_number: { required: true, string: true, max: 30 },
        phone: { required: true, string: true, max: 20 },
    });
    const order = await prisma.order.findUnique({
        where: { order_number: data.order_number.toUpperCase().replace(/\s+/g, "") },
        include: { order_items: true },
    });
    const phone = phoneKey(data.phone);
    if (!order || !phone || phoneKey(order.customer_phone) !== phone) {
        return json({ message: "No order found with that number and phone." }, 404);
    }
    const found = toCustomerArray(order);
    // Order numbers without a random ending (NB000123) can be found by counting. Whoever does that
    // with somebody's phone number must not learn where they live.
    if (!found.order_number.includes("-")) {
        Object.assign(found, { customer_name: null, shipping_address: null, city: null, state: null, postcode: null });
    }
    return json({ data: found });
});
