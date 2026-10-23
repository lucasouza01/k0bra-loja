import Link from "next/link";
import { moduleBySlug } from "@/lib/admin-nav";
import { listCategories } from "@/lib/categories";
import { PageHeader, Panel } from "../_components/ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin — Storefront" };

export default async function StorefrontPage() {
  const mod = moduleBySlug("storefront")!;
  const categories = await listCategories();

  return (
    <>
      <PageHeader module={mod} />

      <Panel
        title="Categories"
        right={
          <Link href="/admin/categories" className="font-mono text-[11px] uppercase tracking-[0.1em] text-mute hover:text-ink">
            Manage →
          </Link>
        }
      >
        <p className="mb-4 text-[12px] leading-relaxed text-faint">
          {categories.length} categories. Create, rename, reorder or remove them in the Categories module.
        </p>
        <ul className="flex flex-wrap gap-2">
          {categories.map((c) => (
            <li
              key={c.id}
              className="border border-line px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.1em] text-ink"
            >
              {c.label}
              {!c.active && <span className="ml-2 text-faint">(hidden)</span>}
            </li>
          ))}
        </ul>
        <Link
          href="/admin/categories"
          className="mt-5 inline-flex h-10 items-center bg-ink px-5 font-mono text-[11px] uppercase tracking-[0.1em] text-on-ink transition-colors hover:opacity-90"
        >
          Manage categories
        </Link>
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
