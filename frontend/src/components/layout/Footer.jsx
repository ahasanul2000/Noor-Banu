"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Instagram, Facebook, MapPin, Phone, Mail, MessageCircle } from "lucide-react";

import { useStore } from "@/context/StoreContext";
import { SITE_NAME } from "@/constants/site";
import { api } from "@/lib/api";
import { getContact } from "@/lib/contact";

const HELP_LINKS = [
    { name: "Contact us", href: "/contact" },
    { name: "Track your order", href: "/track-order" },
    { name: "Delivery & returns", href: "/shipping-returns" },
    { name: "Size guide", href: "/size-guide" },
    { name: "Questions & answers", href: "/faq" },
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

    const { address, phone, phoneHref, whatsapp, whatsappHref, email, emailHref } = getContact(settings);
    const contacts = [
        address && { Icon: MapPin, text: address },
        phone && { Icon: Phone, text: phone, href: phoneHref },
        whatsapp && { Icon: MessageCircle, text: `WhatsApp ${whatsapp}`, href: whatsappHref, external: true },
        email && { Icon: Mail, text: email, href: emailHref },
        !phone && !whatsapp && !email && { Icon: Mail, text: "Send us a message", href: "/contact" },
    ].filter(Boolean);

    return (
        <footer className="bg-emerald-royal text-white pt-12 md:pt-16 relative overflow-hidden">
            <div className="max-w-7xl mx-auto px-4 md:px-6 grid grid-cols-2 lg:grid-cols-[1.3fr_1fr_1fr_1.3fr] gap-x-6 gap-y-10 lg:gap-12 mb-10 md:mb-12">
                {/* Brand */}
                <div className="col-span-2 sm:col-span-1">
                    <div className="relative h-[72px] w-[72px] md:h-[84px] md:w-[84px] mb-4">
                        <Image src="/img/logo.png" alt="Noor Banu" fill loading="lazy" sizes="84px" className="object-contain" />
                    </div>
                    <p className="text-muslin-cream/90 text-sm md:text-[15px] leading-relaxed mb-5 max-w-sm">
                        Bringing the best of Dhaka&apos;s heritage to you: sharara sets, lehengas, sarees and three pieces, delivered across Australia.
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
                <div className="sm:order-2 lg:order-none"><LinkColumn title="Shop" links={shopLinks} /></div>
                <div className="sm:order-3 lg:order-none"><LinkColumn title="Help" links={HELP_LINKS} /></div>

                {/* Contact */}
                <div className="col-span-2 sm:col-span-1 sm:order-1 lg:order-none">
                    <h4 className={HEADING}>Contact</h4>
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
                <p className="text-muslin-cream/80 text-xs md:text-sm flex flex-wrap justify-center gap-x-4 gap-y-1">
                    <span>&copy; {new Date().getFullYear()} {SITE_NAME}</span>
                    {settings.abn?.trim() && <span>ABN {settings.abn}</span>}
                    <Link href="/privacy" className="underline underline-offset-4 hover:text-gold-accent">Privacy policy</Link>
                    <Link href="/terms" className="underline underline-offset-4 hover:text-gold-accent">Terms</Link>
                </p>
            </div>
        </footer>
    );
}
