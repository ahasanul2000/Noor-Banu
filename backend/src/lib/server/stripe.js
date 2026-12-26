import "server-only";
import Stripe from "stripe";

// STRIPE_SECRET_KEY is set per environment (test key locally, live key in production).
// When it is absent, card payment is simply disabled and the storefront falls back to COD.
const secret = process.env.STRIPE_SECRET_KEY;

// The test suite answers Stripe's API calls itself on this local port. Ignored in production.
const mockPort = process.env.NODE_ENV === "production" ? null : process.env.STRIPE_MOCK_PORT;

export const stripe = secret
    ? new Stripe(secret, mockPort ? { host: "127.0.0.1", port: Number(mockPort), protocol: "http" } : undefined)
    : null;

export const stripeEnabled = () => Boolean(secret);

// Australian dollars, in cents, as Stripe expects (A$40.00 -> 4000).
export const toStripeAmount = (aud) => Math.round(Number(aud) * 100);

/**
 * Close a payment so no card can be charged for it any more. Resolves to its status afterwards:
 * "canceled" once it is closed, "succeeded" when the customer had already paid, or another
 * status (e.g. "processing") while Stripe can't close it yet.
 */
export async function closePaymentIntent(id) {
    try {
        return (await stripe.paymentIntents.cancel(id)).status;
    } catch (error) {
        // Unknown to this Stripe account (e.g. made with an old test key), so nobody can pay it here.
        if (error?.code === "resource_missing") return "canceled";
        // Stripe refuses to cancel a payment that is already cancelled, paid or being processed.
        return (await stripe.paymentIntents.retrieve(id)).status;
    }
}
