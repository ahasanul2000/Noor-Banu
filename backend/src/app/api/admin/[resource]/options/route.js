import { handle, json } from "@/lib/server/http";
import { requireAdmin } from "@/lib/server/auth";
import { relationOptions, resourceOrFail } from "@/lib/server/adminResources";

/** Choices for the section form's relation fields (e.g. the product's category). */
export const GET = handle(async (request, { params }) => {
    await requireAdmin(request);
    const { resource } = await params;
    return json({ data: await relationOptions(resourceOrFail(resource)) });
});
