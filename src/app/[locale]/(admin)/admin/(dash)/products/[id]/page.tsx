import Link from "next/link";
import { notFound } from "next/navigation";
import { ProductForm } from "@/components/admin/ProductForm";
import { getAllProducts, getProductById } from "@/lib/products";
import { listCategories } from "@/lib/categories";
import { deleteProductAction, updateProductAction } from "../actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin — Edit product" };

export default async function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [product, categories, all] = await Promise.all([
    getProductById(id),
    listCategories(true),
    getAllProducts(),
  ]);
  if (!product) notFound();

  const update = updateProductAction.bind(null, id);
  const remove = deleteProductAction.bind(null, id);
  const cats = categories.filter((c) => c.kind === "base").map((c) => ({ slug: c.slug, label: c.label }));

  // Neighbours (same order as the Products list) for quick prev/next editing.
  const index = all.findIndex((p) => p.id === id);
  const prev = index > 0 ? all[index - 1] : null;
  const next = index >= 0 && index < all.length - 1 ? all[index + 1] : null;

  const navBtn =
    "inline-flex h-9 items-center border border-line-strong px-3 font-mono text-[11px] uppercase tracking-[0.1em] text-ink transition-colors hover:bg-ink hover:text-on-ink";

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/admin/products" className="font-mono text-[11px] uppercase tracking-[0.12em] text-mute hover:text-ink">
          ← Products
        </Link>
        <div className="flex items-center gap-3">
          <button
            type="submit"
            form="product-form"
            className="inline-flex h-9 items-center bg-ink px-4 font-mono text-[11px] uppercase tracking-[0.12em] text-on-ink transition-colors hover:opacity-90"
          >
            Save changes
          </button>
          {index >= 0 && (
            <span className="font-mono text-[11px] text-faint">
              {index + 1} / {all.length}
            </span>
          )}
          {prev ? (
            <Link href={`/admin/products/${prev.id}`} className={navBtn}>
              ← Prev
            </Link>
          ) : (
            <span className={`${navBtn} cursor-not-allowed opacity-30`}>← Prev</span>
          )}
          {next ? (
            <Link href={`/admin/products/${next.id}`} className={navBtn}>
              Next →
            </Link>
          ) : (
            <span className={`${navBtn} cursor-not-allowed opacity-30`}>Next →</span>
          )}
        </div>
      </div>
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
