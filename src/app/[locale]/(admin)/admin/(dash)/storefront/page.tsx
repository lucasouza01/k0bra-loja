import Link from "next/link";
import { moduleBySlug } from "@/lib/admin-nav";
import { listCategories } from "@/lib/categories";
import { getSettings } from "@/lib/settings";
import { ImageField } from "@/components/admin/ImageField";
import { PageHeader, Panel } from "../_components/ui";
import { updateMediaAction } from "./actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin — Storefront" };

export default async function StorefrontPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string }>;
}) {
  const mod = moduleBySlug("storefront")!;
  const { ok } = await searchParams;
  const [categories, settings] = await Promise.all([listCategories(), getSettings()]);

  return (
    <>
      <PageHeader module={mod} />

      {ok === "media" && <p className="mb-5 font-mono text-[12px] text-ink">Saved ✓</p>}

      {/* Photos / hero image */}
      <Panel title="Photos — hero & store images">
        <p className="mb-4 text-[12px] leading-relaxed text-faint">
          Set the big image shown in the homepage hero. Paste a URL or upload a file. Leave it empty to use the default
          generated artwork. Product and collection photos are managed on each product / category.
        </p>
        <form action={updateMediaAction} className="max-w-md">
          <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-mute">Hero image — desktop</span>
          <div className="mt-2">
            <ImageField name="heroImageUrl" defaultValue={settings.heroImageUrl ?? ""} />
          </div>
          <span className="mt-6 block font-mono text-[11px] uppercase tracking-[0.12em] text-mute">
            Hero image — mobile <span className="text-faint">(optional; falls back to desktop)</span>
          </span>
          <div className="mt-2">
            <ImageField name="heroImageMobileUrl" defaultValue={settings.heroImageMobileUrl ?? ""} />
          </div>
          <label className="mt-6 block">
            <span className="block font-mono text-[11px] uppercase tracking-[0.12em] text-mute">
              Hero badge <span className="text-faint">(optional promo pill, e.g. “15% off new season”)</span>
            </span>
            <input
              name="heroBadge"
              defaultValue={settings.heroBadge ?? ""}
              maxLength={40}
              placeholder="Leave empty for no badge"
              className="mt-2 h-11 w-full border border-line-strong bg-card px-3 text-sm text-ink focus:outline-none focus-visible:outline-2 focus-visible:outline-ink"
            />
          </label>
          <button
            type="submit"
            className="mt-4 inline-flex h-10 items-center bg-ink px-5 font-mono text-[11px] uppercase tracking-[0.1em] text-on-ink transition-colors hover:opacity-90"
          >
            Save hero image
          </button>
        </form>
      </Panel>

      <div className="mt-6">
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
      </div>

      <div className="mt-8 border border-dashed border-line-strong bg-cloud p-5">
        <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-ink">More content editing — planned</p>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-mute">
          Editing banners, featured products, navigation and footer text from here (with a preview before publishing)
          is the next step. Brand lines stay fixed in English per the brand guide.
        </p>
      </div>
    </>
  );
}
