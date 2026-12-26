import { after } from "next/server";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "./db";
import { plain } from "./serialize";
import { sendOrderEmails } from "./shopEmails";
import { stockChange } from "./products";
import { ORDER_STATUSES, RESTOCKED_STATUSES } from "@/lib/orderStatus";

/** What a customer may see about their order (no admin notes). */
export function toCustomerArray(order) {
    const o = plain(order);
    return {
        order_number: o.order_number,
        status: o.status,
        status_label: ORDER_STATUSES[o.status] ?? (o.status ? o.status[0].toUpperCase() + o.status.slice(1) : ""),
        payment_method: o.payment_method,
        payment_status: o.payment_status,
        customer_name: o.customer_name,
        customer_phone: o.customer_phone,
        shipping_address: o.shipping_address,
        city: o.city,
        state: o.state,
        postcode: o.postcode,
        shipping_area: o.shipping_area,
        subtotal: o.subtotal,
        discount: o.discount,
        shipping_cost: o.shipping_cost,
        total: o.total,
        coupon_code: o.coupon_code,
        created_at: o.created_at,
        items: (o.order_items || []).map((i) => ({
            product_id: i.product_id,
            product_name: i.product_name,
            product_image: i.product_image,
            size: i.size,
            color: i.color,
            unit_price: i.unit_price,
            quantity: i.quantity,
            line_total: i.line_total,
        })),
    };
}

/** Put an order's items back in stock (direction 1) or take them again (-1). */
export async function moveStock(tx, items, direction) {
    const ids = [...new Set(items.map((item) => item.product_id).filter(Boolean))];
    if (!ids.length) return;
    // Lock the products (always in the same order) so changes at the same moment don't overwrite each other.
    await tx.$queryRaw`SELECT id FROM products WHERE id IN (${Prisma.join(ids)}) ORDER BY id FOR UPDATE`;
    for (const item of items) {
        if (!item.product_id) continue;
        const product = await tx.product.findUnique({ where: { id: item.product_id } });
        if (!product) continue;
        await tx.product.update({
            where: { id: product.id },
            data: stockChange(product, item.size, direction * item.quantity),
        });
    }
}

/**
 * Update an order from the admin panel. Moving into Cancelled/Returned puts the items back
 * in stock; moving out of those statuses takes the stock again.
 * Resolves to { order, nowCod }, or null when there is no such order.
 */
export async function updateOrder(id, data) {
    return prisma.$transaction(async (tx) => {
        // Lock the order so a double click or a second admin can't move its stock twice.
        await tx.$queryRaw`SELECT id FROM orders WHERE id = ${id} FOR UPDATE`;
        const before = await tx.order.findUnique({ where: { id }, include: { order_items: true } });
        if (!before) return null;

        const was = RESTOCKED_STATUSES.includes(before.status);
        const now = RESTOCKED_STATUSES.includes(data.status ?? before.status);
        const unpaid = (data.payment_status ?? before.payment_status) === "unpaid";
        // A cancelled order can't be paid by card any more, so a reopened one is paid on delivery.
        const nowCod = was && !now && unpaid && before.payment_method === "card";

        const order = await tx.order.update({ where: { id }, data: nowCod ? { ...data, payment_method: "cod" } : data });
        if (was !== now) await moveStock(tx, before.order_items, now ? 1 : -1);
        return { order, nowCod };
    });
}

/**
 * Stripe took the money for this payment. Only an unpaid order changes, so a repeated or late
 * message can't undo what happened since: a shipped, cancelled or refunded order stays as it is.
 * For the same reason the e-mails about the order go out once.
 */
export async function markOrderPaid(paymentIntentId) {
    const [order] = await prisma.$queryRaw`
        UPDATE orders
        SET payment_status = 'paid',
            status = CASE WHEN status = 'pending' THEN 'confirmed' ELSE status END,
            updated_at = now()
        WHERE payment_intent_id = ${paymentIntentId} AND payment_status = 'unpaid'
        RETURNING id`;
    if (order) after(() => sendOrderEmails(order.id));
}
