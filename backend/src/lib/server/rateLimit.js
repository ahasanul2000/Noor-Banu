import { createHash, timingSafeEqual } from "node:crypto";
import { prisma } from "./db";
import { HttpError } from "./http";

const sha256 = (s) => createHash("sha256").update(s).digest();

/** Did our own frontend send this request? It proves so with a secret only the two apps have. */
function fromFrontend(request) {
    const secret = process.env.PROXY_SECRET;
    const sent = request.headers.get("x-proxy-secret");
    return Boolean(secret && sent) && timingSafeEqual(sha256(sent), sha256(secret));
}

/**
 * The visitor's address. Visitors can write these headers themselves, so x-client-ip only counts
 * when our frontend sent it (frontend/src/proxy.js), and from x-forwarded-for only the last entry
 * is used: the one added by the server right in front of this app.
 */
function clientIp(request) {
    const fromProxy = fromFrontend(request) && request.headers.get("x-client-ip")?.trim();
    const last = (request.headers.get("x-forwarded-for") || "").split(",").at(-1).trim();
    return fromProxy || last || request.headers.get("x-real-ip") || "local";
}

/**
 * Count one use of `key` and return the total in the current window of `minutes`.
 * Counters live in Postgres so the limit holds across serverless instances.
 */
async function hit(key, minutes) {
    const now = new Date();
    const reset = new Date(now.getTime() + minutes * 60_000);
    const [row] = await prisma.$queryRaw`
        INSERT INTO rate_limits (key, count, reset_at) VALUES (${key}, 1, ${reset})
        ON CONFLICT (key) DO UPDATE SET
            count = CASE WHEN rate_limits.reset_at <= ${now} THEN 1 ELSE rate_limits.count + 1 END,
            reset_at = CASE WHEN rate_limits.reset_at <= ${now} THEN ${reset} ELSE rate_limits.reset_at END
        RETURNING count`;
    return row.count;
}

/** Allow `max` requests per `minutes` for this route + client IP (like Laravel's throttle:max,minutes). */
export async function throttle(request, name, max, minutes = 1) {
    if ((await hit(`${name}:${clientIp(request)}`, minutes)) > max) throw new HttpError(429, "Too Many Attempts.");
}

/** Placing orders holds stock, so one visitor can only place so many. */
export async function throttleOrders(request) {
    await throttle(request, "orders", 10);
    // The hourly limit needs the visitor's real address. Without PROXY_SECRET every customer may
    // seem to come from the frontend's own server, and one limit for all would refuse real orders.
    if (process.env.PROXY_SECRET) await throttle(request, "orders-hour", 15, 60);
}

// Wrong passwords allowed for one account, from all addresses together. A single visitor can't
// reach this (10 tries a minute), so nobody can lock a customer out on their own.
const MAX_WRONG_PASSWORDS = 60;
const WRONG_PASSWORD_MINUTES = 5;

/** Run `check` (does the password match?) unless this account has had too many wrong passwords. */
export async function guardLogin(name, account, check) {
    const key = `${name}:account:${sha256(account).toString("hex")}`;
    if ((await hit(key, WRONG_PASSWORD_MINUTES)) > MAX_WRONG_PASSWORDS) throw new HttpError(429, "Too Many Attempts.");
    const ok = await check();
    // Only wrong passwords count.
    if (ok) await prisma.$executeRaw`UPDATE rate_limits SET count = count - 1 WHERE key = ${key}`;
    return ok;
}
