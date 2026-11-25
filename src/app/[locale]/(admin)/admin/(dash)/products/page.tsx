import Link from "next/link";
import { JerseyGraphic } from "@/components/ui/JerseyGraphic";
import { effectivePrice, formatPrice, galleryImages, isOnSale } from "@/data/catalog";
import { getAllProducts } from "@/lib/products";
import { moduleBySlug } from "@/lib/admin-nav";
import { cn } from "@/lib/cn";
import { PageHeader } from "../_components/ui";
import { publishAllAction, unpublishAllAction } from "./actions";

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
  searchParams: Promise<{ q?: string; photos?: string }>;
}) {
  const all = await getAllProducts();
  const mod = moduleBySlug("products")!;

  const sp = await searchParams;
  const q = (sp.q ?? "").trim();
  const query = q.toLowerCase();
  const searched = query
    ? all.filter((p) =>
        [p.title, p.team, p.slug, p.sku, p.collection, p.league].some((v) =>
          (v ?? "").toLowerCase().includes(query),
        ),
      )
    : all;

  // Division by photo count: tag each product with how many gallery photos it
  // has, build the distribution, and (optionally) filter to one photo count.
  const photoCount = (p: (typeof all)[number]) => galleryImages(p).length;
  const withCount = searched.map((p) => ({ p, n: photoCount(p) }));
  const dist = new Map<number, number>();
  for (const { n } of withCount) dist.set(n, (dist.get(n) ?? 0) + 1);
  const buckets = [...dist.keys()].sort((a, b) => a - b);

  const selected =
    sp.photos != null && sp.photos !== "" && Number.isFinite(Number(sp.photos)) ? Number(sp.photos) : null;
  const shown = selected == null ? withCount : withCount.filter((x) => x.n === selected);
  const products = shown.map((x) => x.p);

  // Groups rendered in the table (ascending by photo count; 0 first so
  // products that still need photos surface at the top).
  const groups = buckets
    .filter((n) => selected == null || n === selected)
    .map((n) => ({ n, items: shown.filter((x) => x.n === n).map((x) => x.p) }))
    .filter((g) => g.items.length > 0);

  // Build a link that keeps the current search and sets/clears the photo filter.
  const photoHref = (photos: number | null) => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (photos != null) params.set("photos", String(photos));
    const s = params.toString();
    return `/admin/products${s ? `?${s}` : ""}`;
  };
  const photoLabel = (n: number) => (n === 0 ? "No photos" : n === 1 ? "1 photo" : `${n} photos`);

  // Edit link that carries the current search + photo filter, so prev/next on
  // the edit page walk this same filtered, grouped order.
  const editHref = (pid: string) => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (selected != null) params.set("photos", String(selected));
    const s = params.toString();
    return `/admin/products/${pid}${s ? `?${s}` : ""}`;
  };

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

      {/* Division by photo count */}
      <div className="mb-5">
        <p className="mb-2 font-mono text-[10px] uppercase tracking-[0.14em] text-faint">By photos</p>
        <div className="flex flex-wrap gap-2">
          <Link
            href={photoHref(null)}
            className={cn(
              "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 font-mono text-[10px] uppercase tracking-[0.1em] transition-colors",
              selected == null ? "border-ink bg-ink text-on-ink" : "border-line-strong text-ink hover:bg-cloud",
            )}
          >
            All <span className="opacity-70">{searched.length}</span>
          </Link>
          {buckets.map((n) => (
            <Link
              key={n}
              href={photoHref(n)}
              className={cn(
                "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 font-mono text-[10px] uppercase tracking-[0.1em] transition-colors",
                selected === n
                  ? "border-ink bg-ink text-on-ink"
                  : n === 0
                    ? "border-[color:var(--danger-fg)]/50 text-[color:var(--danger-fg)] hover:bg-[color:var(--danger-bg)]"
                    : "border-line-strong text-ink hover:bg-cloud",
              )}
            >
              {photoLabel(n)} <span className="opacity-70">{dist.get(n)}</span>
            </Link>
          ))}
        </div>
      </div>

      <div className="overflow-x-auto border border-line">
        <table className="w-full min-w-[760px] text-sm">
          <thead>
            <tr className="border-b border-line bg-cloud text-left font-mono text-[11px] uppercase tracking-[0.1em] text-mute">
              <th className="px-4 py-3 font-medium">Product</th>
              <th className="px-4 py-3 font-medium">Category</th>
              <th className="px-4 py-3 font-medium">Kit</th>
              <th className="px-4 py-3 font-medium">Season</th>
              <th className="px-4 py-3 font-medium">Price</th>
              <th className="px-4 py-3 font-medium">Stock</th>
              <th className="px-4 py-3 font-medium">Photos</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium"></th>
            </tr>
          </thead>
          {groups.length === 0 ? (
            <tbody>
              <tr>
                <td colSpan={9} className="px-4 py-10 text-center text-sm text-faint">
                  No products.
                </td>
              </tr>
            </tbody>
          ) : (
            groups.map((g) => (
              <tbody key={g.n} className="border-b border-line last:border-0">
                <tr className="bg-cloud/60">
                  <td colSpan={9} className="px-4 py-2 font-mono text-[10px] uppercase tracking-[0.14em] text-mute">
                    {photoLabel(g.n)} · {g.items.length} {g.items.length === 1 ? "product" : "products"}
                  </td>
                </tr>
                {g.items.map((p) => (
                  <tr key={p.id} className="border-t border-line">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <span className="h-12 w-10 shrink-0 overflow-hidden border border-line bg-cloud">
                          {g.n > 0 ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={galleryImages(p)[0]} alt={p.team} className="h-full w-full object-cover" />
                          ) : (
                            <JerseyGraphic colorway={p.colorway} seed={`adm-${p.id}`} className="h-full w-full p-1" />
                          )}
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
                      <span className={p.stock <= 12 ? "font-mono font-semibold text-[color:var(--danger-fg)]" : "font-mono text-ink"}>{p.stock}</span>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={cn(
                          "font-mono",
                          g.n === 0 ? "font-semibold text-[color:var(--danger-fg)]" : "text-ink",
                        )}
                      >
                        {g.n}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className={cn("inline-block px-2 py-1 font-mono text-[10px] uppercase tracking-[0.1em]", STATUS_CLS[p.status ?? "active"])}>
                        {p.status ?? "active"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link href={editHref(p.id)} className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink underline underline-offset-4 hover:text-mute">
                        Edit
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            ))
          )}
        </table>
      </div>
    </>
  );
}
