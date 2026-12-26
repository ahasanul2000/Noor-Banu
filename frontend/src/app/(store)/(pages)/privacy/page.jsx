import Link from "next/link";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { Prose, ProseSection } from "@/components/ui/Prose";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { SITE_NAME } from "@/constants/site";
import { api } from "@/lib/api";
import { getContact } from "@/lib/contact";

export const metadata = {
    title: "Privacy Policy",
    description: "What Noor Banu knows about you, what we use it for, and how to see, correct or delete it.",
};

// Change this date together with the text.
const UPDATED = "26 December 2026";

export default async function PrivacyPage() {
    const { email, emailHref } = getContact(await api.getSettings());

    return (
        <main className="min-h-screen bg-white">
            <Navbar />
            <SectionHeader title="Privacy Policy" subtitle="Your details" />
            <Prose>
                <p>
                    This page explains what {SITE_NAME} knows about you when you use this website, what we use it for and what you can do about it.
                    Last updated: {UPDATED}.
                </p>

                <ProseSection title="What we collect">
                    <ul>
                        <li><strong>When you order:</strong> your name, phone number, email and delivery address, what you ordered, and any note you add.</li>
                        <li><strong>When you create an account:</strong> your name, mobile number, your email and address if you add them, and your password. We store the password scrambled, so we can&apos;t read it.</li>
                        <li><strong>When you write to us:</strong> your name, email, phone number if you give it, and your message.</li>
                        <li><strong>When you subscribe to news:</strong> your email.</li>
                        <li><strong>When you sign in, order or send us something:</strong> your IP address, to stop people from trying too often.</li>
                    </ul>
                </ProseSection>

                <ProseSection title="Card payments">
                    <p>
                        Card payments are handled by <a href="https://stripe.com/au/privacy" target="_blank" rel="noopener noreferrer">Stripe</a>. You type your
                        card details into Stripe&apos;s form, and we never see or store your card number. Stripe also uses cookies and similar means to detect fraud.
                    </p>
                </ProseSection>

                <ProseSection title="What we use it for">
                    <ul>
                        <li>To pack and deliver your order, and to contact you about it.</li>
                        <li>To answer your questions, and to handle returns and refunds.</li>
                        <li>To send you news, only if you subscribed. Tell us when you want to stop.</li>
                        <li>To keep the shop safe and to keep the records the law asks for.</li>
                    </ul>
                    <p>We don&apos;t sell your details, and we don&apos;t use advertising or tracking cookies.</p>
                </ProseSection>

                <ProseSection title="What stays in your browser">
                    <p>
                        Your bag, your wishlist, the delivery details from your last order and your sign-in are stored in your own browser, so you don&apos;t have to
                        enter them again. Clearing the site data in your browser removes them.
                    </p>
                </ProseSection>

                <ProseSection title="Who else sees it">
                    <p>Only the companies we need to run the shop, and only what they need for it:</p>
                    <ul>
                        <li>the delivery company that brings your order,</li>
                        <li>Stripe, for card payments,</li>
                        <li>the companies that host this website, its database and its email.</li>
                    </ul>
                    <p>
                        Our website and database run on servers in Singapore, and some of these companies also handle data in other countries, such as the
                        United States. We also share details when the law requires it.
                    </p>
                </ProseSection>

                <ProseSection title="Seeing, correcting or deleting your details">
                    <p>
                        With an account you can see and change most of your details on the <Link href="/account">account page</Link>. For anything else,
                        such as getting a copy of what we have about you or having it deleted,{" "}
                        {email ? <>write to <a href={emailHref}>{email}</a></> : <Link href="/contact">send us a message</Link>}.
                        We may have to keep some order records for as long as the law asks.
                    </p>
                </ProseSection>

                <ProseSection title="If you are not happy">
                    <p>
                        Please <Link href="/contact">tell us</Link> first, so we can put it right. If you are not satisfied with our answer, you can complain to
                        the <a href="https://www.oaic.gov.au" target="_blank" rel="noopener noreferrer">Office of the Australian Information Commissioner</a>.
                    </p>
                </ProseSection>
            </Prose>
            <Footer />
        </main>
    );
}
