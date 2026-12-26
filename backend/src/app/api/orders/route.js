import { after } from "next/server";
import { handle, HttpError, json } from "@/lib/server/http";
import { placeOrder } from "@/lib/server/checkout";
import { customerFromRequest } from "@/lib/server/auth";
import { emailEnabled } from "@/lib/server/email";
import { readOrderForm } from "@/lib/server/orderForm";
import { toCustomerArray } from "@/lib/server/orders";
import { throttleOrders } from "@/lib/server/rateLimit";
import { getSetting } from "@/lib/server/settings";
import { sendOrderEmails } from "@/lib/server/shopEmails";

// Cash on Delivery orders. Card orders go through /api/checkout/payment-intent.
export const POST = handle(async (request) => {
    await throttleOrders(request);
    if ((await getSetting("cod_enabled", "1")) === "0") {
        throw new HttpError(403, "Cash on Delivery is not available. Please pay by card.");
    }
    const { customer, items, coupon_code } = await readOrderForm(request);

    // Guests can order too; a valid customer token links the order to their account.
    const account = await customerFromRequest(request);
    const order = await placeOrder({ ...customer, user_id: account?.user.id ?? null }, items, coupon_code);
    after(() => sendOrderEmails(order.id));

    return json({ message: "Order placed successfully", data: toCustomerArray(order), email_confirmation: emailEnabled() }, 201);
});
