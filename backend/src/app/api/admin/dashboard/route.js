import { handle, json } from "@/lib/server/http";
import { requireAdmin } from "@/lib/server/auth";
import { dashboardData } from "@/lib/server/dashboard";
import { plain } from "@/lib/server/serialize";

export const GET = handle(async (request) => {
    await requireAdmin(request);
    return json({ data: plain(await dashboardData()) });
});
