"use client";

import React from "react";
import { AlertCircle, CheckCircle } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useStore } from "@/context/StoreContext";

export function Toast() {
    const { toast } = useStore();
    const Icon = toast.failed ? AlertCircle : CheckCircle;

    return (
        // The live region stays in the page, so that screen readers notice each new message.
        <div role="status" className="fixed top-[calc(var(--nav-h)+0.75rem)] right-4 z-50 w-72 max-w-[calc(100vw-2rem)]">
            <AnimatePresence>
                {toast.visible && (
                    <motion.div
                        initial={{ x: 300, opacity: 0 }}
                        animate={{ x: 0, opacity: 1 }}
                        exit={{ x: 300, opacity: 0 }}
                        className={`bg-white border-l-4 shadow-2xl p-4 rounded-r flex items-center gap-3 ${toast.failed ? "border-deep-maroon" : "border-emerald-royal"}`}
                    >
                        <Icon className={`shrink-0 ${toast.failed ? "text-deep-maroon" : "text-emerald-royal"}`} size={22} />
                        <p className="text-sm text-gray-800">{toast.message}</p>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}
