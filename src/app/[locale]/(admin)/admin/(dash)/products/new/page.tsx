import Link from "next/link";
import { ProductForm } from "@/components/admin/ProductForm";
import { listCategories } from "@/lib/categories";
import { createProductAction } from "../actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin — New product" };

export default async function NewProductPage() {
  const categories = await listCategories(true);
  const cats = categories.filter((c) => c.kind === "base").map((c) => ({ slug: c.slug, label: c.label }));

  return (
    <>
      <Link href="/admin/products" className="font-mono text-[11px] uppercase tracking-[0.12em] text-mute hover:text-ink">
        ← Products
      </Link>
      <h1 className="display mt-3 text-3xl text-ink">New product</h1>
      <div className="mt-8">
        <ProductForm action={createProductAction} submitLabel="Create product" categories={cats} />
      </div>
    </>
  );
}
