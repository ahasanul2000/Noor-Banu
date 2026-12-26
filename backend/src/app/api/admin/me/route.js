import { handle, json } from "@/lib/server/http";
import { requireAdmin } from "@/lib/server/auth";
import { countToDo } from "@/lib/server/adminQueries";
import { prisma } from "@/lib/server/db";

/** The signed-in admin and the numbers shown in the panel's sidebar: orders to handle and unread messages. */
export const GET = handle(async (request) => {
    const admin = await requireAdmin(request);
    const [pending_orders, unread_messages] = await Promise.all([
        countToDo(),
        prisma.contactMessage.count({ where: { is_read: false } }),
    ]);
    return json({ data: { id: admin.id, name: admin.name, email: admin.email }, pending_orders, unread_messages });
});
