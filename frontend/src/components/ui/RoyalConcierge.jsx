"use client";

import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import { useStore } from "@/context/StoreContext";
import { getContact } from "@/lib/contact";

// Pages with their own buttons at the bottom of a phone's screen, which these would cover.
const HIDDEN_ON = ["/product/", "/cart", "/checkout"];

/** Call and WhatsApp buttons in the corner, for the numbers that are filled in under Site settings. */
export function RoyalConcierge() {
    const { settings } = useStore();
    const pathname = usePathname();
    const { phoneHref, whatsappHref } = getContact(settings);
    if (HIDDEN_ON.some((path) => pathname.startsWith(path))) return null;

    const buttons = [
        phoneHref && { href: phoneHref, label: "Call us", icon: "fas fa-phone-alt text-lg md:text-xl", color: "bg-emerald-royal" },
        whatsappHref && { href: whatsappHref, label: "Chat with us on WhatsApp", icon: "fab fa-whatsapp text-xl md:text-2xl", color: "bg-heritage-gold" },
    ].filter(Boolean);

    return (
        <div className="fixed bottom-4 right-3 md:bottom-10 md:right-10 z-[80] flex flex-col gap-3 md:gap-4">
            {buttons.map(({ href, label, icon, color }) => (
                <motion.a
                    key={label}
                    href={href}
                    aria-label={label}
                    title={label}
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.4, delay: 1 }}
                    className={`w-12 h-12 md:w-14 md:h-14 ${color} flex items-center justify-center rounded-full shadow-lg border border-white/10 text-white hover:brightness-110 transition`}
                >
                    <i className={icon} aria-hidden="true" />
                </motion.a>
            ))}
        </div>
    );
}
