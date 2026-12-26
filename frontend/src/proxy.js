import { NextResponse } from "next/server";

/**
 * Tell the backend who is calling. It sits behind this app, so without help every visitor can look
 * like the same address, and its limits on logins and orders would count all of them together.
 * PROXY_SECRET (the same value in both apps) proves that the address comes from here.
 */
export function proxy(request) {
    const headers = new Headers(request.headers);
    // Never pass on a visitor's own version of these.
    headers.delete("x-client-ip");
    headers.delete("x-proxy-secret");

    // The last entry is the one added by the server in front of us (on Vercel there is only one).
    const ip = (headers.get("x-forwarded-for") || "").split(",").at(-1).trim() || headers.get("x-real-ip");
    if (process.env.PROXY_SECRET && ip) {
        headers.set("x-client-ip", ip);
        headers.set("x-proxy-secret", process.env.PROXY_SECRET);
    }
    return NextResponse.next({ request: { headers } });
}

export const config = {
    // The API routes that are limited per visitor (the calls to throttle() in the backend).
    matcher: [
        "/api/admin/login",
        "/api/auth/:path*",
        "/api/account/password",
        "/api/checkout/:path*",
        "/api/contact",
        "/api/orders/:path*",
        "/api/subscribe",
    ],
};
