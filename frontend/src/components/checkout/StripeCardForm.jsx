"use client";

import { useState } from "react";
import { PaymentElement, useStripe, useElements } from "@stripe/react-stripe-js";
import { Loader2, Lock } from "lucide-react";

// Rendered inside <Elements> once we have a client_secret. Confirms the card and,
// when the payment didn't have to leave this page, calls onPaid(status) with "succeeded" or "processing".
export function StripeCardForm({ amountLabel, returnUrl, onPaid, onCancel }) {
    const stripe = useStripe();
    const elements = useElements();
    const [error, setError] = useState(null);
    const [processing, setProcessing] = useState(false);
    const [cancelling, setCancelling] = useState(false);

    const cancel = async () => {
        setCancelling(true);
        await onCancel();
        setCancelling(false);
    };

    const pay = async (e) => {
        e.preventDefault();
        if (!stripe || !elements) return;
        setProcessing(true);
        setError(null);

        const { error: err, paymentIntent } = await stripe.confirmPayment({
            elements,
            confirmParams: { return_url: returnUrl },
            redirect: "if_required",
        });

        if (err) {
            // The server cancels a payment that stays open too long (its items go back on sale).
            const expired = err.payment_intent?.status === "canceled";
            setError(expired
                ? "This payment was open for too long and has been cancelled. You haven't been charged. Please close it and try again."
                : err.message || "Your payment could not be completed. Please try another card.");
            setProcessing(false);
            return;
        }
        if (paymentIntent && (paymentIntent.status === "succeeded" || paymentIntent.status === "processing")) {
            onPaid(paymentIntent.status);
            return;
        }
        setError("Payment could not be completed. Please try again.");
        setProcessing(false);
    };

    return (
        <form onSubmit={pay} className="space-y-5">
            <PaymentElement options={{ layout: "tabs" }} />

            {error && (
                <p className="text-xs text-red-600" role="alert">{error}</p>
            )}

            <button
                type="submit"
                disabled={!stripe || processing || cancelling}
                className="w-full py-4 min-h-[56px] bg-heritage-gold text-white uppercase tracking-widest text-xs font-bold hover:bg-emerald-royal transition-all shadow-lg flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
                {processing ? (
                    <><Loader2 size={16} className="animate-spin" aria-hidden="true" /> Processing…</>
                ) : (
                    <><Lock size={14} aria-hidden="true" /> Pay {amountLabel}</>
                )}
            </button>

            <button
                type="button"
                onClick={cancel}
                disabled={processing || cancelling}
                className="w-full text-xs text-emerald-royal/75 hover:text-emerald-royal underline disabled:opacity-50"
            >
                {cancelling ? "Cancelling…" : "Go back without paying"}
            </button>
        </form>
    );
}
