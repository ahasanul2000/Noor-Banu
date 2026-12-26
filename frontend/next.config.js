/** @type {import('next').NextConfig} */

// The API server (backend/). The browser calls /api/* and /uploads/* on this site, and Next
// forwards them there, so cookies (admin sign-in) stay on this site's domain.
const BACKEND_URL = (process.env.BACKEND_URL || "http://localhost:4000").replace(/\/+$/, "");

// Where admin uploads live in production (Vercel Blob). Anyone can open a Blob store, so set
// BLOB_IMAGE_HOST to this shop's own (e.g. "abc123.public.blob.vercel-storage.com"): the image
// optimizer then refuses files from everybody else's.
const BLOB_IMAGE_HOST =
    (process.env.BLOB_IMAGE_HOST || "").trim().replace(/^https?:\/\//, "").replace(/\/.*$/, "") || "*.public.blob.vercel-storage.com";

const isDev = process.env.NODE_ENV === "development";
const directApi = URL.canParse(process.env.NEXT_PUBLIC_API_URL || "") ? new URL(process.env.NEXT_PUBLIC_API_URL).origin : "";

// What pages may load, and from where. Next.js puts inline scripts in every page, so 'unsafe-inline'
// is needed to keep pages static: this limits what injected code can do, but doesn't stop it
// by itself. Stripe's hosts: https://docs.stripe.com/security/guide#content-security-policy
const CONTENT_SECURITY_POLICY = Object.entries({
    "default-src": ["'self'"],
    "script-src": ["'self'", "'unsafe-inline'", isDev && "'unsafe-eval'", "https://js.stripe.com", "https://*.js.stripe.com"],
    "style-src": ["'self'", "'unsafe-inline'", "https://cdnjs.cloudflare.com"],
    "font-src": ["'self'", "data:", "https://cdnjs.cloudflare.com"],
    "img-src": ["'self'", "data:", "blob:", "https:"],
    "connect-src": ["'self'", isDev && "ws:", directApi, "https://api.stripe.com", "https://link.com", "https://*.link.com"],
    "frame-src": ["https://js.stripe.com", "https://*.js.stripe.com", "https://hooks.stripe.com", "https://link.com", "https://*.link.com"],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "frame-ancestors": ["'none'"],
}).map(([name, sources]) => `${name} ${sources.filter(Boolean).join(" ")}`).join("; ");

const SECURITY_HEADERS = [
    { key: "Content-Security-Policy", value: CONTENT_SECURITY_POLICY },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const nextConfig = {
    // Lets a production build live next to a running `next dev` (e.g. NEXT_DIST_DIR=.next-prod).
    distDir: process.env.NEXT_DIST_DIR || ".next",
    reactCompiler: true,
    compress: true,
    poweredByHeader: false,
    async headers() {
        return [{ source: "/:path*", headers: SECURITY_HEADERS }];
    },
    async rewrites() {
        return [
            { source: "/api/:path*", destination: `${BACKEND_URL}/api/:path*` },
            // Admin uploads in local development (production stores full Vercel Blob URLs).
            { source: "/uploads/:path*", destination: `${BACKEND_URL}/uploads/:path*` },
        ];
    },
    compiler: {
        // Keep console.error so server failures still show up in the Vercel logs.
        removeConsole: process.env.NODE_ENV === "production" ? { exclude: ["error"] } : false,
    },
    images: {
        formats: ['image/webp', 'image/avif'],
        deviceSizes: [640, 750, 828, 1080, 1200, 1920],
        minimumCacheTTL: 60,
        // The optimizer fetches and decodes whatever these hosts serve, so keep this list short.
        remotePatterns: [
            { protocol: "https", hostname: BLOB_IMAGE_HOST },
            // Placeholders for a missing photo (lib/utils.js, Testimonials.jsx).
            { protocol: "https", hostname: "picsum.photos" },
            { protocol: "https", hostname: "i.pravatar.cc" },
        ],
    },
};

module.exports = nextConfig;
