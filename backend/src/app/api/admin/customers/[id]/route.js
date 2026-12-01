import { handle, HttpError, json } from "@/lib/server/http";
import { requireAdmin } from "@/lib/server/auth";
import { findCustomer } from "@/lib/server/adminQueries";

export const GET = handle(async (request, { params }) => {
    await requireAdmin(request);
    const { id } = await params;
    const customer = /^\d+$/.test(id) ? await findCustomer(Number(id)) : null;
    if (!customer) throw new HttpError(404, "Customer not found.");
    return json({ data: customer });
});
