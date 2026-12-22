import { prisma } from "@/lib/server/db";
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
        if (event.type === "payment_intent.succeeded") {
            const intent = event.data.object;
            await prisma.order.updateMany({
                where: { payment_intent_id: intent.id },
                data: { payment_status: "paid", status: "confirmed" },
            });
        } else if (event.type === "payment_intent.payment_failed") {
            const intent = event.data.object;
            await prisma.order.updateMany({
                where: { payment_intent_id: intent.id },
                data: { payment_status: "unpaid" },
            });
        }
    } catch (err) {
        // Let Stripe retry on a transient database error.
        return Response.json({ error: "Handler error" }, { status: 500 });
    }

    return Response.json({ received: true });
}
