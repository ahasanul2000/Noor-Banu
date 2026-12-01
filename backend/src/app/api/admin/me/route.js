import { handle, json } from "@/lib/server/http";
import { requireAdmin } from "@/lib/server/auth";
import { prisma } from "@/lib/server/db";

/** The signed-in admin and the pending-order count shown in the panel's sidebar. */
export const GET = handle(async (request) => {
    const admin = await requireAdmin(request);
    const pending_orders = await prisma.order.count({ where: { status: "pending" } });
    return json({ data: { id: admin.id, name: admin.name, email: admin.email }, pending_orders });
});
