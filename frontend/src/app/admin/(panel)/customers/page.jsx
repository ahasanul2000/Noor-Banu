import Link from "next/link";
import { Search } from "lucide-react";
import { adminGet } from "@/lib/adminApi";
import { dateTime } from "@/lib/admin/format";
import { suburbLine } from "@/lib/orderStatus";
import { Pagination } from "@/components/admin/Pagination";

export const metadata = { title: "Customers" };

export default async function CustomersPage({ searchParams }) {
    const sp = await searchParams;
    const query = new URLSearchParams({ q: String(sp.q ?? ""), page: String(sp.page ?? "1") });
    const { data: rows, meta } = await adminGet(`customers?${query}`);
    const { q, total, page } = meta;

    return (
        <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
                <div>
                    <h1 className="font-serif text-3xl text-emerald-royal">Customers</h1>
                    <p className="text-stone-500 text-sm mt-1">{total} registered customers</p>
                </div>
                <form className="relative w-full sm:w-80" action="/admin/customers">
                    <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
                    <input name="q" defaultValue={q} placeholder="Name, phone, email…" className="admin-input !pl-9" aria-label="Search customers" />
                </form>
            </div>
            <div className="admin-card overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="admin-table">
                        <thead><tr><th>Name</th><th>Phone</th><th>Email</th><th>Suburb</th><th>Orders</th><th>Joined</th></tr></thead>
                        <tbody>
                            {rows.map((u) => (
                                <tr key={u.id}>
                                    <td><Link href={`/admin/customers/${u.id}`} className="font-bold text-emerald-royal hover:underline">{u.name}</Link></td>
                                    <td>{u.phone || "—"}</td>
                                    <td>{u.email || "—"}</td>
                                    <td>{suburbLine(u) || "—"}</td>
                                    <td className="tabular-nums">{u._count.orders}</td>
                                    <td className="text-stone-500 whitespace-nowrap">{dateTime(u.created_at)}</td>
                                </tr>
                            ))}
                            {rows.length === 0 && <tr><td colSpan={6} className="text-center text-stone-500 py-12">No customers found.</td></tr>}
                        </tbody>
                    </table>
                </div>
            </div>
            <Pagination page={page} lastPage={meta.last_page} params={{ q }} base="/admin/customers" />
        </div>
    );
}
