import { after } from "next/server";
import { handle, json, readJson } from "@/lib/server/http";
import { prisma } from "@/lib/server/db";
import { throttle } from "@/lib/server/rateLimit";
import { sendMessageEmail } from "@/lib/server/shopEmails";
import { validate } from "@/lib/server/validate";

/** The form on the contact page. Messages are kept for the admin panel and e-mailed to the shop. */
export const POST = handle(async (request) => {
    await throttle(request, "contact", 5);
    // Like the hourly order limit: only when the visitor's real address is known.
    if (process.env.PROXY_SECRET) await throttle(request, "contact-hour", 20, 60);

    const body = await readJson(request);
    const data = validate(
        body,
        {
            name: { required: true, string: true, max: 120 },
            email: { required: true, string: true, email: true, max: 150 },
            phone: { string: true, max: 30 },
            topic: { string: true, max: 80 },
            message: { required: true, string: true, max: 3000 },
        },
        {
            "name.required": "Please enter your name.",
            "email.required": "Please enter your email address, so we can answer you.",
            "email.email": "Please enter a valid email address.",
            "message.required": "Please write your message.",
        }
    );
    // The page hides the "website" field, so only a program that fills in everything sends one. It
    // gets the usual answer, but its message isn't kept.
    if (!body.website) {
        const message = await prisma.contactMessage.create({ data });
        after(() => sendMessageEmail(message));
    }
    return json({ message: "Thank you! We have received your message and will reply by email." }, 201);
});
