import { formatPrice } from "@/lib/utils";

/** The delivery prices and return time from Site settings, for the pages that explain them. */
export function getPolicy(settings) {
    const number = (key, fallback) => {
        const value = settings?.[key];
        return value === undefined || value === null || value === "" ? fallback : Number(value) || 0;
    };
    const freeFrom = number("free_shipping_threshold", 0);
    return {
        // The same defaults as the backend's shippingCost().
        prices: {
            inside_dhaka: formatPrice(number("shipping_inside_dhaka", 9.95)),
            outside_dhaka: formatPrice(number("shipping_outside_dhaka", 14.95)),
        },
        freeFrom: freeFrom > 0 ? formatPrice(freeFrom) : "",
        returnDays: number("return_days", 14), // 0: nothing is taken back for a change of mind
        cod: settings?.cod_enabled !== "0",
    };
}
