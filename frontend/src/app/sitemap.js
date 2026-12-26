import { SITE_URL } from "@/constants/site";
import { api } from "@/lib/api";

export const revalidate = 3600;

const PAGES = [
    "", "/shop", "/lookbook", "/blog", "/about", "/contact", "/size-guide", "/faq", "/shipping-returns", "/track-order", "/privacy", "/terms",
];

export default async function sitemap() {
    const [products, blogs] = await Promise.all([api.getProducts(), api.getBlogs()]);
    const entry = (path, updated) => ({ url: `${SITE_URL}${path}`, ...(updated ? { lastModified: updated } : {}) });
    return [
        ...PAGES.map((path) => entry(path)),
        ...(products ?? []).map((product) => entry(`/product/${product.slug || product.id}`, product.updated_at)),
        ...(blogs ?? []).map((blog) => entry(`/blog/${blog.slug}`, blog.updated_at)),
    ];
}
