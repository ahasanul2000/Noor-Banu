import { Suspense } from "react";
import { Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { ContactForm } from "@/components/contact/ContactForm";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { api } from "@/lib/api";
import { getContact } from "@/lib/contact";

export const metadata = {
    title: "Contact Us",
    description: "Ask Noor Banu about a piece, a size, your order or a return.",
};

export default async function ContactPage() {
    const { address, phone, phoneHref, email, emailHref, whatsapp, whatsappHref } = getContact(await api.getSettings());
    const details = [
        { title: "Phone", text: phone, href: phoneHref, Icon: Phone },
        { title: "WhatsApp", text: whatsapp, href: whatsappHref, Icon: MessageCircle },
        { title: "Email", text: email, href: emailHref, Icon: Mail },
        { title: "Address", text: address, Icon: MapPin },
    ].filter((detail) => detail.text);

    return (
        <main className="min-h-screen bg-muslin-cream">
            <Navbar />
            <SectionHeader title="Contact Us" subtitle="We are happy to help" />

            <section className="py-12 md:py-20 px-4 md:px-6 max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-[2fr_3fr] gap-10 lg:gap-16 items-start">
                <div className="space-y-8">
                    <p className="text-lg leading-relaxed text-emerald-royal/85 max-w-md">
                        Ask us about a piece, a size, your order or a return. Send us a message and we&apos;ll reply by email.
                    </p>
                    <ul className="space-y-6">
                        {details.map(({ title, text, href, Icon }) => (
                            <li key={title} className="flex items-start gap-4">
                                <span className="w-11 h-11 bg-emerald-royal/10 rounded-full flex items-center justify-center text-emerald-royal shrink-0">
                                    <Icon size={20} aria-hidden="true" />
                                </span>
                                <div className="min-w-0">
                                    <h2 className="font-serif text-lg text-emerald-royal">{title}</h2>
                                    {href ? (
                                        <a href={href} className="text-emerald-royal/85 underline underline-offset-4 hover:text-heritage-gold break-words">{text}</a>
                                    ) : (
                                        <p className="text-emerald-royal/85">{text}</p>
                                    )}
                                </div>
                            </li>
                        ))}
                    </ul>
                </div>

                <div className="relative overflow-hidden bg-white p-5 sm:p-8 md:p-10 border-t-4 border-heritage-gold shadow-xl">
                    <Suspense fallback={<div className="min-h-[480px]" />}>
                        <ContactForm />
                    </Suspense>
                </div>
            </section>

            <Footer />
        </main>
    );
}
