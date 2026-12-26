// The order a customer has just placed, kept in their browser for the confirmation page.

const PLACED = "noorbanu_last_order"; // in sessionStorage: until the tab is closed
const PAYING = "noorbanu_paying_order"; // in localStorage, because a bank's page may return in another tab

function read(storage, key, orderNumber) {
    try {
        const order = JSON.parse(window[storage].getItem(key) || "null");
        return order?.order_number && (!orderNumber || order.order_number === orderNumber) ? order : null;
    } catch {
        return null;
    }
}

function write(storage, key, order) {
    try {
        if (order) window[storage].setItem(key, JSON.stringify(order));
        else window[storage].removeItem(key);
    } catch { /* storage unavailable */ }
}

/** `payment` says how it went for an order paid online: "paid" or "processing". */
export function savePlacedOrder(order) {
    write("sessionStorage", PLACED, order);
    write("localStorage", PAYING, null);
}

/** An order whose card form is open. Some payments finish on another site, so this page may be gone by then. */
export const savePayingOrder = (order) => write("localStorage", PAYING, order);
export const forgetPayingOrder = () => write("localStorage", PAYING, null);

export const readPlacedOrder = (orderNumber) =>
    read("sessionStorage", PLACED, orderNumber) ?? (orderNumber ? read("localStorage", PAYING, orderNumber) : null);

/** The customer is back from paying on another site. Returns false when this order was finished before. */
export function finishPayingOrder(orderNumber, payment) {
    const order = orderNumber ? read("localStorage", PAYING, orderNumber) : null;
    if (order) savePlacedOrder({ ...order, payment });
    return Boolean(order);
}
