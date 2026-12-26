import "server-only";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { BACKEND_URL } from "./api";

// Server-side calls from the admin pages to the backend's /api/admin/*. The admin session cookie
// is set on this site (the browser signs in through the /api proxy), so pass it on to the backend.
const ADMIN_COOKIE = "nb_admin";

async function request(path) {
    const jar = await cookies();
    const token = jar.get(ADMIN_COOKIE)?.value;
    let res;
    try {
        res = await fetch(`${BACKEND_URL}/api/admin/${path}`, {
            cache: "no-store",
            headers: { Accept: "application/json", ...(token ? { Cookie: `${ADMIN_COOKIE}=${token}` } : {}) },
        });
    } catch {
        throw new Error(`Could not reach the API at ${BACKEND_URL}. Is the backend running?`);
    }
    const json = await res.json().catch(() => ({}));
    return { status: res.status, json };
}

/**
 * GET /api/admin/<path> and return its JSON body. Guests are sent to the login screen, and a
 * missing record shows the 404 page.
 */
export async function adminGet(path) {
    const { status, json } = await request(path);
    if (status === 401) redirect("/admin/login");
    if (status === 404) notFound();
    if (status >= 400) throw new Error(json.message || `Admin API error ${status}`);
    return json;
}

/** The signed-in admin ({ id, name, email }), or null. */
export async function currentAdmin() {
    const { status, json } = await request("me");
    return status === 200 ? json.data : null;
}

/** For admin pages: the signed-in admin with the numbers in the sidebar, or a redirect to the login screen. */
export async function requireAdminPage() {
    const json = await adminGet("me");
    return { ...json.data, pendingOrders: json.pending_orders, unreadMessages: json.unread_messages };
}
