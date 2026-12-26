import { handle, json, HttpError } from "@/lib/server/http";
import { placeOrder } from "@/lib/server/checkout";
import { customerFromRequest } from "@/lib/server/auth";
import { cancelUnpaid } from "@/lib/server/cardOrders";
import { emailEnabled } from "@/lib/server/email";
import { readOrderForm } from "@/lib/server/orderForm";
import { toCustomerArray } from "@/lib/server/orders";
import { throttleOrders } from "@/lib/server/rateLimit";
import { prisma } from "@/lib/server/db";
import { stripe, stripeEnabled, toStripeAmount } from "@/lib/server/stripe";

// Card checkout: price the cart, create the order (unpaid), and open a Stripe
// PaymentIntent. The browser confirms the card with the returned client_secret;
// the webhook marks the order paid. If nobody pays, the order is cancelled and its items
// go back on sale (see lib/server/cardOrders.js).
export const POST = handle(async (request) => {
    await throttleOrders(request);

    if (!stripeEnabled()) {
        throw new HttpError(503, "Card payment is not available right now. Please try again later or contact us.");
    }

    const { customer, items, coupon_code } = await readOrderForm(request);

    const account = await customerFromRequest(request);
    const order = await placeOrder(
        { ...customer, user_id: account?.user.id ?? null },
        items,
        coupon_code,
        { paymentMethod: "card" }
    );

    let intent;
    try {
        intent = await stripe.paymentIntents.create({
            amount: toStripeAmount(order.total),
            currency: "aud",
            automatic_payment_methods: { enabled: true },
            metadata: { order_id: String(order.id), order_number: order.order_number },
            description: `Noor Banu order ${order.order_number}`,
        });
    } catch (error) {
        console.error(`Could not start the card payment for order ${order.id}:`, error);
        // Give the items back now. If even this fails, the order is released like any other unpaid one.
        await cancelUnpaid(order.id).catch((e) => console.error(e));
        throw new HttpError(502, "Could not start the card payment. Please try again.");
    }

    await prisma.order.update({ where: { id: order.id }, data: { payment_intent_id: intent.id } });

    // The confirmation e-mail goes out when the order is paid (see markOrderPaid).
    return json({ client_secret: intent.client_secret, data: toCustomerArray(order), email_confirmation: emailEnabled() }, 201);
});
