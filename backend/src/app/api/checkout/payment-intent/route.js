import { handle, json, readJson, HttpError } from "@/lib/server/http";
import { placeOrder, SHIPPING_AREAS } from "@/lib/server/checkout";
import { customerFromRequest } from "@/lib/server/auth";
import { cancelUnpaid } from "@/lib/server/cardOrders";
import { toCustomerArray } from "@/lib/server/orders";
import { throttleOrders } from "@/lib/server/rateLimit";
import { PHONE, validate, validateItems } from "@/lib/server/validate";
import { prisma } from "@/lib/server/db";
import { stripe, stripeEnabled, toStripeAmount } from "@/lib/server/stripe";

// Card checkout: price the cart, create the order (unpaid), and open a Stripe
// PaymentIntent. The browser confirms the card with the returned client_secret;
// the webhook marks the order paid. If nobody pays, the order is cancelled and its items
// go back on sale (see lib/server/cardOrders.js).
export const POST = handle(async (request) => {
    await throttleOrders(request);

    if (!stripeEnabled()) {
        throw new HttpError(503, "Online card payment is not available right now. Please choose Cash on Delivery.");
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

    const customer = await customerFromRequest(request);
    const { coupon_code, ...fields } = data;
    const order = await placeOrder(
        { ...fields, user_id: customer?.user.id ?? null },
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

    return json({ client_secret: intent.client_secret, data: toCustomerArray(order) }, 201);
});
