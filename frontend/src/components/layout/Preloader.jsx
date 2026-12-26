"use client";

import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import Image from "next/image";

const SEEN_KEY = "lc_preloaded";
// Long enough to read the name; with the fade-out the visitor waits a bit over a second.
const MIN_VISIBLE_MS = 800;
const MAX_VISIBLE_MS = 1200;

export function Preloader() {
    const [loading, setLoading] = useState(true);

    // Shown once per browser session (logo → name → tagline). layout.jsx marks <html data-preloaded>
    // before paint on later visits, which hides the overlay via CSS so it doesn't flash.
    useEffect(() => {
        let seen = false;
        try {
            seen = sessionStorage.getItem(SEEN_KEY) === "1";
            sessionStorage.setItem(SEEN_KEY, "1");
        } catch { /* storage unavailable: just show it */ }
        if (seen) {
            // sessionStorage is only readable after mount.
            // eslint-disable-next-line react-hooks/set-state-in-effect
            setLoading(false);
            return;
        }

        const start = Date.now();
        let minTimer;
        const finish = () => {
            clearTimeout(minTimer);
            // Keep it on screen briefly so the logo doesn't just blink.
            minTimer = setTimeout(() => setLoading(false), Math.max(0, MIN_VISIBLE_MS - (Date.now() - start)));
        };

        const maxTimer = setTimeout(finish, MAX_VISIBLE_MS);
        if (document.readyState === "complete") finish();
        else window.addEventListener("load", finish);

        return () => {
            clearTimeout(minTimer);
            clearTimeout(maxTimer);
            window.removeEventListener("load", finish);
        };
    }, []);

    return (
        <AnimatePresence>
            {loading && (
                <motion.div
                    key="preloader-overlay"
                    initial={{ opacity: 1 }}
                    exit={{ opacity: 0, pointerEvents: "none", transition: { duration: 0.35, ease: "easeInOut" } }}
                    className="lc-preloader fixed inset-0 bg-[#080808] z-[99999] flex flex-col justify-center items-center overflow-hidden"
                >
                    <div className="absolute inset-0 pointer-events-none">
                        <div className="absolute inset-0 bg-radial-vignette opacity-40"></div>
                        <div className="absolute inset-0 bg-noise opacity-[0.08] mix-blend-screen"></div>
                    </div>

                    <div className="relative z-10 flex flex-col items-center max-w-lg w-full px-8">
                        <motion.div
                            initial={{ opacity: 0, scale: 0.9 }}
                            animate={{ opacity: 1, scale: 1 }}
                            transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                            className="relative w-40 h-40 md:w-56 md:h-56 mb-10"
                        >
                            <Image
                                src="/img/logo.png"
                                alt=""
                                fill
                                sizes="224px"
                                className="object-contain drop-shadow-[0_0_30px_rgba(153,101,21,0.2)]"
                                priority
                            />
                        </motion.div>

                        <motion.p
                            initial={{ opacity: 0, letterSpacing: "0.8em", x: "0.4em" }}
                            animate={{ opacity: 1, letterSpacing: "0.5em", x: "0.25em" }}
                            transition={{ delay: 0.1, duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                            className="font-serif text-2xl md:text-5xl text-gold-accent font-medium whitespace-nowrap mb-5"
                        >
                            NOOR BANU
                        </motion.p>

                        <motion.p
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            transition={{ delay: 0.25, duration: 0.4 }}
                            className="text-[11px] md:text-xs uppercase tracking-[0.4em] text-white/70 font-medium mb-10 text-center"
                        >
                            Heirlooms of Bengal
                        </motion.p>

                        <div className="relative w-full h-px bg-white/10 overflow-hidden">
                            <motion.div
                                initial={{ x: "-100%" }}
                                animate={{ x: "0%" }}
                                transition={{ duration: MIN_VISIBLE_MS / 1000, ease: "easeOut" }}
                                className="absolute inset-0 bg-gradient-to-r from-transparent via-gold-accent to-transparent opacity-80"
                            />
                        </div>
                    </div>
                </motion.div>
            )}
        </AnimatePresence>
    );
}
