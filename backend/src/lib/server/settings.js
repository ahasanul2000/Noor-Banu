import { prisma } from "./db";

// The settings the storefront may read (GET /api/settings is public). Any other key in Site
// settings stays in the admin panel, so add a key here when the shop should start using it.
const PUBLIC_SETTINGS = [
    "brand_name", "announcement_text",
    "free_shipping_threshold", "shipping_inside_dhaka", "shipping_outside_dhaka", "cod_enabled",
    "return_days", "abn",
    "contact_address", "contact_phone", "contact_email", "site_address", "site_phone", "site_email",
    "whatsapp_number", "concierge_phone", "concierge_whatsapp",
    "instagram_url", "facebook_link", "facebook_url",
];

export async function getPublicSettings() {
    const rows = await prisma.siteSetting.findMany({ where: { key: { in: PUBLIC_SETTINGS } } });
    return Object.fromEntries(rows.map((r) => [r.key, r.value]));
}

export async function getSetting(key, fallback = null, client = prisma) {
    const row = await client.siteSetting.findUnique({ where: { key } });
    return row?.value === null || row?.value === undefined || row.value === "" ? fallback : row.value;
}
