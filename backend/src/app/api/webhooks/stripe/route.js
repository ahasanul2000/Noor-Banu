import { markOrderPaid } from "@/lib/server/orders";
import { stripe } from "@/lib/server/stripe";

// Stripe calls this after a payment. It must read the RAW body to verify the
// signature, so don't parse JSON first. Configure the endpoint + signing secret
// (STRIPE_WEBHOOK_SECRET) in the Stripe dashboard.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request) {
    const secret = process.env.STRIPE_WEBHOOK_SECRET;
    if (!stripe || !secret) {
        return Response.json({ error: "Stripe webhook not configured" }, { status: 503 });
    }

    const signature = request.headers.get("stripe-signature");
    const raw = await request.text();

    let event;
    try {
        event = stripe.webhooks.constructEvent(raw, signature, secret);
    } catch (err) {
        return Response.json({ error: `Webhook signature verification failed: ${err.message}` }, { status: 400 });
    }

    try {
        // Events can come more than once and out of order. A failed payment needs nothing here:
        // the order is still unpaid, and the customer can try another card.
        if (event.type === "payment_intent.succeeded") await markOrderPaid(event.data.object.id);
    } catch (error) {
        console.error(`Stripe event ${event.id} failed:`, error);
        // Let Stripe retry on a transient database error.
        return Response.json({ error: "Handler error" }, { status: 500 });
    }

    return Response.json({ received: true });
}
