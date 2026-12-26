import { handle, HttpError, json, readJson } from "@/lib/server/http";
import { requireAdmin } from "@/lib/server/auth";
import { closeCardPayment } from "@/lib/server/cardOrders";
import { updateOrder } from "@/lib/server/orders";
import { findOrder } from "@/lib/server/adminQueries";
import { plain } from "@/lib/server/serialize";
import { validate } from "@/lib/server/validate";
import { ORDER_STATUSES, PAYMENT_STATUSES, POSTCODE, RESTOCKED_STATUSES, STATES } from "@/lib/orderStatus";

export const GET = handle(async (request, { params }) => {
    await requireAdmin(request);
    const { id } = await params;
    const order = /^\d+$/.test(id) ? await findOrder(Number(id)) : null;
    if (!order) throw new HttpError(404, "Order not found.");
    return json({ data: order });
});

/**
 * Update status / payment / delivery details. Only the fields sent are changed, so the
 * quick status buttons can send just { status }.
 * Moving to Cancelled or Returned puts the items back in stock (see updateOrder).
 */
export const PATCH = handle(async (request, { params }) => {
    await requireAdmin(request);
    const { id } = await params;
    if (!/^\d+$/.test(id)) throw new HttpError(404, "Order not found.");

    const body = await readJson(request);
    const rules = {
        status: { required: true, in: Object.keys(ORDER_STATUSES) },
        payment_status: { required: true, in: Object.keys(PAYMENT_STATUSES) },
        customer_name: { required: true, string: true, max: 120 },
        customer_phone: { required: true, string: true, max: 20 },
        customer_email: { string: true, email: true, max: 150 },
        shipping_address: { string: true, max: 500 },
        city: { string: true, max: 100 },
        state: { in: Object.keys(STATES) },
        postcode: { string: true, regex: POSTCODE },
        admin_note: { string: true, max: 2000 },
    };
    // Validate only what was sent.
    const sent = Object.fromEntries(Object.entries(rules).filter(([k]) => Object.hasOwn(body, k)));
    const data = validate(body, sent, { "postcode.regex": "A postcode has 4 digits (e.g. 2000)." });

    const result = await updateOrder(Number(id), data);
    if (!result) throw new HttpError(404, "Order not found.");

    const { order, nowCod } = result;
    let message = `Order ${order.order_number} updated.`;
    if (nowCod) message += " Its card payment was cancelled, so it is now Cash on Delivery.";
    // The customer may still have the card form open.
    if (RESTOCKED_STATUSES.includes(order.status) && (await closeCardPayment(order))) {
        order.payment_status = "paid";
        message += " The customer had already paid by card, so please refund them in Stripe.";
    }
    return json({ message, data: plain(order) });
});
