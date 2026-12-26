import { notFound } from "next/navigation";
import { getResource } from "@/lib/admin/resources";
import { adminGet } from "@/lib/adminApi";
import { ProductForm } from "@/components/admin/ProductForm";
import { ResourceForm } from "@/components/admin/ResourceForm";

export async function generateMetadata({ params }) {
    const { resource } = await params;
    const r = getResource(resource);
    return { title: r ? `Add ${r.singular}` : "Not found" };
}

export default async function NewResourcePage({ params, searchParams }) {
    const { resource: key } = await params;
    const resource = getResource(key);
    if (!resource || resource.canCreate === false) notFound();
    const { data: options } = await adminGet(`${key}/options`);
    if (key !== "products") return <ResourceForm resourceKey={key} options={options} />;

    const { copy } = await searchParams; // ?copy=<id> starts from another product
    const source = /^\d+$/.test(copy ?? "") ? (await adminGet(`products/${copy}`)).data : null;
    return <ProductForm key={source?.id ?? "new"} copy={source} categories={options.category_id} />;
}
