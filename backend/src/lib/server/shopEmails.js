import "server-only";
import { prisma } from "./db";
import { emailEnabled, sendEmail } from "./email";
import { getSetting } from "./settings";
import { DELIVERY_TIMES, RESTOCKED_STATUSES, SHIPPING_AREAS, suburbLine } from "@/lib/orderStatus";

// The storefront's address, for links. FRONTEND_URL may list several; the first is the main one.
const SITE_URL = (process.env.FRONTEND_URL || "http://localhost:3000").split(",")[0].trim().replace(/\/+$/, "");

const escapeHtml = (value) =>
    String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const money = (amount) => `A$${Number(amount).toLocaleString("en-AU", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** Who hears about new orders and messages: order_alert_email in Site settings, or else the public contact address. */
const shopInbox = async () => (await getSetting("order_alert_email")) || getSetting("contact_email");

/**
 * Build the HTML and the plain text of an e-mail from the same parts:
 * a string is a paragraph, { heading }, { rows: [[left, right], …] }, { lines: […] } or { link: [label, url] }.
 */
function compose(brand, parts) {
    const p = (html, style = "") => `<p style="margin:0 0 16px;line-height:1.5;${style}">${html}</p>`;
    const html = parts.map((part) => {
        if (typeof part === "string") return p(escapeHtml(part));
        if (part.heading) return `<h2 style="margin:24px 0 8px;font-size:15px;color:#064e3b">${escapeHtml(part.heading)}</h2>`;
        if (part.lines) return p(part.lines.map((line) => escapeHtml(line).replace(/\n/g, "<br>")).join("<br>"));
        if (part.link) {
            const [label, url] = part.link;
            return p(`<a href="${escapeHtml(url)}" style="display:inline-block;padding:12px 24px;background:#064e3b;color:#ffffff;font-weight:bold;text-decoration:none">${escapeHtml(label)}</a>`);
        }
        const cell = "padding:8px 0;border-bottom:1px solid #e7e5e4;vertical-align:top";
        return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:0 0 16px;font-size:15px">${part.rows
            .map(([left, right]) => `<tr><td style="${cell}">${escapeHtml(left)}</td><td align="right" style="${cell};padding-left:16px;white-space:nowrap">${escapeHtml(right)}</td></tr>`)
            .join("")}</table>`;
    });
    const text = parts.map((part) => {
        if (typeof part === "string") return part;
        if (part.heading) return part.heading.toUpperCase();
        if (part.lines) return part.lines.join("\n");
        if (part.link) return part.link.join(": ");
        return part.rows.map((row) => row.join(": ")).join("\n");
    });
    return {
        html: `<!doctype html><html lang="en"><body style="margin:0;background:#fdfbf7;color:#1c1917;font-family:Arial,Helvetica,sans-serif;font-size:15px">`
            + `<div style="max-width:560px;margin:0 auto;padding:24px 16px"><p style="margin:0 0 24px;font-family:Georgia,serif;font-size:22px;color:#064e3b">${escapeHtml(brand)}</p>`
            + `${html.join("")}</div></body></html>`,
        text: `${text.join("\n\n")}\n`,
    };
}

/**
 * Tell the customer and the shop about an order: right away for Cash on Delivery, and for a card
 * order once it is paid.
 */
export async function sendOrderEmails(id) {
    if (!emailEnabled()) return;
    const [order, inbox, contactEmail, brandName] = await Promise.all([
        prisma.order.findUnique({ where: { id }, include: { order_items: { orderBy: { id: "asc" } } } }),
        shopInbox(), getSetting("contact_email"), getSetting("brand_name", "Noor Banu"),
    ]);
    if (!order) return;

    const number = order.order_number;
    const total = money(order.total);
    const card = order.payment_method === "card";
    // Paid just as the order was being cancelled: nothing will be sent, so the money has to go back.
    const refund = card && RESTOCKED_STATUSES.includes(order.status);

    const details = [
        { rows: order.order_items.map((item) => [
            `${item.quantity} × ${item.product_name}${[item.size && ` · Size ${item.size}`, item.color && ` · ${item.color}`].filter(Boolean).join("")}`,
            money(item.line_total),
        ]) },
        { rows: [
            ["Subtotal", money(order.subtotal)],
            ...(Number(order.discount) > 0 ? [[`Discount${order.coupon_code ? ` (${order.coupon_code})` : ""}`, `− ${money(order.discount)}`]] : []),
            [`Delivery (${SHIPPING_AREAS[order.shipping_area] ?? "standard"})`, Number(order.shipping_cost) > 0 ? money(order.shipping_cost) : "Free"],
            ["Total", total],
        ] },
        { heading: "Delivery address" },
        { lines: [order.customer_name, order.shipping_address, suburbLine(order), order.customer_phone].filter(Boolean) },
    ];

    if (!refund) {
        const track = `${SITE_URL}/track-order?order=${encodeURIComponent(number)}&phone=${encodeURIComponent(order.customer_phone ?? "")}`;
        await sendEmail({
            key: `order-${number}-customer`,
            to: order.customer_email,
            replyTo: contactEmail,
            subject: `Your ${brandName} order ${number}`,
            ...compose(brandName, [
                `Thank you, ${order.customer_name}! We have received your order ${number}.`,
                card ? `You paid ${total} by card.` : `Please have ${total} ready in cash when your order arrives.`,
                ...details,
                `It should arrive in ${DELIVERY_TIMES[order.shipping_area] ?? "a few business days"}.`,
                { link: ["Track your order", track] },
                contactEmail ? "Questions? Just reply to this e-mail." : `Questions? Send us a message: ${SITE_URL}/contact`,
            ]),
        });
    }

    await sendEmail({
        key: `order-${number}-shop`,
        to: inbox,
        replyTo: order.customer_email,
        subject: refund ? `Refund needed: ${number} was paid but is cancelled` : `New order ${number}: ${total}, ${card ? "paid by card" : "Cash on Delivery"}`,
        ...compose(brandName, [
            refund
                ? `The customer paid ${total} by card for order ${number}, but the order is cancelled. Please refund the payment in Stripe.`
                : `${order.customer_name} placed order ${number}. ${card ? `${total} was paid by card.` : `Collect ${total} in cash on delivery.`}`,
            ...details,
            ...(order.customer_email ? [{ lines: [`E-mail: ${order.customer_email}`] }] : []),
            ...(order.note ? [{ heading: "Customer note" }, { lines: [order.note] }] : []),
            { link: ["Open in the admin panel", `${SITE_URL}/admin/orders/${order.id}`] },
        ]),
    });
}

/** Pass a message from the contact page on to the shop. Replying to the e-mail answers the customer. */
export async function sendMessageEmail(message) {
    if (!emailEnabled()) return;
    const [inbox, brandName] = await Promise.all([shopInbox(), getSetting("brand_name", "Noor Banu")]);
    await sendEmail({
        key: `message-${message.id}-${message.created_at.getTime()}`,
        to: inbox,
        replyTo: message.email,
        subject: `Message from ${message.name}${message.topic ? `: ${message.topic}` : ""}`,
        ...compose(brandName, [
            { lines: [message.message] },
            { lines: [`From: ${message.name}`, `E-mail: ${message.email}`, ...(message.phone ? [`Phone: ${message.phone}`] : [])] },
            { link: ["Open in the admin panel", `${SITE_URL}/admin/messages/${message.id}`] },
        ]),
    });
}
