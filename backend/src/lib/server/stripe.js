import "server-only";
import Stripe from "stripe";

// STRIPE_SECRET_KEY is set per environment (test key locally, live key in production).
// When it is absent, card payment is simply disabled and the storefront falls back to COD.
const secret = process.env.STRIPE_SECRET_KEY;

export const stripe = secret ? new Stripe(secret) : null;

export const stripeEnabled = () => Boolean(secret);

// Australian dollars, in cents, as Stripe expects (A$40.00 -> 4000).
export const toStripeAmount = (aud) => Math.round(Number(aud) * 100);
