"use client";

import React from "react";
import { motion } from "framer-motion";

/** Page title block. `compact` is for pages whose content should start right away (the shop). */
export function SectionHeader({ title, subtitle, compact = false }) {
    return (
        <div className={`bg-muslin-cream px-4 md:px-6 text-center border-b border-heritage-gold/5 ${compact ? "pt-[calc(var(--nav-h)+1rem)] pb-4" : "pt-nav pb-8 md:pb-10"}`}>
            <motion.span
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className={`text-heritage-gold uppercase tracking-[0.3em] font-bold block ${compact ? "text-[11px] mb-1" : "text-xs mb-3"}`}
            >
                {subtitle}
            </motion.span>
            <motion.h1
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className={`font-serif text-emerald-royal ${compact ? "text-2xl md:text-3xl" : "text-3xl md:text-5xl"}`}
            >
                {title}
            </motion.h1>
            {!compact && <div className="w-16 h-px bg-heritage-gold/30 mx-auto mt-5"></div>}
        </div>
    );
}
