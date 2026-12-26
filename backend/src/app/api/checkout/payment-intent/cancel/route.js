import { handle, HttpError, json, readJson } from "@/lib/server/http";
import { cancelCardOrder } from "@/lib/server/cardOrders";
import { prisma } from "@/lib/server/db";
import { throttle } from "@/lib/server/rateLimit";
import { stripe } from "@/lib/server/stripe";
import { validate } from "@/lib/server/validate";

/**
 * The customer closed the card form: cancel the order they didn't pay for, so its items go back
 * on sale now. Only the browser that started the payment has its client_secret.
 */
export const POST = handle(async (request) => {
    await throttle(request, "cancel-payment", 20);
    const { client_secret } = validate(await readJson(request), { client_secret: { required: true, string: true, max: 300 } });

    const intentId = client_secret.match(/^(pi_[A-Za-z0-9]+)_secret_[A-Za-z0-9]+$/)?.[1];
    const order = intentId && stripe ? await prisma.order.findUnique({ where: { payment_intent_id: intentId } }) : null;
    const intent = order ? await stripe.paymentIntents.retrieve(intentId) : null;
    if (!intent || intent.client_secret !== client_secret) throw new HttpError(404, "Payment not found.");

    if (order.payment_status !== "unpaid") return json({ data: { status: "paid" } });
    if (order.status !== "pending") return json({ data: { status: order.status } });
    return json({ data: { status: await cancelCardOrder(order) } });
});
