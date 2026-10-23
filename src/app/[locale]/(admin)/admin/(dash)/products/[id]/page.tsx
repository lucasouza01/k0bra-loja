import Link from "next/link";
import { notFound } from "next/navigation";
import { ProductForm } from "@/components/admin/ProductForm";
import { getProductById } from "@/lib/products";
import { listCategories } from "@/lib/categories";
import { deleteProductAction, updateProductAction } from "../actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin — Edit product" };

export default async function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [product, categories] = await Promise.all([getProductById(id), listCategories(true)]);
  if (!product) notFound();

  const update = updateProductAction.bind(null, id);
  const remove = deleteProductAction.bind(null, id);
  const cats = categories.map((c) => ({ slug: c.slug, label: c.label }));

  return (
    <>
      <Link href="/admin/products" className="font-mono text-[11px] uppercase tracking-[0.12em] text-mute hover:text-ink">
        ← Products
      </Link>
      <h1 className="display mt-3 text-3xl text-ink">{product.team}</h1>
      <div className="mt-8">
        <ProductForm action={update} product={product} submitLabel="Save changes" categories={cats} />
      </div>

      <form action={remove} className="mt-10 border-t border-line pt-6">
        <button
          type="submit"
          className="border border-[#b4231f] px-5 py-2.5 font-mono text-[11px] uppercase tracking-[0.12em] text-[#b4231f] transition-colors hover:bg-[#b4231f] hover:text-on-ink"
        >
          Delete product
        </button>
      </form>
    </>
  );
}
