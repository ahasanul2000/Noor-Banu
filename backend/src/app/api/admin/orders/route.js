import { handle, json } from "@/lib/server/http";
import { requireAdmin } from "@/lib/server/auth";
import { listOrders, pageFrom } from "@/lib/server/adminQueries";

/** ?status=&q=&page= — one page of orders plus the count per status. */
export const GET = handle(async (request) => {
    await requireAdmin(request);
    const sp = request.nextUrl.searchParams;
    return json(await listOrders({ status: sp.get("status") ?? "", q: sp.get("q") ?? "", page: pageFrom(sp.get("page")) }));
});
