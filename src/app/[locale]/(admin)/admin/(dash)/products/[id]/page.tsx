import Link from "next/link";
import { notFound } from "next/navigation";
import { ProductForm } from "@/components/admin/ProductForm";
import { getAllProducts, getProductById } from "@/lib/products";
import { listCategories } from "@/lib/categories";
import { galleryImages } from "@/data/catalog";
import { deleteProductAction, updateProductAction, swapImagesAction, reorderImagesAction } from "../actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin — Edit product" };

export default async function EditProductPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ q?: string; photos?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const [product, categories, all] = await Promise.all([
    getProductById(id),
    listCategories(true),
    getAllProducts(),
  ]);
  if (!product) notFound();

  const update = updateProductAction.bind(null, id);
  const remove = deleteProductAction.bind(null, id);
  const swap = swapImagesAction.bind(null, id);
  const reorder = reorderImagesAction.bind(null, id);
  const imageCount = (product.images ?? []).length;
  const cats = categories.filter((c) => c.kind === "base").map((c) => ({ slug: c.slug, label: c.label }));

  // Rebuild the SAME ordered view as the Products list so prev/next walk the
  // list the way it's shown: optional search, then grouped by photo count
  // (ascending), optionally narrowed to one photo count.
  const q = (sp.q ?? "").trim();
  const query = q.toLowerCase();
  const searched = query
    ? all.filter((p) =>
        [p.title, p.team, p.slug, p.sku, p.collection, p.league].some((v) => (v ?? "").toLowerCase().includes(query)),
      )
    : all;
  const selected =
    sp.photos != null && sp.photos !== "" && Number.isFinite(Number(sp.photos)) ? Number(sp.photos) : null;
  const buildOrdered = (photos: number | null) => {
    const tagged = searched.map((p) => ({ p, n: galleryImages(p).length }));
    const buckets = [...new Set(tagged.map((x) => x.n))].sort((a, b) => a - b);
    const flat = buckets.flatMap((n) => tagged.filter((x) => x.n === n).map((x) => x.p));
    return photos == null ? flat : flat.filter((p) => galleryImages(p).length === photos);
  };
  // Use the filtered order; if the current product isn't in it (e.g. a direct
  // link, or its photo count no longer matches the filter), fall back to the
  // full grouped order so prev/next still work.
  let ordered = buildOrdered(selected);
  if (!ordered.some((p) => p.id === id)) ordered = buildOrdered(null);

  const index = ordered.findIndex((p) => p.id === id);
  const prev = index > 0 ? ordered[index - 1] : null;
  const next = index >= 0 && index < ordered.length - 1 ? ordered[index + 1] : null;

  // Keep the current search + photo filter on the nav links and the back link.
  const suffix = (() => {
    const qs = new URLSearchParams();
    if (q) qs.set("q", q);
    if (selected != null) qs.set("photos", String(selected));
    const s = qs.toString();
    return s ? `?${s}` : "";
  })();
  const editHref = (pid: string) => `/admin/products/${pid}${suffix}`;

  const navBtn =
    "inline-flex h-9 items-center border border-line-strong px-3 font-mono text-[11px] uppercase tracking-[0.1em] text-ink transition-colors hover:bg-ink hover:text-on-ink";

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href={`/admin/products${suffix}`} className="font-mono text-[11px] uppercase tracking-[0.12em] text-mute hover:text-ink">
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
          {/* Provisional helper: swap the 2nd and 3rd photos (saved immediately),
              then jump to the next product in the current filter. */}
          <form action={swap}>
            <input
              type="hidden"
              name="back"
              value={next ? editHref(next.id) : `/admin/products/${id}${suffix}`}
            />
            <button
              type="submit"
              disabled={imageCount < 3}
              title="Provisional: swap the 2nd and 3rd photos, save, and go to the next product"
              className="inline-flex h-9 items-center border border-dashed border-[color:var(--danger-fg)] px-3 font-mono text-[11px] uppercase tracking-[0.1em] text-[color:var(--danger-fg)] transition-colors hover:bg-[color:var(--danger-bg)] disabled:cursor-not-allowed disabled:opacity-30"
            >
              Swap 2↔3 &amp; next →
            </button>
          </form>
          {/* Provisional helper: reorder the first 6 photos to [1,4,2,5,3,6],
              save, and jump to the next product in the current filter. */}
          <form action={reorder}>
            <input
              type="hidden"
              name="back"
              value={next ? editHref(next.id) : `/admin/products/${id}${suffix}`}
            />
            <button
              type="submit"
              disabled={imageCount < 6}
              title="Provisional: reorder the first 6 photos to 1,4,2,5,3,6 — save and go to the next product"
              className="inline-flex h-9 items-center border border-dashed border-[color:var(--accent)] px-3 font-mono text-[11px] uppercase tracking-[0.1em] text-[color:var(--accent)] transition-colors hover:bg-[color:var(--accent-soft)] disabled:cursor-not-allowed disabled:opacity-30"
            >
              Fix order 1·4·2·5·3·6 &amp; next →
            </button>
          </form>
          {index >= 0 && (
            <span className="font-mono text-[11px] text-faint">
              {index + 1} / {ordered.length}
            </span>
          )}
          {prev ? (
            <Link href={editHref(prev.id)} className={navBtn}>
              ← Prev
            </Link>
          ) : (
            <span className={`${navBtn} cursor-not-allowed opacity-30`}>← Prev</span>
          )}
          {next ? (
            <Link href={editHref(next.id)} className={navBtn}>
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
          className="border border-[color:var(--danger-fg)] px-5 py-2.5 font-mono text-[11px] uppercase tracking-[0.12em] text-[color:var(--danger-fg)] transition-colors hover:bg-[color:var(--danger-fg)] hover:text-on-ink"
        >
          Delete product
        </button>
      </form>
    </>
  );
}
