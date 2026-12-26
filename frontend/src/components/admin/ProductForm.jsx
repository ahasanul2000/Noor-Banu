"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronDown, ChevronLeft, Copy, Loader2 } from "lucide-react";
import { getProductColors, getProductDetails, getProductImages } from "@/lib/utils";
import { adminFetch, firstError } from "./adminFetch";
import { DeleteButton } from "./DeleteButton";
import { ProductPhotos } from "./ProductPhotos";
import { ProductSizes } from "./ProductSizes";

// Lines that fit nearly every piece: one tap instead of typing.
const USUAL_DETAILS = ["Gentle hand wash or dry clean", "Colour may vary slightly due to lighting"];
const MORE = ["colors", "badge", "sku", "slug", "sort_order"]; // the fields under "More options"

const text = (v) => (v === null || v === undefined ? "" : String(v));
const lines = (v) => v.split("\n").map((s) => s.trim()).filter(Boolean);

/** Form values from a saved product, or for a new one. */
function read(product) {
    return {
        name: text(product?.name),
        category_id: text(product?.category_id),
        price: text(product?.price),
        sale_price: text(product?.sale_price),
        sized: product ? product.variants?.length > 0 : true,
        variants: product?.variants ?? [],
        stock: text(product?.stock),
        description: text(product?.description),
        details: getProductDetails(product).join("\n"),
        colors: getProductColors(product).join(", "),
        badge: text(product?.badge),
        sku: text(product?.sku),
        slug: text(product?.slug),
        sort_order: text(product?.sort_order ?? 0),
        is_active: product?.is_active ?? true,
        is_featured: product?.is_featured ?? false,
        is_trending: product?.is_trending ?? false,
    };
}

// A copy is a different piece: it needs its own photos, code and address.
const copyOf = (product) => ({ ...read(product), sku: "", slug: "" });

function Section({ title, hint, children }) {
    return (
        <section className="admin-card p-5 sm:p-6">
            <h2 className="font-bold text-lg text-stone-800">{title}</h2>
            {hint && <p className="text-sm text-stone-500 mt-0.5">{hint}</p>}
            <div className="mt-4 space-y-5">{children}</div>
        </section>
    );
}

function Switch({ label, checked, onChange }) {
    return (
        <label className="flex items-center gap-3 cursor-pointer select-none w-fit">
            <input type="checkbox" className="peer sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
            <span className="relative shrink-0 w-10 h-6 rounded-full bg-stone-300 peer-checked:bg-emerald-royal transition-colors after:content-[''] after:absolute after:top-1 after:left-1 after:w-4 after:h-4 after:rounded-full after:bg-white after:transition-transform peer-checked:after:translate-x-4 peer-focus-visible:ring-2 peer-focus-visible:ring-heritage-gold" />
            <span className="text-sm font-bold text-stone-700">{label}</span>
        </label>
    );
}

/** Add or edit a product on one page. `product` is the one to edit; `copy` fills in a new one. */
export function ProductForm({ product, copy, categories }) {
    const router = useRouter();
    const formRef = useRef(null);
    const [values, setValues] = useState(() => (copy ? copyOf(copy) : read(product)));
    const [photos, setPhotos] = useState(() => getProductImages(product).map((path) => ({ id: path, path })));
    const [errors, setErrors] = useState({});
    const [notice, setNotice] = useState("");
    const [saved, setSaved] = useState(null);
    const [copied, setCopied] = useState(copy?.name);
    const [busy, setBusy] = useState("");
    const [moreOpen, setMoreOpen] = useState(false);

    // A message goes away as soon as its field is changed.
    const clear = (...keys) => setErrors((old) => Object.fromEntries(Object.entries(old).filter(([key]) => !keys.includes(key.split(".")[0]))));
    const set = (key) => (value) => {
        setValues((v) => ({ ...v, [key]: value }));
        clear(key, ...(key === "sized" ? ["variants", "stock"] : []));
    };
    const changePhotos = (update) => {
        setPhotos(update);
        clear("image");
    };
    const uploading = photos.filter((p) => !p.path && !p.error).length;

    function fail(found, message) {
        setErrors(Object.keys(found).length ? found : { form: [message] });
        setNotice(message);
        if (Object.keys(found).some((key) => MORE.includes(key.split(".")[0]))) setMoreOpen(true);
        // After the messages are on the page, show the first one.
        setTimeout(() => (formRef.current?.querySelector("[data-error]") ?? formRef.current)?.scrollIntoView({ behavior: "smooth", block: "center" }), 50);
    }

    async function save(another) {
        setSaved(null);
        const missing = {};
        if (!photos.length) missing.image = ["Add at least one photo."];
        else if (photos.some((p) => p.error)) missing.image = ["A photo was not uploaded. Try it again or remove it."];
        if (!values.name.trim()) missing.name = ["Write a name."];
        if (!values.category_id) missing.category_id = ["Choose a category."];
        if (!(Number(values.price) > 0)) missing.price = ["Write the price."];
        if (values.sized && !values.variants.length) missing.variants = ["Tap the sizes you have, or choose “One size”."];
        if (Object.keys(missing).length) return fail(missing, "Not saved yet. Please fill in what is marked in red.");

        setBusy(another ? "another" : "save");
        setErrors({});
        setNotice("");
        const [image, ...gallery] = photos.map((p) => p.path);
        const { sized, ...fields } = values;
        const res = await adminFetch(product ? `/api/admin/products/${product.id}` : "/api/admin/products", {
            method: product ? "PUT" : "POST",
            body: {
                ...fields,
                image,
                gallery,
                variants: sized ? values.variants : [],
                details: lines(values.details).map((info) => ({ info })),
                colors: values.colors.split(",").map((name) => ({ name })),
            },
        });
        setBusy("");
        if (!res.ok) return fail(res.errors || {}, firstError(res));

        router.refresh();
        if (!another) return router.push("/admin/products");
        // The next piece is often of the same kind, so what they share stays filled in.
        setValues((v) => ({ ...read(), category_id: v.category_id, sized: v.sized, variants: v.variants, stock: v.stock, details: v.details }));
        setPhotos([]);
        setCopied(null);
        setSaved({ name: values.name.trim(), slug: res.data?.slug });
        window.scrollTo({ top: 0, behavior: "smooth" });
    }

    const error = (key) => errors[key]?.[0] && <p className="admin-error !text-sm font-bold" data-error>{errors[key][0]}</p>;
    const input = (key, props = {}) => (
        <input id={`p-${key}`} className="admin-input" value={values[key]} onChange={(e) => set(key)(e.target.value)} aria-invalid={!!errors[key]} {...props} />
    );
    const off = Number(values.sale_price) > 0 && Number(values.sale_price) < Number(values.price) ? Math.round((1 - values.sale_price / values.price) * 100) : 0;
    const detailLines = lines(values.details);
    const variantError = Object.keys(errors).find((key) => key.startsWith("variants"));

    return (
        <form ref={formRef} onSubmit={(e) => { e.preventDefault(); save(false); }} noValidate className="space-y-5 max-w-4xl">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <h1 className="font-serif text-3xl text-emerald-royal">{product ? "Edit product" : "Add product"}</h1>
                <div className="flex flex-wrap gap-2">
                    <Link href="/admin/products" className="admin-btn"><ChevronLeft size={16} /> Back</Link>
                    {product && <Link href={`/admin/products/new?copy=${product.id}`} className="admin-btn"><Copy size={15} /> Copy</Link>}
                    {product && <DeleteButton resource="products" id={product.id} label="this product" redirectTo="/admin/products" />}
                </div>
            </div>

            {copied && <p className="rounded-lg bg-sky-50 text-sky-900 text-sm px-4 py-3">Copied from <b>{copied}</b>. Add the new photos and change what is different.</p>}
            {saved && (
                <p role="status" className="rounded-lg bg-emerald-50 text-emerald-900 text-sm px-4 py-3">
                    <b>{saved.name}</b> is saved. {saved.slug && <a href={`/product/${saved.slug}`} target="_blank" rel="noreferrer" className="underline font-bold">See it in the shop</a>} Now add the next one: category and sizes are still filled in.
                </p>
            )}

            <Section title="1. Photos">
                <ProductPhotos photos={photos} setPhotos={changePhotos} invalid={!!errors.image} />
                {error("image")}
            </Section>

            <Section title="2. Name and price">
                <div>
                    <label className="admin-label" htmlFor="p-name">Name</label>
                    {input("name", { maxLength: 255, placeholder: "e.g. Rose Print Dhoti Set" })}
                    {error("name")}
                </div>
                <div>
                    <p className="admin-label" id="p-category">Category</p>
                    <div className="flex flex-wrap gap-2" role="group" aria-labelledby="p-category">
                        {categories.map((c) => {
                            const on = values.category_id === String(c.value);
                            return (
                                <button key={c.value} type="button" aria-pressed={on} onClick={() => set("category_id")(String(c.value))}
                                    className={`min-h-11 px-4 rounded-lg border text-sm font-bold transition-colors ${on ? "bg-emerald-royal border-emerald-royal text-white" : "bg-white border-stone-300 text-stone-700 hover:border-stone-400"}`}>
                                    {c.label}
                                </button>
                            );
                        })}
                    </div>
                    {error("category_id")}
                </div>
                <div className="grid grid-cols-2 gap-4 max-w-md">
                    <div>
                        <label className="admin-label" htmlFor="p-price">Price (A$)</label>
                        {input("price", { type: "number", inputMode: "decimal", min: 0, step: "0.01" })}
                        {error("price")}
                    </div>
                    <div>
                        <label className="admin-label" htmlFor="p-sale_price">Sale price (A$)</label>
                        {input("sale_price", { type: "number", inputMode: "decimal", min: 0, step: "0.01", placeholder: "No sale" })}
                        {error("sale_price")}
                        {off > 0 && <p className="admin-hint">The shop shows −{off}%.</p>}
                    </div>
                </div>
            </Section>

            <Section title="3. Sizes and stock">
                <ProductSizes
                    sized={values.sized} setSized={set("sized")}
                    variants={values.variants} setVariants={set("variants")}
                    stock={values.stock} setStock={set("stock")}
                />
                {variantError && error(variantError)}
                {error("stock")}
            </Section>

            <Section title="4. Description" hint="You can leave this empty and add it later.">
                <div>
                    <label className="admin-label" htmlFor="p-description">About this piece</label>
                    <textarea id="p-description" rows={4} className="admin-input" value={values.description} onChange={(e) => set("description")(e.target.value)} placeholder="Colour, fabric, work, what comes with it…" />
                    {error("description")}
                </div>
                <div>
                    <label className="admin-label" htmlFor="p-details">Short points, one on each line</label>
                    <textarea id="p-details" rows={3} className="admin-input" value={values.details} onChange={(e) => set("details")(e.target.value)} placeholder={"Top: georgette\nDupatta: chiffon"} />
                    <div className="flex flex-wrap gap-2 mt-2">
                        {USUAL_DETAILS.filter((d) => !detailLines.includes(d)).map((d) => (
                            <button key={d} type="button" onClick={() => set("details")([...detailLines, d].join("\n"))} className="rounded-full border border-stone-300 bg-white px-3 py-1.5 text-xs font-bold text-stone-700 hover:border-stone-400">+ {d}</button>
                        ))}
                    </div>
                </div>
            </Section>

            <section className="admin-card p-5 sm:p-6">
                <button type="button" aria-expanded={moreOpen} onClick={() => setMoreOpen((open) => !open)} className="w-full flex items-center justify-between gap-3 text-left">
                    <span><span className="font-bold text-lg text-stone-800">More options</span><span className="block text-sm text-stone-500">Colours, label, home page, product code. You can skip this.</span></span>
                    <ChevronDown size={20} className={`shrink-0 text-stone-500 transition-transform ${moreOpen ? "rotate-180" : ""}`} />
                </button>
                {moreOpen && (
                    <div className="mt-5 space-y-5">
                        <div className="space-y-3">
                            <Switch label="Show in the shop" checked={values.is_active} onChange={set("is_active")} />
                            <Switch label="Show on the home page (Special For You)" checked={values.is_featured} onChange={set("is_featured")} />
                            <Switch label="Show on the home page (Favourites)" checked={values.is_trending} onChange={set("is_trending")} />
                        </div>
                        <div>
                            <label className="admin-label" htmlFor="p-colors">Colours the customer can choose</label>
                            {input("colors", { placeholder: "Red, Navy, Black" })}
                            <p className="admin-hint">Put commas between them. Leave empty if there is one colour.</p>
                        </div>
                        <div className="grid sm:grid-cols-2 gap-5">
                            <div><label className="admin-label" htmlFor="p-badge">Label on the photo</label>{input("badge", { maxLength: 50, placeholder: "e.g. New" })}{error("badge")}</div>
                            <div><label className="admin-label" htmlFor="p-sku">Product code (SKU)</label>{input("sku", { maxLength: 100 })}{error("sku")}</div>
                            <div><label className="admin-label" htmlFor="p-slug">Web address</label>{input("slug", { maxLength: 255 })}<p className="admin-hint">Leave empty: it is made from the name.</p>{error("slug")}</div>
                            <div><label className="admin-label" htmlFor="p-sort_order">Order in the shop</label>{input("sort_order", { type: "number" })}<p className="admin-hint">Lower numbers come first.</p>{error("sort_order")}</div>
                        </div>
                    </div>
                )}
            </section>

            <div className="sticky bottom-0 z-20 -mx-4 sm:mx-0 border-t sm:border border-stone-200 sm:rounded-xl bg-white/95 backdrop-blur px-4 py-3 shadow-[0_-6px_20px_-12px_rgba(0,0,0,0.25)]">
                {notice && Object.keys(errors).length > 0 && <p role="alert" className="text-rose-700 text-sm font-bold mb-2">{notice}</p>}
                <div className="flex flex-wrap items-center justify-end gap-2">
                    {uploading > 0 && <p role="status" className="mr-auto text-sm text-stone-600">Uploading {uploading} {uploading === 1 ? "photo" : "photos"}…</p>}
                    {!product && (
                        <button type="button" disabled={!!busy || uploading > 0} onClick={() => save(true)} className="admin-btn min-h-11">
                            {busy === "another" && <Loader2 size={15} className="animate-spin" />} Save and add another
                        </button>
                    )}
                    <button type="submit" disabled={!!busy || uploading > 0} className="admin-btn-primary min-h-11">
                        {busy === "save" && <Loader2 size={15} className="animate-spin" />} Save
                    </button>
                </div>
            </div>
        </form>
    );
}
