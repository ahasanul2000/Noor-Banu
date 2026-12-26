import { notFound } from "next/navigation";
import { getResource } from "@/lib/admin/resources";
import { adminGet } from "@/lib/adminApi";
import { ProductForm } from "@/components/admin/ProductForm";
import { ResourceForm } from "@/components/admin/ResourceForm";

export async function generateMetadata({ params }) {
    const { resource } = await params;
    const r = getResource(resource);
    return { title: r ? `Edit ${r.singular}` : "Not found" };
}

export default async function EditResourcePage({ params }) {
    const { resource: key, id } = await params;
    const resource = getResource(key);
    if (!resource || !/^\d+$/.test(id)) notFound();
    const [{ data: row }, { data: options }] = await Promise.all([adminGet(`${key}/${id}`), adminGet(`${key}/options`)]);
    if (key === "products") return <ProductForm key={id} product={row} categories={options.category_id} />;
    return <ResourceForm resourceKey={key} row={row} options={options} />;
}
