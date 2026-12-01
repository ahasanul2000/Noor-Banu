import "server-only";
import { prisma } from "./db";
import { plain } from "./serialize";
import { ORDER_STATUSES } from "@/lib/orderStatus";

// Read-only queries behind the admin panel screens (the frontend calls them through /api/admin/*).

const PER_PAGE = 25;

export const pageFrom = (value) => Math.max(1, parseInt(value ?? "1", 10) || 1);

const contains = (fields, q) => ({ OR: fields.map((f) => ({ [f]: { contains: q, mode: "insensitive" } })) });

export async function listOrders({ status = "", q = "", page = 1 }) {
    status = Object.hasOwn(ORDER_STATUSES, status) ? status : "";
    q = String(q).trim();
    const where = {
        ...(status ? { status } : {}),
        ...(q ? contains(["order_number", "customer_name", "customer_phone", "customer_email", "city"], q) : {}),
    };
    const [total, orders, counts] = await Promise.all([
        prisma.order.count({ where }),
        prisma.order.findMany({ where, orderBy: { id: "desc" }, skip: (page - 1) * PER_PAGE, take: PER_PAGE }),
        prisma.order.groupBy({ by: ["status"], _count: true }),
    ]);
    return {
        data: plain(orders),
        meta: {
            total,
            page,
            last_page: Math.max(1, Math.ceil(total / PER_PAGE)),
            status,
            q,
            counts: Object.fromEntries(counts.map((c) => [c.status, c._count])),
        },
    };
}

export async function findOrder(id) {
    const record = await prisma.order.findUnique({
        where: { id },
        include: { order_items: { orderBy: { id: "asc" } }, user: { select: { id: true, name: true } } },
    });
    return record ? plain(record) : null;
}

export async function listCustomers({ q = "", page = 1 }) {
    q = String(q).trim();
    const where = { is_admin: false, ...(q ? contains(["name", "phone", "email", "city"], q) : {}) };
    const [total, users] = await Promise.all([
        prisma.user.count({ where }),
        prisma.user.findMany({
            where,
            orderBy: { id: "desc" },
            skip: (page - 1) * PER_PAGE,
            take: PER_PAGE,
            select: { id: true, name: true, phone: true, email: true, city: true, created_at: true, _count: { select: { orders: true } } },
        }),
    ]);
    return { data: plain(users), meta: { total, page, last_page: Math.max(1, Math.ceil(total / PER_PAGE)), q } };
}

export async function findCustomer(id) {
    const record = await prisma.user.findFirst({
        where: { id, is_admin: false },
        include: { orders: { orderBy: { id: "desc" }, take: 20 }, _count: { select: { orders: true } } },
    });
    if (!record) return null;
    const safe = { ...record };
    delete safe.password; // never send the hash
    return plain(safe);
}
