import { handle, json } from "@/lib/server/http";
import { requireAdmin } from "@/lib/server/auth";
import { listCustomers, pageFrom } from "@/lib/server/adminQueries";

export const GET = handle(async (request) => {
    await requireAdmin(request);
    const sp = request.nextUrl.searchParams;
    return json(await listCustomers({ q: sp.get("q") ?? "", page: pageFrom(sp.get("page")) }));
});
