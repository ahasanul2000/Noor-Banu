import { requireAdminPage } from "@/lib/adminApi";
import { AdminShell } from "@/components/admin/AdminShell";

// Every admin page reads live data and depends on the signed-in user.
export const dynamic = "force-dynamic";

export default async function PanelLayout({ children }) {
    const admin = await requireAdminPage();
    return (
        <AdminShell admin={{ name: admin.name, email: admin.email }} counts={{ orders: admin.pendingOrders, messages: admin.unreadMessages }}>
            {children}
        </AdminShell>
    );
}
