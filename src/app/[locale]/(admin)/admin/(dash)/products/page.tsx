import Link from "next/link";
import { JerseyGraphic } from "@/components/ui/JerseyGraphic";
import { effectivePrice, formatPrice, isOnSale } from "@/data/catalog";
import { getAllProducts } from "@/lib/products";
import { moduleBySlug } from "@/lib/admin-nav";
import { cn } from "@/lib/cn";
import { PageHeader } from "../_components/ui";
import { publishAllAction, unpublishAllAction, deleteAllProductsAction } from "./actions";

const STATUS_CLS: Record<string, string> = {
  active: "bg-ink text-on-ink",
  draft: "border border-line-strong text-ink",
  archived: "border border-dashed border-line-strong text-mute",
};

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin — Products" };

export default async function AdminProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; wipe?: string }>;
}) {
  const all = await getAllProducts();
  const mod = moduleBySlug("products")!;

  const sp = await searchParams;
  const q = (sp.q ?? "").trim();
  const wipe = sp.wipe;
  const query = q.toLowerCase();
  const products = query
    ? all.filter((p) =>
        [p.title, p.team, p.slug, p.sku, p.collection, p.league].some((v) =>
          (v ?? "").toLowerCase().includes(query),
        ),
      )
    : all;

  return (
    <>
      <PageHeader
        module={mod}
        action={
          <div className="flex flex-wrap gap-2">
            {/* Download endpoint — a real <a> is required (Link would client-navigate). */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a
              href="/api/admin/products/export"
              className="inline-flex h-9 items-center border border-line-strong px-3 font-mono text-[11px] uppercase tracking-[0.1em] text-ink transition-colors hover:bg-ink hover:text-on-ink"
            >
              Export CSV
            </a>
            <Link
              href="/admin/products/import"
              className="inline-flex h-9 items-center border border-line-strong px-3 font-mono text-[11px] uppercase tracking-[0.1em] text-ink transition-colors hover:bg-ink hover:text-on-ink"
            >
              Import CSV
            </Link>
            <Link
              href="/admin/categories"
              className="inline-flex h-9 items-center border border-line-strong px-3 font-mono text-[11px] uppercase tracking-[0.1em] text-ink transition-colors hover:bg-ink hover:text-on-ink"
            >
              Categories
            </Link>
            <Link
              href="/admin/products/new"
              className="inline-flex h-9 items-center bg-ink px-4 font-mono text-[11px] uppercase tracking-[0.12em] text-on-ink transition-colors hover:opacity-90"
            >
              + New product
            </Link>
          </div>
        }
      />
      {wipe === "done" && (
        <p className="mb-5 border border-line bg-cloud px-4 py-3 font-mono text-[11px] uppercase tracking-[0.12em] text-ink">
          All products deleted — the storefront is now empty.
        </p>
      )}
      {wipe === "cancelled" && (
        <p className="mb-5 border border-line-strong px-4 py-3 font-mono text-[11px] uppercase tracking-[0.12em] text-ink">
          Nothing deleted — type DELETE to confirm.
        </p>
      )}
      {/* Search */}
      <form method="get" className="mb-5 -mt-2 flex flex-wrap items-center gap-2">
        <input
          type="search"
          name="q"
          defaultValue={q}
          placeholder="Search name, team, slug, SKU, collection…"
          className="h-10 w-full max-w-sm border border-line-strong bg-card px-3 text-sm text-ink focus:outline-none focus-visible:outline-2 focus-visible:outline-ink"
        />
        <button
          type="submit"
          className="h-10 bg-ink px-4 font-mono text-[11px] uppercase tracking-[0.12em] text-on-ink transition-colors hover:opacity-90"
        >
          Search
        </button>
        {q && (
          <Link href="/admin/products" className="font-mono text-[11px] uppercase tracking-[0.12em] text-mute hover:text-ink">
            Clear
          </Link>
        )}
      </form>

      <div className="mb-6 flex flex-wrap items-center gap-3">
        <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-faint">
          {q
            ? `${products.length} result${products.length === 1 ? "" : "s"} for “${q}”`
            : `${all.length} products · ${all.filter((p) => (p.status ?? "active") === "active").length} active · ${all.filter((p) => p.status === "draft").length} draft`}
        </p>
        <span className="flex gap-2">
          <form action={publishAllAction}>
            <button
              type="submit"
              className="h-8 bg-ink px-3 font-mono text-[10px] uppercase tracking-[0.1em] text-on-ink transition-colors hover:opacity-90"
            >
              Publish all
            </button>
          </form>
          <form action={unpublishAllAction}>
            <button
              type="submit"
              className="h-8 border border-line-strong px-3 font-mono text-[10px] uppercase tracking-[0.1em] text-ink transition-colors hover:bg-ink hover:text-on-ink"
            >
              Set all to draft
            </button>
          </form>
        </span>
      </div>

      <div className="overflow-x-auto border border-line">
        <table className="w-full min-w-[720px] text-sm">
          <thead>
            <tr className="border-b border-line bg-cloud text-left font-mono text-[11px] uppercase tracking-[0.1em] text-mute">
              <th className="px-4 py-3 font-medium">Product</th>
              <th className="px-4 py-3 font-medium">Category</th>
              <th className="px-4 py-3 font-medium">Kit</th>
              <th className="px-4 py-3 font-medium">Season</th>
              <th className="px-4 py-3 font-medium">Price</th>
              <th className="px-4 py-3 font-medium">Stock</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium"></th>
            </tr>
          </thead>
          <tbody>
            {products.map((p) => (
              <tr key={p.id} className="border-b border-line last:border-0">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    <span className="h-12 w-10 shrink-0 border border-line bg-cloud">
                      <JerseyGraphic colorway={p.colorway} seed={`adm-${p.id}`} className="h-full w-full p-1" />
                    </span>
                    <span>
                      <span className="block font-semibold text-ink">{p.team}</span>
                      <span className="block font-mono text-[11px] text-faint">{p.slug}</span>
                    </span>
                  </div>
                </td>
                <td className="px-4 py-3 text-mute">{p.category}</td>
                <td className="px-4 py-3 text-mute">{p.kit}</td>
                <td className="px-4 py-3 text-mute">{p.season}</td>
                <td className="px-4 py-3 font-mono text-ink">
                  {isOnSale(p) ? (
                    <span className="flex items-baseline gap-1.5">
                      <span className="text-faint line-through">{formatPrice(p.priceEur)}</span>
                      <span>{formatPrice(effectivePrice(p))}</span>
                    </span>
                  ) : (
                    formatPrice(p.priceEur)
                  )}
                </td>
                <td className="px-4 py-3">
                  <span className={p.stock <= 12 ? "font-mono font-semibold text-[#b4231f]" : "font-mono text-ink"}>{p.stock}</span>
                </td>
                <td className="px-4 py-3">
                  <span className={cn("inline-block px-2 py-1 font-mono text-[10px] uppercase tracking-[0.1em]", STATUS_CLS[p.status ?? "active"])}>
                    {p.status ?? "active"}
                  </span>
                </td>
                <td className="px-4 py-3 text-right">
                  <Link href={`/admin/products/${p.id}`} className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink underline underline-offset-4 hover:text-mute">
                    Edit
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Danger zone — empty the whole catalogue. */}
      <div className="mt-10 border border-[#b4231f]/40 bg-[#fef3f2] p-5">
        <h2 className="font-mono text-[12px] uppercase tracking-[0.14em] text-[#b4231f]">Danger zone</h2>
        <p className="mt-2 max-w-2xl text-[12px] leading-relaxed text-mute">
          Delete <span className="font-semibold text-ink">all {all.length} products</span> and leave the storefront
          empty. Orders keep their own copy of what was bought, so order history is unaffected. The demo jerseys will
          not reappear. This cannot be undone — to restock, import a catalogue (Products → Import CSV).
        </p>
        <form action={deleteAllProductsAction} className="mt-4 flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1.5">
            <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-faint">
              Type DELETE to confirm
            </span>
            <input
              name="confirm"
              autoComplete="off"
              placeholder="DELETE"
              className="h-9 w-40 border border-line-strong bg-card px-2 font-mono text-sm uppercase tracking-[0.1em] text-ink focus:outline-none focus-visible:outline-2 focus-visible:outline-[#b4231f]"
            />
          </label>
          <button
            type="submit"
            className="h-9 bg-[#b4231f] px-4 font-mono text-[10px] uppercase tracking-[0.1em] text-white transition-opacity hover:opacity-90"
          >
            Delete all products
          </button>
        </form>
      </div>
    </>
  );
}
