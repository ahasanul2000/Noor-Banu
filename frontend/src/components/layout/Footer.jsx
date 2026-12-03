"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Instagram, Facebook, MapPin, Phone, Mail, MessageCircle } from "lucide-react";

import { useStore } from "@/context/StoreContext";
import { api } from "@/lib/api";

const HELP_LINKS = [
    { name: "Message us", href: "/contact" },
    { name: "Track your order", href: "/track-order" },
    { name: "Delivery info", href: "/shipping-returns" },
    { name: "Size helper", href: "/size-guide" },
    { name: "Questions?", href: "/faq" },
];

function LinkColumn({ title, links }) {
    return (
        <div>
            <h4 className={HEADING}>{title}</h4>
            <ul className="space-y-3 text-sm md:text-[15px] text-muslin-cream/90">
                {links.map((link) => (
                    <li key={link.href}>
                        <Link href={link.href} className="hover:text-gold-accent transition-colors">{link.name}</Link>
                    </li>
                ))}
            </ul>
        </div>
    );
}

const HEADING = "font-serif text-lg md:text-xl mb-4 md:mb-5 text-gold-accent tracking-wide";

export function Footer() {
    // Settings are loaded once by the StoreProvider (may be {} for a moment).
    const { settings = {} } = useStore();
    const [categories, setCategories] = useState([]);

    useEffect(() => {
        let cancelled = false;
        api.getCategories().then((data) => {
            if (!cancelled && Array.isArray(data)) setCategories(data);
        }).catch(() => {});
        return () => {
            cancelled = true;
        };
    }, []);

    const shopLinks = [
        { name: "All products", href: "/shop" },
        ...categories.slice(0, 5).map((cat) => ({ name: cat.name, href: `/shop?category=${encodeURIComponent(cat.slug)}` })),
    ];
    const socials = [
        { name: "Instagram", href: settings.instagram_url, Icon: Instagram },
        { name: "Facebook", href: settings.facebook_link || settings.facebook_url, Icon: Facebook },
    ].filter((social) => social.href);

    const contactInfo = {
        address: settings.contact_address || settings.site_address || "Gulshan-2, Dhaka, Bangladesh",
        phone: settings.contact_phone || settings.site_phone || "+880 1234 567890",
        email: settings.contact_email || settings.site_email || "legacy@noorbanu.com",
        whatsapp: settings.whatsapp_number || "",
    };
    const telHref = (n) => `tel:${String(n).replace(/[^\d+]/g, "")}`;
    const contacts = [
        { Icon: MapPin, text: contactInfo.address },
        { Icon: Phone, text: contactInfo.phone, href: telHref(contactInfo.phone) },
        contactInfo.whatsapp && {
            Icon: MessageCircle,
            text: `WhatsApp ${contactInfo.whatsapp}`,
            href: `https://wa.me/${contactInfo.whatsapp.replace(/\D/g, "")}`,
            external: true,
        },
        { Icon: Mail, text: contactInfo.email, href: `mailto:${contactInfo.email}` },
    ].filter(Boolean);

    return (
        <footer className="bg-emerald-royal text-white pt-12 md:pt-16 relative overflow-hidden">
            <div className="max-w-7xl mx-auto px-4 md:px-6 grid grid-cols-2 lg:grid-cols-[1.3fr_1fr_1fr_1.3fr] gap-x-6 gap-y-10 lg:gap-12 mb-10 md:mb-12">
                {/* Brand */}
                <div className="col-span-2 sm:col-span-1">
                    <div className="relative h-[72px] w-[72px] md:h-[84px] md:w-[84px] mb-4">
                        <Image src="/img/logo.png" alt="Noor Banu Dhaka" fill loading="lazy" sizes="84px" className="object-contain" />
                    </div>
                    <p className="text-muslin-cream/90 text-sm md:text-[15px] leading-relaxed mb-5 max-w-sm">
                        Bringing back the best of Dhaka heritage. We make beautiful clothes for the modern monarch. Made in Dhaka, delivered to your home with love.
                    </p>
                    <div className="flex gap-3">
                        {socials.map(({ name, href, Icon }) => (
                            <a
                                key={name}
                                href={href}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="w-11 h-11 rounded-full bg-white/10 border border-white/20 flex items-center justify-center hover:bg-heritage-gold hover:border-transparent transition-colors"
                                aria-label={`Follow Noor Banu on ${name}`}
                            >
                                <Icon size={20} />
                            </a>
                        ))}
                    </div>
                </div>

                {/* On phones the two link lists sit side by side, with contact details below. */}
                <div className="sm:order-2 lg:order-none"><LinkColumn title="Royal Boutique" links={shopLinks} /></div>
                <div className="sm:order-3 lg:order-none"><LinkColumn title="Talk To Us" links={HELP_LINKS} /></div>

                {/* Contact */}
                <div className="col-span-2 sm:col-span-1 sm:order-1 lg:order-none">
                    <h4 className={HEADING}>Find Us</h4>
                    <ul className="space-y-3.5 text-sm md:text-[15px] text-muslin-cream/90">
                        {contacts.map(({ Icon, text, href, external }) => (
                            <li key={text} className="flex items-start gap-3">
                                <Icon size={18} className="text-gold-accent flex-shrink-0 mt-0.5" aria-hidden="true" />
                                {href ? (
                                    <a
                                        href={href}
                                        {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                                        className="hover:text-gold-accent transition-colors break-words min-w-0"
                                    >
                                        {text}
                                    </a>
                                ) : (
                                    <span>{text}</span>
                                )}
                            </li>
                        ))}
                    </ul>
                </div>
            </div>

            <div className="border-t border-white/15 py-5 text-center px-16 md:px-20">
                <p className="text-muslin-cream/80 text-xs md:text-sm">
                    &copy; {new Date().getFullYear()} Noor Banu Palace • Dhaka. Crafted for the Nawabi Spirit.
                </p>
            </div>
        </footer>
    );
}
