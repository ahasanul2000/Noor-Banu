import Link from "next/link";
import { Search } from "lucide-react";
import { adminGet } from "@/lib/adminApi";
import { ORDER_STATUSES, PAYMENT_METHODS, suburbLine } from "@/lib/orderStatus";
import { dateTime, taka } from "@/lib/admin/format";
import { PaymentBadge, StatusBadge } from "@/components/admin/Badges";
import { Pagination } from "@/components/admin/Pagination";

export const metadata = { title: "Orders" };

export default async function OrdersPage({ searchParams }) {
    const sp = await searchParams;
    const query = new URLSearchParams({ status: String(sp.status ?? ""), q: String(sp.q ?? ""), page: String(sp.page ?? "1") });
    const { data: rows, meta } = await adminGet(`orders?${query}`);
    const { status, q, total, page, counts: countBy } = meta;
    const all = Object.values(countBy).reduce((s, n) => s + n, 0);

    const tabHref = (s) => {
        const p = new URLSearchParams();
        if (s) p.set("status", s);
        if (q) p.set("q", q);
        const qs = p.toString();
        return `/admin/orders${qs ? `?${qs}` : ""}`;
    };

    return (
        <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
                <div>
                    <h1 className="font-serif text-3xl text-emerald-royal">Orders</h1>
                    <p className="text-stone-500 text-sm mt-1">{total} {ORDER_STATUSES[status]?.toLowerCase()} orders{status === "todo" ? " to do" : ""}{q ? ` matching “${q}”` : ""}</p>
                </div>
                <form className="relative w-full sm:w-80" action="/admin/orders">
                    {status && <input type="hidden" name="status" value={status} />}
                    <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
                    <input name="q" defaultValue={q} placeholder="Order #, name, phone, postcode…" className="admin-input !pl-9" aria-label="Search orders" />
                </form>
            </div>

            <nav className="flex gap-1.5 overflow-x-auto pb-1" aria-label="Filter by status">
                {[["", "All", all], ["todo", "To do", meta.todo], ...Object.entries(ORDER_STATUSES).map(([k, l]) => [k, l, countBy[k] ?? 0])].map(([key, label, n]) => (
                    <Link
                        key={key || "all"}
                        href={tabHref(key)}
                        aria-current={status === key ? "page" : undefined}
                        className={`shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-bold transition-colors ${
                            status === key ? "bg-emerald-royal text-white border-emerald-royal" : "bg-white border-stone-200 text-stone-600 hover:border-stone-300"
                        }`}
                    >
                        {label} <span className={`ml-1 tabular-nums ${status === key ? "text-white/70" : "text-stone-400"}`}>{n}</span>
                    </Link>
                ))}
            </nav>

            <div className="admin-card overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="admin-table">
                        <thead>
                            <tr><th>Order #</th><th>Customer</th><th>Suburb</th><th>Total</th><th>Status</th><th>Payment</th><th>Placed at</th></tr>
                        </thead>
                        <tbody>
                            {rows.map((o) => (
                                <tr key={o.id}>
                                    <td><Link href={`/admin/orders/${o.id}`} className="font-bold text-emerald-royal hover:underline">{o.order_number}</Link></td>
                                    <td>{o.customer_name}<span className="block text-xs text-stone-500">{o.customer_phone}</span></td>
                                    <td>{suburbLine(o) || "—"}</td>
                                    <td className="font-bold tabular-nums">{taka(o.total)}</td>
                                    <td><StatusBadge status={o.status} /></td>
                                    <td><PaymentBadge status={o.payment_status} /><span className="block text-xs text-stone-500 mt-0.5 whitespace-nowrap">{PAYMENT_METHODS[o.payment_method] ?? o.payment_method}</span></td>
                                    <td className="text-stone-500 whitespace-nowrap">{dateTime(o.created_at)}</td>
                                </tr>
                            ))}
                            {rows.length === 0 && (
                                <tr><td colSpan={7} className="text-center text-stone-500 py-12">No orders found.</td></tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
            <Pagination page={page} lastPage={meta.last_page} params={{ status, q }} base="/admin/orders" />
        </div>
    );
}
