import "server-only";

// E-mail goes out through Resend (https://resend.com), which needs an account and the shop's own
// domain. Until RESEND_API_KEY and EMAIL_FROM are set nothing is sent, and new orders and messages
// only show in the admin panel.
const API_KEY = process.env.RESEND_API_KEY;
const FROM = process.env.EMAIL_FROM; // e.g. "Noor Banu <orders@example.com.au>"

// The test suite receives the e-mails itself on this local port. Ignored in production.
const mockPort = process.env.NODE_ENV === "production" ? null : process.env.EMAIL_MOCK_PORT;
const API_URL = mockPort ? `http://127.0.0.1:${mockPort}/emails` : "https://api.resend.com/emails";

const TRIES = 3;

export const emailEnabled = () => Boolean(API_KEY && FROM);

/**
 * Send one e-mail. `key` names it (e.g. "order-NB000123-7K4QX-customer"): Resend sends only one
 * with the same key, so trying again is safe. A failure is logged and not thrown, because the order
 * or message it is about has already been saved.
 */
export async function sendEmail({ key, to, replyTo, subject, html, text }) {
    if (!emailEnabled() || !to) return;
    for (let attempt = 1; attempt <= TRIES; attempt++) {
        let problem;
        let temporary = true;
        try {
            const res = await fetch(API_URL, {
                method: "POST",
                headers: { Authorization: `Bearer ${API_KEY}`, "Content-Type": "application/json", "Idempotency-Key": key },
                body: JSON.stringify({ from: FROM, to: [to], reply_to: replyTo || undefined, subject: subject.replace(/\s+/g, " "), html, text }),
                signal: AbortSignal.timeout(10_000),
            });
            if (res.ok) return;
            problem = `${res.status} ${(await res.text()).slice(0, 300)}`;
            temporary = res.status === 429 || res.status >= 500;
        } catch (error) {
            problem = error;
        }
        if (!temporary || attempt === TRIES) {
            console.error(`Could not send the e-mail ${key}:`, problem);
            return;
        }
        await new Promise((resolve) => setTimeout(resolve, attempt * 1000));
    }
}
