/**
 * Put the Noor Banu catalogue photos (frontend/public/img/catalog) to work across the store:
 * products, category tiles, hero slides, lookbook, Instagram grid and blog covers.
 *
 *   node scripts/seed-catalog.mjs              # uses DATABASE_URL
 *
 * Safe to run again: catalogue products are matched by slug and updated. Older products, hero slides,
 * looks and Instagram posts are hidden (is_active = false), not deleted, so nothing is lost and old
 * orders keep their links.
 * Prices and stock are starting values — adjust them in the admin panel.
 */
import "dotenv/config";
import pg from "pg";

const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
await db.connect();

const one = async (sql, params = []) => (await db.query(sql, params)).rows[0];
const img = (name) => `/img/catalog/${name}.webp`;
const json = (v) => JSON.stringify(v);
const sizes = (list, stock = 3) => list.map((s) => (typeof s === "string" ? { size: s, stock } : s));
const CARE = [{ info: "Gentle hand wash or dry clean" }, { info: "Colour may vary slightly due to lighting" }];

// slug -> [name, category, image(s), price, sale price, details]
const CATEGORIES = {
    "sharara-sets": { name: "Sharara Sets", image: "fuchsia-mirror-sharara", sort: 1, description: "Embroidered kurtas with flared sharara and gharara." },
    "three-piece": { name: "Three Piece", image: "sand-peacock-panel-suit", sort: 2, description: "Printed and embroidered three-piece suits for every day and every occasion." },
    lehengas: { name: "Lehengas", image: "marigold-mehndi-lehenga", sort: 3, description: "Mehndi, holud and party lehengas." },
    dresses: { name: "Anarkali & Gowns", image: "cocoa-printed-anarkali", sort: 4, description: "Flowing anarkalis and draped gowns." },
    sarees: { name: "Sarees", image: "pink-dhakai-jamdani", sort: 5, description: "Handwoven Dhakai jamdani." },
};

const PRODUCTS = [
    { name: "Mustard Embroidered Sharara", category: "sharara-sets", images: ["mustard-embroidered-sharara"], price: 8950, sale: 7950, badge: "Holud Pick",
      description: "A mustard kurta covered in pastel thread and sequin embroidery, with a pleated sharara and a floral-embroidered dupatta edged in gold lace.", sizes: ["S", "M", "L", "XL"] },
    { name: "Rose Print Dhoti Set", category: "three-piece", images: ["rose-print-dhoti-set", "rose-print-dhoti-set-2"], price: 6450, badge: "New",
      description: "A rose-red printed kurta with a draped dhoti salwar and a soft printed dupatta finished with a beaded edge.", sizes: ["S", "M", "L", "XL"] },
    { name: "Slate Floral Gharara", category: "sharara-sets", images: ["slate-floral-gharara"], price: 9800,
      description: "Slate-grey floral kurta with mirror and thread work over a chevron-striped gharara, with a sheer embroidered dupatta.", sizes: ["S", "M", "L", "XL"] },
    { name: "Cocoa Printed Anarkali", category: "dresses", images: ["cocoa-printed-anarkali"], price: 7250,
      description: "A floor-length cocoa anarkali with a V neckline, printed panels and a floral border, paired with a plain dupatta.", sizes: ["M", "L", "XL"] },
    { name: "Marigold Mehndi Lehenga", category: "lehengas", images: ["marigold-mehndi-lehenga"], price: 16500, badge: "Mehndi",
      description: "A marigold lehenga with butti work and an embroidered border, a richly worked choli and a red dupatta — made for mehndi and holud.", sizes: [{ size: "L", stock: 1 }] },
    { name: "Mocha Chequered Sharara", category: "sharara-sets", images: ["mocha-chequered-sharara"], price: 7650, sku: "10181-B",
      description: "Mocha ombré kurta with a chequered and floral print and mirror work, over a printed sharara with a matching dupatta.", sizes: ["M", "L", "XL"] },
    { name: "Ivory Chikan Sharara", category: "sharara-sets", images: ["ivory-chikan-sharara"], price: 6850,
      description: "A soft ivory printed kurta with a blush yoke and lace hem, a block-printed sharara and a dotted dupatta.", sizes: ["S", "M", "L"] },
    { name: "Taupe Silver-work Sharara", category: "sharara-sets", images: ["taupe-silver-work-sharara"], price: 9250,
      description: "Taupe kurta and sharara with tonal silver embroidery in a geometric pattern, finished with an embroidered dupatta.", sizes: ["S", "M", "L", "XL"] },
    { name: "Sand Peacock Panel Suit", category: "three-piece", images: ["sand-peacock-panel-suit"], price: 8450, sku: "10169", badge: "New",
      description: "A sand-coloured kurta with a black velvet panel embroidered with a peacock, tassel hem, straight trousers and a soft dupatta.", sizes: ["S", "M", "L", "XL"] },
    { name: "Black Sequin Three Piece", category: "three-piece", images: ["black-sequin-three-piece"], price: 7950,
      description: "A black georgette kurta with silver sequin and thread embroidery, plain trousers and a sequinned dupatta.", sizes: ["M", "L", "XL"] },
    { name: "Ivory Drape Anarkali", category: "dresses", images: ["ivory-drape-anarkali"], price: 12500, badge: "Signature",
      description: "An ivory anarkali with an attached drape and an embroidered jacket, bordered with pink and coral roses and zari scallops.", sizes: ["S", "M", "L"] },
    { name: "Tangerine Paisley Suit", category: "three-piece", images: ["tangerine-paisley-suit"], price: 4950, sale: 4450,
      description: "A tangerine straight-cut kurta with ivory paisley print and embroidered yoke, matching trousers and a tasselled dupatta.", sizes: ["S", "M", "L", "XL"] },
    { name: "Fuchsia Mirror-work Sharara", category: "sharara-sets", images: ["fuchsia-mirror-sharara"], price: 7650, sku: "10181",
      description: "A printed kurta with mirror work in blush, fuchsia and turquoise, over a fuchsia sharara with a printed border.", sizes: ["M", "L", "XL"] },
    { name: "Multicolour Chevron Suit", category: "three-piece", images: ["multicolour-chevron-suit"], price: 6950,
      description: "A chevron-printed kurta with mirror and thread work, indigo trousers and a bordered dupatta in earthy tones.", sizes: ["S", "M", "L", "XL"] },
    { name: "Pink Dhakai Jamdani", category: "sarees", images: ["pink-dhakai-jamdani"], price: 5800, badge: "Handwoven",
      description: "A pink Dhakai jamdani with woven butis in white and blue and a patterned border and anchal.", stock: 4 },
    { name: "Botanical Print Sharara", category: "sharara-sets", images: ["botanical-print-sharara"], price: 8750,
      description: "A beige silk kurta and sharara printed with large blossoms and sequin highlights, with a coral-to-green ombré organza dupatta.", sizes: ["S", "M", "L"] },
    { name: "Blush Net Palazzo Set", category: "three-piece", images: ["blush-net-palazzo-set"], price: 7450, sku: "2603", badge: "New",
      description: "A blush net peplum top embroidered front and back, flowing georgette palazzo and a chiffon dupatta.",
      sizes: ["S (36)", "M (38)", "L (40)", "XL (42)", "2XL (44)"],
      details: [{ info: "Top: net with embroidery, front and back" }, { info: "Palazzo: georgette" }, { info: "Dupatta: chiffon" }] },
    { name: "Black Floral Lawn Suit", category: "three-piece", images: ["black-floral-lawn-suit", "black-floral-lawn-suit-back"], price: 4650,
      description: "A black lawn kurta printed with red roses, embroidered neckline and lace hem, black trousers and a printed red dupatta.", sizes: ["44", "48"] },
    { name: "Blush Garden Lawn Suit", category: "three-piece", images: ["blush-garden-lawn-suit", "blush-garden-lawn-suit-back"], price: 4650,
      description: "A blush lawn kurta with a garden-flower print and cut-work lace hem and cuffs, beige trousers and a printed dupatta.", sizes: ["M", "L", "XL"] },
    { name: "Mauve Paisley Sharara", category: "sharara-sets", images: ["mauve-paisley-sharara"], price: 7650, sku: "10181-C",
      description: "A mauve ombré kurta with a paisley print and mirror work, a striped sharara and a satin dupatta.", sizes: ["M", "L", "XL"] },
    { name: "Champagne Sequin Sharara", category: "sharara-sets", images: ["champagne-sequin-sharara"], price: 11950, sku: "2411111", badge: "Party",
      description: "A champagne kurta and sharara worked with sequins and beads, with a satin dupatta trimmed in pearls.",
      sizes: [{ size: "44", stock: 0 }, { size: "46", stock: 2 }] },
    { name: "Plum Bandhani Three Piece", category: "three-piece", images: ["plum-bandhani-three-piece"], price: 3950,
      description: "A plum and navy bandhani-print kurta with gota and sequin work, matching trousers and a bandhani dupatta with a cut-work border.",
      sizes: [{ size: "38", stock: 2 }, { size: "43", stock: 2 }, { size: "47", stock: 2 }, { size: "48", stock: 0 }] },
];

/** Remove rows this script added before; hide (don't delete) everything else, e.g. uploaded banners. */
async function replaceOwnRows(table) {
    await db.query(`DELETE FROM ${table} WHERE image LIKE '/img/catalog/%'`);
    await db.query(`UPDATE ${table} SET is_active = false, updated_at = now() WHERE is_active`);
}

// Each photo appears once on the home page: these 4 + 5 products show in "Featured" and
// "Trending"; hero, category tiles and lookbook use other products' photos; the Instagram grid
// and blog covers use close-ups (detail-*.webp).
const FEATURED = ["ivory-drape-anarkali", "taupe-silver-work-sharara", "botanical-print-sharara", "blush-net-palazzo-set"];
const TRENDING = ["mauve-paisley-sharara", "ivory-chikan-sharara", "multicolour-chevron-suit", "black-sequin-three-piece", "rose-print-dhoti-set"];

const slugify = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

await db.query("BEGIN");
try {
    // ---------- Categories ----------
    const categoryIds = {};
    for (const [slug, c] of Object.entries(CATEGORIES)) {
        const row = await one(
            `INSERT INTO categories (name, slug, image, description, sort_order, is_active)
             VALUES ($1, $2, $3, $4, $5, true)
             ON CONFLICT (slug) DO UPDATE SET name = $1, image = $3, description = $4, sort_order = $5, is_active = true, updated_at = now()
             RETURNING id`,
            [c.name, slug, img(c.image), c.description, c.sort]
        );
        categoryIds[slug] = row.id;
    }
    // Sections with no catalogue photos yet stay hidden from the shop.
    await db.query("UPDATE categories SET is_active = false, updated_at = now() WHERE NOT (slug = ANY($1))", [Object.keys(CATEGORIES)]);

    // ---------- Products ----------
    const slugs = [];
    for (const [i, p] of PRODUCTS.entries()) {
        const slug = slugify(p.name);
        slugs.push(slug);
        const variants = p.sizes ? sizes(p.sizes) : [];
        const values = [
            categoryIds[p.category], p.name, slug, p.sku ?? null, p.description, p.price, p.sale ?? null,
            p.stock ?? 0, json(variants), p.badge ?? null, img(p.images[0]), json(p.images.slice(1).map(img)),
            json(p.details ?? CARE), FEATURED.includes(slug), TRENDING.includes(slug), i + 1,
        ];
        await db.query(
            `INSERT INTO products (category_id, name, slug, sku, description, price, sale_price, stock, variants, badge, image, gallery,
                                   details, is_featured, is_trending, sort_order, is_active)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, true)
             ON CONFLICT (slug) DO UPDATE SET category_id = $1, name = $2, sku = $4, description = $5, price = $6, sale_price = $7,
                 stock = $8, variants = $9, badge = $10, image = $11, gallery = $12, details = $13, is_featured = $14,
                 is_trending = $15, sort_order = $16, is_active = true, updated_at = now()`,
            values
        );
    }
    const hidden = await db.query(
        "UPDATE products SET is_active = false, is_featured = false, is_trending = false, updated_at = now() WHERE NOT (slug = ANY($1)) AND is_active",
        [slugs]
    );
    const productId = Object.fromEntries((await db.query("SELECT id, slug FROM products WHERE slug = ANY($1)", [slugs])).rows.map((r) => [r.slug, r.id]));

    // ---------- Hero slides ----------
    await replaceOwnRows("hero_slides");
    const slides = [
        ["Heirlooms Stitched For Royalty", "Royalty", "Hand-embroidered shararas and suits, finished with zari, sequins and mirror work.", "champagne-sequin-sharara", "/shop?category=sharara-sets"],
        ["The Holud Edit Has Arrived", "Holud", "Marigold, mustard and saffron — colours made for mehndi and holud nights.", "mustard-embroidered-sharara", "/shop?category=lehengas"],
        ["Festive At Golden Hour", "Golden", "Printed silk kurtas, draped dhoti salwars and beaded dupattas.", "rose-print-dhoti-set-2", "/shop?category=three-piece"],
        ["Everyday Three Pieces", "Everyday", "Printed lawn and embroidered suits for work, campus and family dinners.", "tangerine-paisley-suit", "/shop?category=three-piece"],
    ];
    for (const [i, [title, highlight, subtitle, image, link]] of slides.entries()) {
        await db.query(
            "INSERT INTO hero_slides (title, highlight, subtitle, image, button_text, button_link, sort_order, is_active) VALUES ($1, $2, $3, $4, 'Shop the Collection', $5, $6, true)",
            [title, highlight, subtitle, img(image), link, i + 1]
        );
    }

    // ---------- Lookbook ----------
    await replaceOwnRows("lookbooks");
    const looks = [
        ["A Garden in Bloom", "slate-floral-gharara", "Festive Edit"],
        ["Palace Courtyard", "mocha-chequered-sharara", "Sharara Sets"],
        ["Roses After Dark", "black-floral-lawn-suit", "Everyday Lawn"],
        ["Blush Garden", "blush-garden-lawn-suit", "Everyday Lawn"],
    ];
    for (const [i, [title, image, category]] of looks.entries()) {
        await db.query(
            "INSERT INTO lookbooks (title, image, product_id, category_name, sort_order, is_active) VALUES ($1, $2, $3, $4, $5, true)",
            [title, img(image), productId[slugify(PRODUCTS.find((p) => p.images[0] === image).name)] ?? null, category, i + 1]
        );
    }

    // ---------- Instagram grid ----------
    await replaceOwnRows("instagram_posts");
    const grid = [
        ["plum-bandhani-three-piece", "Plum bandhani, gota and sequins"],
        ["detail-black-sequin-panel", "Silver sequins on black georgette"],
        ["detail-champagne-sequins", "Hand-set sequins and beads"],
        ["detail-tangerine-yoke", "Paisley yoke in ivory thread"],
        ["detail-botanical-print", "Blossoms on silk"],
        ["detail-rose-dupatta-border", "A beaded dupatta border"],
    ];
    for (const [i, [image, caption]] of grid.entries()) {
        await db.query(
            "INSERT INTO instagram_posts (image, link, caption, sort_order, is_active) VALUES ($1, 'https://instagram.com/NoorBanuDhaka', $2, $3, true)",
            [img(image), caption, i + 1]
        );
    }

    // ---------- Blog covers ----------
    const covers = ["detail-taupe-silver-hem", "detail-ivory-roses", "detail-marigold-border", "detail-bandhani-border"];
    const blogs = (await db.query("SELECT id FROM blogs ORDER BY id")).rows;
    for (const [i, b] of blogs.entries()) {
        await db.query("UPDATE blogs SET thumbnail = $1, updated_at = now() WHERE id = $2", [img(covers[i % covers.length]), b.id]);
    }

    await db.query("COMMIT");
    console.log(`Catalogue ready: ${PRODUCTS.length} products in ${Object.keys(CATEGORIES).length} categories, ` +
        `${slides.length} hero slides, ${looks.length} looks, ${grid.length} Instagram posts, ${blogs.length} blog covers. ` +
        `${hidden.rowCount} older products hidden.`);
} catch (error) {
    await db.query("ROLLBACK");
    throw error;
} finally {
    await db.end();
}
