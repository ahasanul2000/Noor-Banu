import Link from "next/link";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { Prose, ProseSection } from "@/components/ui/Prose";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { SITE_NAME } from "@/constants/site";
import { api } from "@/lib/api";
import { getContact } from "@/lib/contact";
import { getPolicy } from "@/lib/policy";

export const metadata = {
    title: "Terms",
    description: "The rules for ordering from Noor Banu.",
};

// Change this date together with the text.
const UPDATED = "26 December 2026";

export default async function TermsPage() {
    const settings = await api.getSettings();
    const { address } = getContact(settings);
    const { cod } = getPolicy(settings);
    const abn = settings?.abn?.trim();

    return (
        <main className="min-h-screen bg-white">
            <Navbar />
            <SectionHeader title="Terms" subtitle="Ordering from us" />
            <Prose>
                <p>
                    These terms apply when you order from {SITE_NAME}{abn && ` (ABN ${abn})`}{address && `, ${address}`}. Last updated: {UPDATED}.
                </p>

                <ProseSection title="Your rights come first">
                    <p>
                        Our goods come with guarantees under the Australian Consumer Law that can&apos;t be excluded. Nothing in these terms limits them. What they
                        mean for a faulty item is on the <Link href="/shipping-returns#faulty">delivery and returns page</Link>.
                    </p>
                </ProseSection>

                <ProseSection title="Orders">
                    <ul>
                        <li>Please check your order and your address before you place it. If something is wrong, <Link href="/contact">tell us</Link> as soon as you can: we can change or cancel an order until it is sent.</li>
                        <li>We may cancel an order if an item turns out to be unavailable, if its price was clearly a mistake, or if we can&apos;t deliver to the address. You then get back everything you paid.</li>
                        <li>One order can have up to 20 pieces. <Link href="/contact">Ask us</Link> about bigger orders.</li>
                    </ul>
                </ProseSection>

                <ProseSection title="Prices and payment">
                    <ul>
                        <li>Prices are in Australian dollars. The price that counts is the one shown at checkout when you order, including delivery.</li>
                        <li>You pay {cod ? "by card when you order, or in cash when your order arrives" : "by card when you order"}. A card order is only complete once the payment has gone through. We hold the items for 30 minutes while you pay.</li>
                        <li>You can use one coupon code per order. It can have a minimum order amount or an end date, and can&apos;t be exchanged for cash.</li>
                    </ul>
                </ProseSection>

                <ProseSection title="Delivery and returns">
                    <p>
                        Areas, prices, delivery times and how to exchange or return something are on the <Link href="/shipping-returns">delivery and returns page</Link>.
                    </p>
                </ProseSection>

                <ProseSection title="Photos and colours">
                    <p>
                        We show our pieces as accurately as we can. Colours can look a little different on your screen, and in handmade work small differences
                        between two pieces are normal.
                    </p>
                </ProseSection>

                <ProseSection title="Your account">
                    <p>Keep your password to yourself, and tell us if you think somebody else has used your account.</p>
                </ProseSection>

                <ProseSection title="This website">
                    <p>
                        The texts, photos and designs here belong to {SITE_NAME} or are used with permission. Please ask before you use them. How we handle your
                        details is in our <Link href="/privacy">privacy policy</Link>.
                    </p>
                </ProseSection>

                <ProseSection title="Which law applies">
                    <p>These terms are governed by Australian law.</p>
                </ProseSection>
            </Prose>
            <Footer />
        </main>
    );
}
