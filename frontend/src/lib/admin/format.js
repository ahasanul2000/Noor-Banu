// Formatting shared by admin screens. The shop runs in Australia, so dates show Sydney time.
export const TIME_ZONE = "Australia/Sydney";

// Money in Australian dollars, with cents only when there are any. (Export name kept as `taka` to
// avoid touching every import.)
export const taka = (n) => {
    if (n === null || n === undefined || n === "") return "—";
    const cents = Math.round(Number(n) * 100);
    return `A$${(cents / 100).toLocaleString("en-AU", { minimumFractionDigits: cents % 100 ? 2 : 0 })}`;
};

export const dateTime = (v) =>
    v
        ? new Date(v).toLocaleString("en-GB", {
              timeZone: TIME_ZONE, day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
          })
        : "—";

export const dateOnly = (v) =>
    v ? new Date(v).toLocaleDateString("en-GB", { timeZone: TIME_ZONE, day: "numeric", month: "short", year: "numeric" }) : "—";

/** Read "a.b.c" from an object. */
export const pick = (obj, path) => path.split(".").reduce((o, k) => (o == null ? o : o[k]), obj);

export const STATUS_STYLES = {
    pending: "bg-amber-100 text-amber-800",
    confirmed: "bg-sky-100 text-sky-800",
    processing: "bg-indigo-100 text-indigo-800",
    shipped: "bg-cyan-100 text-cyan-800",
    delivered: "bg-emerald-100 text-emerald-800",
    cancelled: "bg-rose-100 text-rose-800",
    returned: "bg-stone-200 text-stone-700",
};

export const PAYMENT_STYLES = {
    unpaid: "bg-stone-100 text-stone-700",
    paid: "bg-emerald-100 text-emerald-800",
    refunded: "bg-rose-100 text-rose-800",
};

/** Units in stock across all sizes (products without sizes use their single stock count). */
export function totalStock(product) {
    let variants = product?.variants;
    if (typeof variants === "string") {
        try { variants = JSON.parse(variants); } catch { variants = []; }
    }
    return Array.isArray(variants) && variants.length > 0
        ? variants.reduce((sum, v) => sum + (Number(v.stock) || 0), 0)
        : Number(product?.stock) || 0;
}
