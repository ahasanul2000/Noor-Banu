// Shared by the API, the admin panel and the storefront (no server imports here).

export const ORDER_STATUSES = {
    pending: "Pending",
    confirmed: "Confirmed",
    processing: "Processing",
    shipped: "Shipped",
    delivered: "Delivered",
    cancelled: "Cancelled",
    returned: "Returned",
};

export const PAYMENT_STATUSES = {
    unpaid: "Unpaid",
    paid: "Paid",
    refunded: "Refunded",
};

/** How an order is paid. Online also covers the wallets and pay-later services Stripe offers. */
export const PAYMENT_METHODS = {
    cod: "Cash on Delivery",
    card: "Card (online)",
};

/** Orders in these statuses have their items back in stock and don't count as sales. */
export const RESTOCKED_STATUSES = ["cancelled", "returned"];

// The keys are from when the shop delivered in Bangladesh. They are saved in orders, so they stay.
export const SHIPPING_AREAS = {
    inside_dhaka: "Metro",
    outside_dhaka: "Regional",
};

/** Where each delivery area is. Customers choose theirs at checkout. */
export const AREA_HELP = {
    inside_dhaka: "Capital cities and their suburbs",
    outside_dhaka: "Everywhere else in Australia",
};

export const DELIVERY_TIMES = {
    inside_dhaka: "2–5 business days",
    outside_dhaka: "5–10 business days",
};

export const STATES = {
    NSW: "New South Wales",
    VIC: "Victoria",
    QLD: "Queensland",
    WA: "Western Australia",
    SA: "South Australia",
    TAS: "Tasmania",
    ACT: "Australian Capital Territory",
    NT: "Northern Territory",
};

export const POSTCODE = /^\d{4}$/;

/** "Parramatta NSW 2150". Orders from before the shop sold in Australia only have a city. */
export const suburbLine = ({ city, state, postcode }) => [city, state, postcode].filter(Boolean).join(" ");
