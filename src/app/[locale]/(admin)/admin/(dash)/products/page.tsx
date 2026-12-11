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
export const metadata = { title: "Admin — Produtos" };

/** Rows per page — the full catalogue (400+) made the page slow and very long. */
const PER_PAGE = 60;

export default async function AdminProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; photos?: string; page?: string }>;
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
  const allGroups = buckets
    .filter((n) => selected == null || n === selected)
    .map((n) => ({ n, items: shown.filter((x) => x.n === n).map((x) => x.p) }))
    .filter((g) => g.items.length > 0);

  // Paginate the flattened, grouped order, then regroup just this page's rows.
  const ordered = allGroups.flatMap((g) => g.items.map((p) => ({ p, n: g.n })));
  const pages = Math.max(1, Math.ceil(ordered.length / PER_PAGE));
  const page = Math.min(Math.max(1, Number(sp.page) || 1), pages);
  const pageRows = ordered.slice((page - 1) * PER_PAGE, page * PER_PAGE);
  const groups = allGroups
    .map((g) => ({ n: g.n, total: g.items.length, items: pageRows.filter((x) => x.n === g.n).map((x) => x.p) }))
    .filter((g) => g.items.length > 0);
  const pageHref = (n: number) => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (selected != null) params.set("photos", String(selected));
    if (n > 1) params.set("page", String(n));
    const s = params.toString();
    return `/admin/products${s ? `?${s}` : ""}`;
  };

  // Build a link that keeps the current search and sets/clears the photo filter.
  const photoHref = (photos: number | null) => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (photos != null) params.set("photos", String(photos));
    const s = params.toString();
    return `/admin/products${s ? `?${s}` : ""}`;
  };
  const photoLabel = (n: number) => (n === 0 ? "Sem fotos" : n === 1 ? "1 foto" : `${n} fotos`);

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
              Exportar CSV
            </a>
            <Link
              href="/admin/products/import"
              className="inline-flex h-9 items-center border border-line-strong px-3 font-mono text-[11px] uppercase tracking-[0.1em] text-ink transition-colors hover:bg-ink hover:text-on-ink"
            >
              Importar CSV
            </Link>
            <Link
              href="/admin/categories"
              className="inline-flex h-9 items-center border border-line-strong px-3 font-mono text-[11px] uppercase tracking-[0.1em] text-ink transition-colors hover:bg-ink hover:text-on-ink"
            >
              Categorias
            </Link>
            <Link
              href="/admin/products/new"
              className="inline-flex h-9 items-center bg-ink px-4 font-mono text-[11px] uppercase tracking-[0.12em] text-on-ink transition-colors hover:opacity-90"
            >
              + Novo produto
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
          placeholder="Nome, equipa, slug, SKU, coleção…"
          className="h-10 w-full max-w-sm border border-line-strong bg-card px-3 text-sm text-ink focus:outline-none focus-visible:outline-2 focus-visible:outline-ink"
        />
        <button
          type="submit"
          className="h-10 bg-ink px-4 font-mono text-[11px] uppercase tracking-[0.12em] text-on-ink transition-colors hover:opacity-90"
        >
          Procurar
        </button>
        {q && (
          <Link href="/admin/products" className="font-mono text-[11px] uppercase tracking-[0.12em] text-mute hover:text-ink">
            Limpar
          </Link>
        )}
      </form>

      <div className="mb-6 flex flex-wrap items-center gap-3">
        <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-faint">
          {q
            ? `${products.length} resultado${products.length === 1 ? "" : "s"} para “${q}”`
            : `${all.length} produtos · ${all.filter((p) => (p.status ?? "active") === "active").length} ativos · ${all.filter((p) => p.status === "draft").length} rascunho`}
        </p>
        <span className="flex gap-2">
          <form action={publishAllAction}>
            <button
              type="submit"
              className="h-8 bg-ink px-3 font-mono text-[10px] uppercase tracking-[0.1em] text-on-ink transition-colors hover:opacity-90"
            >
              Publicar todos
            </button>
          </form>
          <form action={unpublishAllAction}>
            <button
              type="submit"
              className="h-8 border border-line-strong px-3 font-mono text-[10px] uppercase tracking-[0.1em] text-ink transition-colors hover:bg-ink hover:text-on-ink"
            >
              Todos para rascunho
            </button>
          </form>
        </span>
      </div>

      {/* Division by photo count */}
      <div className="mb-5">
        <p className="mb-2 font-mono text-[10px] uppercase tracking-[0.14em] text-faint">Por fotos</p>
        <div className="flex flex-wrap gap-2">
          <Link
            href={photoHref(null)}
            className={cn(
              "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 font-mono text-[10px] uppercase tracking-[0.1em] transition-colors",
              selected == null ? "border-ink bg-ink text-on-ink" : "border-line-strong text-ink hover:bg-cloud",
            )}
          >
            Todos <span className="opacity-70">{searched.length}</span>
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
        <table className="w-full text-sm md:min-w-[760px]">
          <thead>
            <tr className="border-b border-line bg-cloud text-left font-mono text-[11px] uppercase tracking-[0.1em] text-mute">
              <th className="px-4 py-3 font-medium">Produto</th>
              <th className="hidden px-4 py-3 font-medium md:table-cell">Categoria</th>
              <th className="hidden px-4 py-3 font-medium lg:table-cell">Kit</th>
              <th className="hidden px-4 py-3 font-medium md:table-cell">Época</th>
              <th className="px-4 py-3 font-medium">Preço</th>
              <th className="px-4 py-3 font-medium">Stock</th>
              <th className="hidden px-4 py-3 font-medium sm:table-cell">Fotos</th>
              <th className="hidden px-4 py-3 font-medium sm:table-cell">Estado</th>
              <th className="px-4 py-3 font-medium"></th>
            </tr>
          </thead>
          {groups.length === 0 ? (
            <tbody>
              <tr>
                <td colSpan={9} className="px-4 py-10 text-center text-sm text-faint">
                  Sem produtos.
                </td>
              </tr>
            </tbody>
          ) : (
            groups.map((g) => (
              <tbody key={g.n} className="border-b border-line last:border-0">
                <tr className="bg-cloud/60">
                  <td colSpan={9} className="px-4 py-2 font-mono text-[10px] uppercase tracking-[0.14em] text-mute">
                    {photoLabel(g.n)} · {g.total} {g.total === 1 ? "produto" : "produtos"}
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
                    <td className="hidden px-4 py-3 text-mute md:table-cell">{p.category}</td>
                    <td className="hidden px-4 py-3 text-mute lg:table-cell">{p.kit}</td>
                    <td className="hidden px-4 py-3 text-mute md:table-cell">{p.season}</td>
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
                    <td className="hidden px-4 py-3 sm:table-cell">
                      <span
                        className={cn(
                          "font-mono",
                          g.n === 0 ? "font-semibold text-[color:var(--danger-fg)]" : "text-ink",
                        )}
                      >
                        {g.n}
                      </span>
                    </td>
                    <td className="hidden px-4 py-3 sm:table-cell">
                      <span className={cn("inline-block px-2 py-1 font-mono text-[10px] uppercase tracking-[0.1em]", STATUS_CLS[p.status ?? "active"])}>
                        {p.status ?? "active"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link href={editHref(p.id)} className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink underline underline-offset-4 hover:text-mute">
                        Editar
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            ))
          )}
        </table>
      </div>

      {pages > 1 && (
        <nav aria-label="Páginas" className="mt-6 flex flex-wrap items-center justify-center gap-1.5">
          {page > 1 && (
            <Link href={pageHref(page - 1)} className="inline-flex h-9 items-center border border-line-strong px-3 font-mono text-[11px] text-ink hover:bg-cloud">
              ←
            </Link>
          )}
          {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
            <Link
              key={n}
              href={pageHref(n)}
              aria-current={n === page ? "page" : undefined}
              className={cn(
                "inline-flex h-9 min-w-9 items-center justify-center border px-2 font-mono text-[11px] tabular-nums",
                n === page ? "border-ink bg-ink text-on-ink" : "border-line text-ink hover:bg-cloud",
              )}
            >
              {n}
            </Link>
          ))}
          {page < pages && (
            <Link href={pageHref(page + 1)} className="inline-flex h-9 items-center border border-line-strong px-3 font-mono text-[11px] text-ink hover:bg-cloud">
              →
            </Link>
          )}
          <span className="ml-2 font-mono text-[11px] text-faint">
            {(page - 1) * PER_PAGE + 1}–{Math.min(page * PER_PAGE, ordered.length)} de {ordered.length}
          </span>
        </nav>
      )}
    </>
  );
}
