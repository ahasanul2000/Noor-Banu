"use client";

import React, { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { api } from "@/lib/api";

export function Newsletter() {
    const [email, setEmail] = useState("");
    const [status, setStatus] = useState({ type: null, message: "" });
    const [submitting, setSubmitting] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setSubmitting(true);
        setStatus({ type: null, message: "" });

        try {
            const data = await api.subscribe(email);
            if (data) {
                setStatus({ type: "success", message: data.message });
                setEmail("");
            } else {
                setStatus({ type: "error", message: "We could not sign you up just now. Please try again in a moment." });
            }
        } catch (error) {
            setStatus({ type: "error", message: error.message });
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <section className="py-16 md:py-20 bg-[#F1E6D0] relative overflow-hidden">
            {/* Subtle Jamdani Pattern Overlay */}
            <div className="absolute inset-0 jamdani-pattern pointer-events-none"></div>

            <div className="max-w-4xl mx-auto px-4 md:px-6 text-center relative z-10">
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    className="space-y-8"
                >
                    <div className="space-y-4">
                        <div className="w-12 h-px bg-heritage-gold/30 mx-auto mb-6"></div>
                        <h2 className="text-3xl md:text-5xl font-serif text-emerald-royal leading-tight">Join Our <span className="heritage-gradient-text italic pr-1">Royal Circle</span></h2>
                        <p className="text-luxury-black/70 text-base md:text-lg font-light max-w-2xl mx-auto">Be the first to see new pieces and offers, straight to your inbox.</p>
                    </div>

                    <form className="flex flex-col sm:flex-row gap-0 max-w-lg mx-auto group/form shadow-2xl royal-shadow" onSubmit={handleSubmit}>
                        <input
                            type="email"
                            placeholder="Your email address"
                            aria-label="Your email address"
                            autoComplete="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            className="flex-1 bg-white border border-heritage-gold/30 px-8 py-5 outline-none focus:border-heritage-gold transition-all rounded-none text-luxury-black placeholder:text-luxury-black/60 text-sm md:text-base disabled:opacity-50"
                            required
                            disabled={submitting}
                        />
                        <button
                            type="submit"
                            disabled={submitting}
                            className="bg-emerald-royal text-white px-10 py-5 font-bold uppercase tracking-[0.3em] text-[11px] md:text-xs hover:bg-heritage-gold transition-all duration-700 rounded-none disabled:opacity-70 flex items-center justify-center min-w-[180px]"
                        >
                            {submitting ? (
                                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                            ) : "Subscribe"}
                        </button>
                    </form>
                    {status.message && (
                        <motion.p
                            initial={{ opacity: 0, y: -10 }}
                            animate={{ opacity: 1, y: 0 }}
                            role="status"
                            className={`text-sm font-bold ${status.type === "success" ? "text-emerald-royal" : "text-rose-700"}`}
                        >
                            {status.message}
                        </motion.p>
                    )}
                    <p className="text-xs text-luxury-black/70 px-4 [&_a]:underline [&_a]:underline-offset-2">
                        You can stop at any time: just <Link href="/contact">tell us</Link>. Our <Link href="/privacy">privacy policy</Link> explains how we use your email.
                    </p>
                </motion.div>
            </div>
        </section>
    );
}
