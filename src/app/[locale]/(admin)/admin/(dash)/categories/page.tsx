import Link from "next/link";
import { moduleBySlug } from "@/lib/admin-nav";
import { listCategories, getCategoryCounts } from "@/lib/categories";
import { HOME_SECTIONS } from "@/data/catalog";
import { ImageField } from "@/components/admin/ImageField";
import { PageHeader, Panel } from "../_components/ui";
import { createCategoryAction, updateCategoryAction, deleteCategoryAction, syncCategoriesAction } from "./actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin — Categories" };

const field =
  "h-10 border border-line-strong bg-card px-2 text-sm text-ink focus:outline-none focus-visible:outline-2 focus-visible:outline-ink";

const ERR: Record<string, string> = {
  invalid: "A label is required.",
  slug: "That slug already exists — pick another.",
  save: "Could not save the category.",
};
const OK: Record<string, string> = {
  created: "Category created.",
  saved: "Category saved.",
  deleted: "Category deleted.",
};

export default async function CategoriesPage({
  searchParams,
}: {
  searchParams: Promise<{ err?: string; ok?: string; n?: string }>;
}) {
  const mod = moduleBySlug("categories")!;
  const { err, ok, n } = await searchParams;
  const okMsg = ok === "synced" ? `Synced — ${n ?? 0} categor${n === "1" ? "y" : "ies"} created.` : OK[ok ?? ""];
  const categories = await listCategories();
  const counts = await getCategoryCounts();

  // Where each category links on the storefront (base kinds use the listing
  // routes; leagues and nations use the derived collection/league pages).
  const BASE_HREF: Record<string, string> = { club: "/clubs", national: "/national-teams", retro: "/retro" };
  const viewHref = (c: { slug: string; kind: string }) =>
    c.kind === "league" ? `/league/${c.slug}` : c.kind === "nation" ? `/collection/${c.slug}` : BASE_HREF[c.slug] ?? null;

  return (
    <>
      <PageHeader
        module={mod}
        action={
          <form action={syncCategoriesAction}>
            <button
              type="submit"
              className="inline-flex h-9 items-center border border-line-strong px-3 font-mono text-[11px] uppercase tracking-[0.1em] text-ink transition-colors hover:bg-ink hover:text-on-ink"
            >
              Sync from products
            </button>
          </form>
        }
      />

      {err && <p className="mb-5 font-mono text-[12px] text-[color:var(--danger-fg)]">{ERR[err] ?? "Something went wrong."}</p>}
      {okMsg && <p className="mb-5 font-mono text-[12px] text-ink">{okMsg}</p>}

      {/* Create — front and centre */}
      <Panel title="Create a category">
        <form action={createCategoryAction} className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1">
            <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-faint">Name *</span>
            <input name="label" required placeholder="Women's" className={`${field} w-48`} />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-faint">Slug (optional)</span>
            <input name="slug" placeholder="auto from name" className={`${field} w-40 font-mono`} />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-faint">Order</span>
            <input name="order" type="number" defaultValue={categories.length + 1} className={`${field} w-16`} />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-faint">Description</span>
            <input name="description" placeholder="optional" className={`${field} w-56`} />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-faint">Homepage section</span>
            <select name="homeSection" defaultValue="" className={`${field} w-48`}>
              <option value="">— none —</option>
              {HOME_SECTIONS.map((s) => (
                <option key={s.id} value={s.id}>{s.label}</option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-1.5 pb-2 font-mono text-[11px] text-ink">
            <input name="active" type="checkbox" defaultChecked className="accent-ink" /> Active
          </label>
          <div className="flex w-64 flex-col gap-1">
            <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-faint">Collection image (optional)</span>
            <ImageField name="imageUrl" />
          </div>
          <button
            type="submit"
            className="h-10 bg-ink px-5 font-mono text-[11px] uppercase tracking-[0.1em] text-on-ink transition-colors hover:opacity-90"
          >
            + Create category
          </button>
        </form>
        <p className="mt-4 text-[12px] leading-relaxed text-faint">
          The <span className="font-mono text-ink">slug</span> is stored on each product and used in links. If left
          blank it&apos;s generated from the name. The three built-in storefront routes (Clubs, National Teams, Retro)
          map to the <span className="font-mono text-ink">club / national / retro</span> slugs.
        </p>
      </Panel>

      {/* Existing categories */}
      <div className="mt-6">
        <Panel title={`Categories (${categories.length})`}>
          <div className="space-y-3">
            {categories.map((c) => (
              <div key={c.id} className="flex flex-wrap items-end gap-2 border border-line p-3">
                <form action={updateCategoryAction.bind(null, c.id)} className="flex flex-1 flex-wrap items-end gap-2">
                  <label className="flex flex-col gap-1">
                    <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-faint">Name</span>
                    <input name="label" defaultValue={c.label} className={`${field} w-40`} />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-faint">Slug</span>
                    <input name="slug" defaultValue={c.slug} className={`${field} w-32 font-mono`} />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-faint">Order</span>
                    <input name="order" type="number" defaultValue={c.order} className={`${field} w-16`} />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-faint">Description</span>
                    <input name="description" defaultValue={c.description} className={`${field} w-48`} />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-faint">Homepage section</span>
                    <select name="homeSection" defaultValue={c.homeSection ?? ""} className={`${field} w-44`}>
                      <option value="">— none —</option>
                      {HOME_SECTIONS.map((s) => (
                        <option key={s.id} value={s.id}>{s.label}</option>
                      ))}
                    </select>
                  </label>
                  <label className="flex items-center gap-1.5 pb-2 font-mono text-[11px] text-ink">
                    <input name="active" type="checkbox" defaultChecked={c.active} className="accent-ink" /> Active
                  </label>
                  <span className="pb-2 font-mono text-[10px] uppercase tracking-[0.1em] text-faint">{c.kind}</span>
                  <span className="pb-2 font-mono text-[11px] text-faint">{counts[c.slug] ?? 0} products</span>
                  <div className="flex w-64 flex-col gap-1">
                    <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-faint">Collection image</span>
                    <ImageField name="imageUrl" defaultValue={c.imageUrl} />
                  </div>
                  <button
                    type="submit"
                    className="h-10 border border-line-strong px-3 font-mono text-[11px] uppercase tracking-[0.1em] text-ink transition-colors hover:bg-ink hover:text-on-ink"
                  >
                    Save
                  </button>
                </form>
                {viewHref(c) && (
                  <Link
                    href={viewHref(c)!}
                    className="flex h-10 items-center border border-line-strong px-3 font-mono text-[11px] uppercase tracking-[0.1em] text-ink transition-colors hover:bg-ink hover:text-on-ink"
                  >
                    View ↗
                  </Link>
                )}
                <form action={deleteCategoryAction.bind(null, c.id)}>
                  <button
                    type="submit"
                    className="h-10 border border-dashed border-line-strong px-3 font-mono text-[11px] uppercase tracking-[0.1em] text-mute transition-colors hover:border-[color:var(--danger-fg)] hover:text-[color:var(--danger-fg)]"
                  >
                    Delete
                  </button>
                </form>
              </div>
            ))}
          </div>
        </Panel>
      </div>
    </>
  );
}
