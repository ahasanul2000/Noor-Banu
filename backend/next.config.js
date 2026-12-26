/** @type {import('next').NextConfig} */

// The storefront/admin app (frontend/) that may call this API straight from the browser.
// Normally the frontend proxies /api/* to here, so the browser never makes a cross-site request.
const FRONTEND_URL = (process.env.FRONTEND_URL || "http://localhost:3000").split(",")[0].trim();

const nextConfig = {
    // Lets a second server live next to a running `next dev` (e.g. the test server uses .next-test).
    distDir: process.env.NEXT_DIST_DIR || ".next",
    compress: true,
    poweredByHeader: false,
    // Prisma's driver adapter and pg must run as normal Node packages, not bundled.
    serverExternalPackages: ["@prisma/adapter-pg", "pg"],
    compiler: {
        // Keep console.error so server failures still show up in the Vercel logs.
        removeConsole: process.env.NODE_ENV === "production" ? { exclude: ["error"] } : false,
    },
    async headers() {
        return [
            // Browsers must not guess a file's type (e.g. run an uploaded image as a page).
            { source: "/:path*", headers: [{ key: "X-Content-Type-Options", value: "nosniff" }] },
            {
                // Public storefront API (customers authenticate with a Bearer token, not cookies).
                source: "/api/:path*",
                headers: [
                    { key: "Access-Control-Allow-Origin", value: FRONTEND_URL },
                    { key: "Access-Control-Allow-Methods", value: "GET,POST,PUT,PATCH,DELETE,OPTIONS" },
                    { key: "Access-Control-Allow-Headers", value: "Content-Type, Authorization, Accept" },
                    { key: "Vary", value: "Origin" },
                ],
            },
        ];
    },
};

module.exports = nextConfig;
