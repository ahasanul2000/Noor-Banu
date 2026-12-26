import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { api } from "@/lib/api";
import { AREA_HELP, DELIVERY_TIMES, SHIPPING_AREAS } from "@/lib/orderStatus";
import { getPolicy } from "@/lib/policy";

export const metadata = {
    title: "Questions & Answers",
    description: "Answers about delivery, payment, returns, sizes and care at Noor Banu.",
};

const contact = (text) => <Link href="/contact">{text}</Link>;

function topics({ prices, freeFrom, returnDays, cod }) {
    const areas = Object.keys(SHIPPING_AREAS);
    return [
        {
            title: "Orders & delivery",
            questions: [
                ["Where do you deliver?", <>We deliver across Australia. At checkout you choose {areas.map((area) => `${SHIPPING_AREAS[area]} (${AREA_HELP[area].toLowerCase()})`).join(" or ")}.</>],
                ["What does delivery cost, and how long does it take?", <>
                    {areas.map((area) => `${SHIPPING_AREAS[area]}: ${prices[area]}, usually ${DELIVERY_TIMES[area]}.`).join(" ")}
                    {freeFrom && ` Delivery is free on orders of ${freeFrom} or more.`}
                </>],
                ["How can I pay?", cod
                    ? "By card when you order, or in cash when your order arrives. Card payments go through Stripe's secure form, and we never see your card number."
                    : "By card when you order. Payments go through Stripe's secure form, and we never see your card number."],
                ["How do I follow my order?", <>Enter your order number and phone number on the <Link href="/track-order">track order page</Link>. With an account, all your orders are on your <Link href="/account">account page</Link> too.</>],
                ["Can I change or cancel my order?", <>Yes, as long as it hasn&apos;t been sent. {contact("Send us a message")} with your order number as soon as you can.</>],
            ],
        },
        {
            title: "Returns & exchanges",
            questions: [
                ["What if it doesn't fit, or I change my mind?", returnDays > 0
                    ? <>You have {returnDays} days from the day your order arrives to exchange or return it, unworn and with its tags. {contact("Send us a message")} first, and we&apos;ll tell you where to send it.</>
                    : <>We don&apos;t take items back because of a change of mind, so please check the <Link href="/size-guide">size guide</Link> or {contact("ask us")} before you order.</>],
                ["What if something is faulty or not what I ordered?", <>{contact("Tell us")} and we&apos;ll put it right. You are entitled to a repair, a replacement or a refund, depending on the problem. The <Link href="/shipping-returns#faulty">delivery and returns page</Link> has the details.</>],
            ],
        },
        {
            title: "Sizes & care",
            questions: [
                ["How do I choose my size?", <>Compare your own measurements with the <Link href="/size-guide">size guide</Link>. If you are between two sizes or not sure, {contact("ask us")} and mention the piece you like.</>],
                ["How do I look after my pieces?", "Have silk and anything with embroidery, beads or sequins dry cleaned. Keep them in a cool, dry place out of the sun, wrapped in a soft cotton cloth. If a piece needs something else, its product page says so."],
                ["What makes a Jamdani special?", "Jamdani is woven on a handloom. The weaver adds every motif by hand while the cloth is being made, so no two pieces are exactly the same."],
                ["Can you make something to order?", <>{contact("Tell us")} what you have in mind and when you need it. We&apos;ll tell you whether we can make it, how long it takes and what it costs.</>],
            ],
        },
    ];
}

export default async function FAQPage() {
    const policy = getPolicy(await api.getSettings());

    return (
        <main className="min-h-screen bg-muslin-cream">
            <Navbar />
            <SectionHeader title="Questions & Answers" subtitle="How can we help?" />

            <section className="py-12 md:py-20 max-w-4xl mx-auto px-4 md:px-6 space-y-12 md:space-y-16">
                {topics(policy).map(({ title, questions }) => (
                    <div key={title} className="space-y-5">
                        <h2 className="font-serif text-2xl md:text-3xl text-emerald-royal border-b border-heritage-gold/20 pb-4">{title}</h2>
                        <div className="bg-white rounded-2xl px-5 md:px-8 shadow-md border border-heritage-gold/10">
                            {questions.map(([question, answer]) => (
                                <details key={question} className="group border-b border-heritage-gold/10 last:border-0">
                                    <summary className="flex items-center justify-between gap-4 py-5 font-serif text-lg md:text-xl text-emerald-royal hover:text-heritage-gold transition-colors list-none [&::-webkit-details-marker]:hidden">
                                        {question}
                                        <ChevronDown size={20} className="shrink-0 text-heritage-gold transition-transform group-open:rotate-180" aria-hidden="true" />
                                    </summary>
                                    <p className="pb-6 max-w-2xl text-[15px] md:text-base leading-relaxed text-emerald-royal/85 [&_a]:font-bold [&_a]:underline [&_a]:underline-offset-4 [&_a:hover]:text-heritage-gold">
                                        {answer}
                                    </p>
                                </details>
                            ))}
                        </div>
                    </div>
                ))}

                <div className="bg-emerald-royal text-white text-center rounded-2xl px-6 py-12 space-y-5">
                    <h2 className="text-2xl md:text-3xl font-serif">Didn&apos;t find your answer?</h2>
                    <Link
                        href="/contact"
                        className="inline-block bg-heritage-gold text-white px-10 py-4 font-bold uppercase tracking-widest text-xs hover:bg-white hover:text-emerald-royal transition-colors"
                    >
                        Send us a message
                    </Link>
                </div>
            </section>

            <Footer />
        </main>
    );
}
