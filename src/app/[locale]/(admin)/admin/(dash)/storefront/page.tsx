import { moduleBySlug } from "@/lib/admin-nav";
import { listCategories, countProductsInCategory } from "@/lib/categories";
import { PageHeader, Panel } from "../_components/ui";
import { createCategoryAction, updateCategoryAction, deleteCategoryAction } from "./categories-actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin — Storefront" };

const field =
  "h-10 border border-line-strong bg-card px-2 text-sm text-ink focus:outline-none focus-visible:outline-2 focus-visible:outline-ink";

const ERR: Record<string, string> = {
  invalid: "Label is required.",
  slug: "That slug already exists.",
  save: "Could not save the category.",
};

export default async function StorefrontPage({
  searchParams,
}: {
  searchParams: Promise<{ err?: string }>;
}) {
  const mod = moduleBySlug("storefront")!;
  const { err } = await searchParams;
  const categories = await listCategories();
  const counts = await Promise.all(categories.map((c) => countProductsInCategory(c.slug)));

  return (
    <>
      <PageHeader module={mod} />

      {err && <p className="mb-5 font-mono text-[12px] text-[#b4231f]">{ERR[err] ?? "Something went wrong."}</p>}

      <Panel title="Categories">
        <p className="mb-5 text-[12px] leading-relaxed text-faint">
          Categories group the catalog. The <span className="font-mono text-ink">slug</span> is the value stored on each
          product and used in links. The three built-in storefront routes (Clubs, National Teams, Retro) map to the
          <span className="font-mono text-ink"> club / national / retro</span> slugs.
        </p>

        <div className="space-y-3">
          {categories.map((c, i) => (
            <div key={c.id} className="flex flex-wrap items-end gap-2 border border-line p-3">
              <form action={updateCategoryAction.bind(null, c.id)} className="flex flex-1 flex-wrap items-end gap-2">
                <label className="flex flex-col gap-1">
                  <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-faint">Label</span>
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
                <label className="flex items-center gap-1.5 pb-2 font-mono text-[11px] text-ink">
                  <input name="active" type="checkbox" defaultChecked={c.active} className="accent-ink" /> Active
                </label>
                <span className="pb-2 font-mono text-[11px] text-faint">{counts[i]} products</span>
                <button
                  type="submit"
                  className="h-10 border border-line-strong px-3 font-mono text-[11px] uppercase tracking-[0.1em] text-ink transition-colors hover:bg-ink hover:text-on-ink"
                >
                  Save
                </button>
              </form>
              <form action={deleteCategoryAction.bind(null, c.id)}>
                <button
                  type="submit"
                  className="h-10 border border-dashed border-line-strong px-3 font-mono text-[11px] uppercase tracking-[0.1em] text-mute transition-colors hover:border-[#b4231f] hover:text-[#b4231f]"
                >
                  Delete
                </button>
              </form>
            </div>
          ))}
        </div>

        <form action={createCategoryAction} className="mt-5 flex flex-wrap items-end gap-2 border-t border-line pt-5">
          <label className="flex flex-col gap-1">
            <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-faint">New label</span>
            <input name="label" placeholder="Women's" className={`${field} w-40`} />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-faint">Slug (optional)</span>
            <input name="slug" placeholder="womens" className={`${field} w-32 font-mono`} />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-faint">Order</span>
            <input name="order" type="number" defaultValue={categories.length + 1} className={`${field} w-16`} />
          </label>
          <label className="flex items-center gap-1.5 pb-2 font-mono text-[11px] text-ink">
            <input name="active" type="checkbox" defaultChecked className="accent-ink" /> Active
          </label>
          <button
            type="submit"
            className="h-10 bg-ink px-4 font-mono text-[11px] uppercase tracking-[0.1em] text-on-ink transition-colors hover:opacity-90"
          >
            + Add category
          </button>
        </form>
      </Panel>

      <div className="mt-8 border border-dashed border-line-strong bg-cloud p-5">
        <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-ink">Content editing — planned</p>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-mute">
          Editing the hero, banners, featured products, collections, navigation and footer text from here (with a
          preview before publishing) is the next step. Brand lines stay fixed in English per the brand guide.
        </p>
      </div>
    </>
  );
}
