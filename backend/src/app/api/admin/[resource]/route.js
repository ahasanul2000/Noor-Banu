import { handle, json, readJson } from "@/lib/server/http";
import { requireAdmin } from "@/lib/server/auth";
import { listResource, saveResource } from "@/lib/server/adminResources";
import { pageFrom } from "@/lib/server/adminQueries";

/** ?q=&page= — one page of rows for the section's list screen. */
export const GET = handle(async (request, { params }) => {
    await requireAdmin(request);
    const { resource } = await params;
    const sp = request.nextUrl.searchParams;
    const { rows, total, page, lastPage } = await listResource(resource, { q: sp.get("q") ?? "", page: pageFrom(sp.get("page")) });
    return json({ data: rows, meta: { total, page, last_page: lastPage } });
});

export const POST = handle(async (request, { params }) => {
    await requireAdmin(request);
    const { resource } = await params;
    const row = await saveResource(resource, await readJson(request));
    return json({ message: "Saved", data: row }, 201);
});
