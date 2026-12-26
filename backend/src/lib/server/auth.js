import "server-only";
import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { prisma } from "./db";
import { HttpError } from "./http";

export const ADMIN_COOKIE = "nb_admin";
const ADMIN_SESSION_DAYS = 7;
const CUSTOMER_SESSION_DAYS = 30;
const DAY = 86400_000;
const BCRYPT_COST = 12;

// The hash of a random string nobody knows, for logins without a matching account.
const NO_ACCOUNT = "$2b$12$0ch8sFX2MazVglu8cFJMlOYRyC4gN8DmlOuHy0cW5MFeATbmvhnpm";

const sha256 = (s) => createHash("sha256").update(s).digest("hex");

export async function hashPassword(password) {
    return bcrypt.hash(password, BCRYPT_COST);
}

/**
 * Also accepts Laravel's $2y$ bcrypt hashes, so imported accounts keep their passwords.
 * Without a hash (no such account) it does the same work before answering false, so the response
 * time doesn't tell which accounts exist.
 */
export async function checkPassword(password, hash) {
    const matches = await bcrypt.compare(String(password), (hash || NO_ACCOUNT).replace(/^\$2y\$/, "$2b$"));
    return Boolean(hash) && matches;
}

/** Call after a correct login: replaces a hash made with older, weaker settings. */
export async function upgradeHash(user, password) {
    if (bcrypt.getRounds(user.password) >= BCRYPT_COST) return;
    await prisma.user.updateMany({
        where: { id: user.id, password: user.password }, // unless it was changed in the meantime
        data: { password: await hashPassword(String(password)) },
    });
}

/** Create a token; only its hash is stored. Returns the plain token for the client. */
async function issueToken(userId, name, days) {
    const plainToken = randomBytes(32).toString("hex");
    const row = await prisma.apiToken.create({
        data: {
            user_id: userId,
            name,
            token: sha256(plainToken),
            expires_at: new Date(Date.now() + days * DAY),
        },
    });
    return { id: row.id, token: `${row.id}|${plainToken}` };
}

async function findToken(raw, name) {
    if (!raw || typeof raw !== "string") return null;
    const plainToken = raw.includes("|") ? raw.slice(raw.indexOf("|") + 1) : raw;
    const row = await prisma.apiToken.findUnique({ where: { token: sha256(plainToken) }, include: { user: true } });
    if (!row || row.name !== name) return null;
    // Customer tokens from before they had an expiry date get the same number of days.
    const expires = row.expires_at ?? new Date(row.created_at.getTime() + CUSTOMER_SESSION_DAYS * DAY);
    if (expires < new Date()) return null;
    // Don't write on every request — once a minute is enough for "last used".
    if (!row.last_used_at || Date.now() - row.last_used_at.getTime() > 60_000) {
        await prisma.apiToken.update({ where: { id: row.id }, data: { last_used_at: new Date() } }).catch(() => {});
    }
    return row;
}

const bearer = (request) => {
    const header = request.headers.get("authorization") || "";
    return header.toLowerCase().startsWith("bearer ") ? header.slice(7).trim() : null;
};

/** Sign a customer in to the storefront. Resolves to their token. */
export async function startCustomerSession(userId) {
    return (await issueToken(userId, "storefront", CUSTOMER_SESSION_DAYS)).token;
}

/** The storefront customer for this request, or null (guests are allowed in many places). */
export async function customerFromRequest(request) {
    const row = await findToken(bearer(request), "storefront");
    if (!row || row.user.is_admin) return null;
    return { user: row.user, tokenId: row.id };
}

export async function requireCustomer(request) {
    const found = await customerFromRequest(request);
    if (!found) throw new HttpError(401, "Unauthenticated.");
    return found;
}

export async function revokeToken(id) {
    await prisma.apiToken.delete({ where: { id } }).catch(() => {});
}

// ---------- Admin panel (cookie session) ----------

export async function startAdminSession(userId) {
    const { token } = await issueToken(userId, "admin", ADMIN_SESSION_DAYS);
    const jar = await cookies();
    jar.set(ADMIN_COOKIE, token, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: ADMIN_SESSION_DAYS * 86400,
    });
}

export async function endAdminSession() {
    const jar = await cookies();
    const raw = jar.get(ADMIN_COOKIE)?.value;
    const row = await findToken(raw, "admin");
    if (row) await revokeToken(row.id);
    jar.delete(ADMIN_COOKIE);
}

/** The signed-in admin, or null. */
export async function currentAdmin() {
    const jar = await cookies();
    const row = await findToken(jar.get(ADMIN_COOKIE)?.value, "admin");
    return row && row.user.is_admin ? row.user : null;
}

/** The host of a URL, or null when it isn't one (e.g. the "null" origin of a sandboxed page). */
const hostOf = (url) => (URL.canParse(url) ? new URL(url).host : null);

/** Hosts allowed to send admin writes: this API's own host and the frontend's (FRONTEND_URL, comma-separated). */
function trustedHosts(request) {
    const hosts = new Set([request.headers.get("host"), request.headers.get("x-forwarded-host")].filter(Boolean));
    for (const url of (process.env.FRONTEND_URL || "http://localhost:3000").split(",")) {
        hosts.add(hostOf(url.trim()));
    }
    hosts.delete(null);
    return hosts;
}

/**
 * For admin API routes. Pass the request on writes: besides the SameSite cookie, a request whose
 * Origin is another site is refused (CSRF).
 */
export async function requireAdmin(request) {
    if (request && request.method !== "GET") {
        const origin = request.headers.get("origin");
        if (origin && !trustedHosts(request).has(hostOf(origin))) {
            throw new HttpError(403, "Cross-site request refused.");
        }
    }
    const admin = await currentAdmin();
    if (!admin) throw new HttpError(401, "Please sign in to the admin panel.");
    return admin;
}

/** The public fields of a customer account. */
export async function presentCustomer(user) {
    const orders_count = await prisma.order.count({ where: { user_id: user.id } });
    const { id, name, phone, email, address, city, state, postcode, shipping_area } = user;
    return { id, name, phone, email, address, city, state, postcode, shipping_area, orders_count };
}
