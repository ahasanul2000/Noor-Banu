import "server-only";
import { prisma } from "./db";
import { markOrderPaid, moveStock } from "./orders";
import { closePaymentIntent, stripe } from "./stripe";

// How long an unpaid card order may keep its items. After that they go back on sale.
export const HOLD_MINUTES = 30;

/** Cancel an order that was never paid: its items go back in stock and its coupon can be used again. */
export async function cancelUnpaid(id) {
    await prisma.$transaction(async (tx) => {
        // Only one caller can make this change, so the stock is never given back twice.
        const { count } = await tx.order.updateMany({
            where: { id, status: "pending", payment_status: "unpaid" },
            data: { status: "cancelled" },
        });
        if (!count) return;
        const order = await tx.order.findUnique({ where: { id }, include: { order_items: true } });
        await moveStock(tx, order.order_items, 1);
        if (order.coupon_code) {
            await tx.$executeRaw`
                UPDATE coupons SET used_count = GREATEST(used_count - 1, 0), updated_at = now()
                WHERE code = ${order.coupon_code}`;
        }
    });
}

/**
 * Cancel an unpaid card order. The payment is closed at Stripe first, so nobody is charged for
 * items that went back on sale. Resolves to:
 * - "cancelled"
 * - "paid": the customer had already paid, so the order goes ahead
 * - "processing": the payment can't be closed yet, so the order is left as it is
 */
export async function cancelCardOrder({ id, payment_intent_id }) {
    if (payment_intent_id) {
        const status = stripe ? await closePaymentIntent(payment_intent_id) : "unknown";
        if (status === "succeeded") {
            await markOrderPaid(payment_intent_id);
            return "paid";
        }
        if (status !== "canceled") return "processing";
    }
    await cancelUnpaid(id);
    return "cancelled";
}

/**
 * Cancel card orders that were left unpaid for HOLD_MINUTES. The shop has no scheduler, so this
 * runs after product and bag requests have been answered: the moments when stock matters.
 */
export async function releaseUnpaidCardOrders() {
    const now = new Date();
    const cutoff = new Date(now.getTime() - HOLD_MINUTES * 60_000);
    // Touching updated_at claims the orders: other requests skip them, and one that can't be
    // closed yet is tried again after another HOLD_MINUTES.
    const orders = await prisma.$queryRaw`
        UPDATE orders SET updated_at = ${now}
        WHERE id IN (
            SELECT id FROM orders
            WHERE status = 'pending' AND payment_status = 'unpaid' AND payment_method = 'card' AND updated_at < ${cutoff}
            ORDER BY id LIMIT 10
            FOR UPDATE SKIP LOCKED
        )
        RETURNING id, payment_intent_id`;
    for (const order of orders) {
        try {
            await cancelCardOrder(order);
        } catch (error) {
            console.error(`Could not release unpaid order ${order.id}:`, error);
        }
    }
}

/**
 * The admin cancelled this order: if its card payment is still open, close it. Resolves to true
 * when the customer turned out to have paid already (the order is then marked paid, to be refunded).
 */
export async function closeCardPayment(order) {
    if (!stripe || !order.payment_intent_id || order.payment_status !== "unpaid") return false;
    try {
        if ((await closePaymentIntent(order.payment_intent_id)) !== "succeeded") return false;
        await markOrderPaid(order.payment_intent_id);
        return true;
    } catch (error) {
        console.error(`Could not close the card payment of order ${order.id}:`, error);
        return false;
    }
}
