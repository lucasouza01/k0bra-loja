"use client";

import { useActionState, useState } from "react";
import { JerseyGraphic } from "@/components/ui/JerseyGraphic";
import { ImageGalleryField } from "./ImageGalleryField";
import { PRODUCT_STATUSES, SIZES, type Jersey, type Pattern } from "@/data/catalog";
import type { ProductFormState } from "@/app/[locale]/(admin)/admin/(dash)/products/actions";

const PATTERNS: Pattern[] = ["plain", "stripes", "hoops", "sash", "halves"];
const FALLBACK_CATEGORIES = [
  { slug: "club", label: "club" },
  { slug: "national", label: "national" },
  { slug: "retro", label: "retro" },
];

type Action = (prev: ProductFormState, formData: FormData) => Promise<ProductFormState>;

/** Default value for a per-size stock input. */
function defaultSizeStock(product: Jersey | undefined, size: string): number {
  if (!product) return 10; // new product
  if (product.stockBySize && typeof product.stockBySize[size] === "number") {
    return product.stockBySize[size];
  }
  // Legacy product without per-size data: spread the total over available sizes.
  if (!product.sizes.includes(size)) return 0;
  return Math.floor((product.stock ?? 0) / Math.max(1, product.sizes.length));
}

const field = "h-11 border border-line-strong bg-card px-3 text-sm text-ink focus:outline-none focus-visible:outline-2 focus-visible:outline-ink";
const label = "flex flex-col gap-1.5 font-mono text-[11px] uppercase tracking-[0.12em] text-mute";

export function ProductForm({
  action,
  product,
  submitLabel,
  categories,
}: {
  action: Action;
  product?: Jersey;
  submitLabel: string;
  categories?: { slug: string; label: string }[];
}) {
  const cats = categories && categories.length ? categories : FALLBACK_CATEGORIES;
  const [state, formAction, pending] = useActionState<ProductFormState, FormData>(action, { error: null });

  const cw = product?.colorway;
  const [primary, setPrimary] = useState(cw?.primary ?? "#15402b");
  const [secondary, setSecondary] = useState(cw?.secondary ?? "#e8c558");
  const [numberColor, setNumberColor] = useState(cw?.numberColor ?? "#f6f5f1");
  const [number, setNumber] = useState(cw?.number ?? "10");
  const [pattern, setPattern] = useState<Pattern>(cw?.pattern ?? "plain");

  return (
    <form id="product-form" action={formAction} className="grid gap-10 lg:grid-cols-[1fr_320px]">
      {state.saved && !pending && (
        <div
          role="status"
          className="flex items-center gap-2 border border-line-strong bg-ink px-4 py-3 font-mono text-[11px] uppercase tracking-[0.12em] text-on-ink lg:col-span-2"
        >
          ✓ Changes saved
        </div>
      )}
      <div className="grid gap-5 sm:grid-cols-2">
        <label className={`${label} sm:col-span-2`}>Title
          <input name="title" defaultValue={product?.title} required className={field} />
        </label>
        <label className={label}>Slug (URL)
          <input name="slug" defaultValue={product?.slug} required placeholder="team-home-2526" className={field} />
        </label>
        <label className={label}>Team / Nation
          <input name="team" defaultValue={product?.team} required className={field} />
        </label>
        <label className={label}>Category
          <select name="category" defaultValue={product?.category ?? cats[0]?.slug ?? "club"} className={field}>
            {cats.map((c) => <option key={c.slug} value={c.slug}>{c.label}</option>)}
          </select>
        </label>
        <label className={label}>Season
          <input name="season" defaultValue={product?.season} required placeholder="25/26" className={field} />
        </label>
        <label className={label}>Price (EUR)
          <input name="priceEur" type="number" min="0" defaultValue={product?.priceEur ?? 90} required className={field} />
        </label>
        <label className={label}>Sale price (EUR) — optional
          <input
            name="salePriceEur"
            type="number"
            min="0"
            defaultValue={product?.salePriceEur ?? ""}
            placeholder="e.g. 45 (blank = no sale)"
            className={field}
          />
        </label>
        <label className={label}>Cost price (EUR) — optional
          <input
            name="costEur"
            type="number"
            min="0"
            defaultValue={product?.costEur ?? ""}
            placeholder="for margin reporting"
            className={field}
          />
        </label>
        <label className={label}>SKU — optional
          <input name="sku" defaultValue={product?.sku ?? ""} placeholder="e.g. K0-CLB-001" className={field} />
        </label>
        <label className={label}>Status
          <select name="status" defaultValue={product?.status ?? "active"} className={field}>
            {PRODUCT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
        <label className={label}>Collection (club / nation)
          <input name="collection" defaultValue={product?.collection ?? ""} placeholder="e.g. AC Milan" className={field} />
        </label>
        <label className={label}>League
          <input name="league" defaultValue={product?.league ?? ""} placeholder="e.g. Serie A" className={field} />
        </label>

        <fieldset className="sm:col-span-2">
          <legend className="font-mono text-[11px] uppercase tracking-[0.12em] text-mute">Also appears in (extra categories)</legend>
          <p className="mt-1 text-[12px] text-faint">
            A product can belong to several categories (e.g. Retro <em>and</em> Nations). The primary one is set above; tick any extras here.
          </p>
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
            {cats.map((c) => (
              <label key={c.slug} className="inline-flex items-center gap-2 text-sm text-ink">
                <input
                  type="checkbox"
                  name="categories"
                  value={c.slug}
                  defaultChecked={product?.categories?.includes(c.slug) ?? false}
                  className="accent-ink"
                />
                {c.label}
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="sm:col-span-2">
          <legend className="font-mono text-[11px] uppercase tracking-[0.12em] text-mute">Stock per size</legend>
          <p className="mt-1 text-[12px] text-faint">The total stock is the sum of these. M and XL are counted separately.</p>
          <div className="mt-3 flex flex-wrap gap-3">
            {SIZES.map((s) => (
              <label key={s} className="flex w-20 flex-col gap-1 font-mono text-[11px] uppercase tracking-[0.1em] text-mute">
                {s}
                <input
                  name={`stock_${s}`}
                  type="number"
                  min="0"
                  defaultValue={defaultSizeStock(product, s)}
                  className={field}
                />
              </label>
            ))}
          </div>
        </fieldset>

        <label className={`${label} flex-row items-center gap-2`}>
          <input name="isNew" type="checkbox" defaultChecked={product?.isNew ?? false} className="accent-ink" /> New arrival
        </label>
        <label className={`${label} sm:col-span-2`}>Description
          <textarea name="description" defaultValue={product?.description} rows={3} className="border border-line-strong bg-card px-3 py-2 text-sm text-ink focus:outline-none focus-visible:outline-2 focus-visible:outline-ink" />
        </label>

        <fieldset className="sm:col-span-2">
          <legend className="font-mono text-[11px] uppercase tracking-[0.12em] text-mute">Available sizes</legend>
          <div className="mt-2 flex flex-wrap gap-3">
            {SIZES.map((s) => (
              <label key={s} className="inline-flex items-center gap-2 text-sm text-ink">
                <input type="checkbox" name="sizes" value={s} defaultChecked={product ? product.sizes.includes(s) : true} className="accent-ink" /> {s}
              </label>
            ))}
          </div>
        </fieldset>
      </div>

      {/* Images + colourway preview (beside the text fields) */}
      <div>
        <div className={label}>
          Product images (front, back, detail…)
          <ImageGalleryField
            name="images"
            defaultValue={
              product?.images && product.images.length
                ? product.images
                : product?.imageUrl
                  ? [product.imageUrl]
                  : []
            }
          />
        </div>

        <p className="mb-2 mt-8 font-mono text-[11px] uppercase tracking-[0.12em] text-mute">
          Fallback graphic (used when there are no photos)
        </p>
        <div className="flex aspect-[4/5] items-center justify-center border border-line bg-cloud">
          <JerseyGraphic colorway={{ primary, secondary, number, numberColor, pattern }} seed="preview" className="h-[86%] w-[86%]" />
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <label className={label}>Primary
            <input name="primary" type="color" value={primary} onChange={(e) => setPrimary(e.target.value)} className="h-10 w-full border border-line-strong bg-card" />
          </label>
          <label className={label}>Secondary
            <input name="secondary" type="color" value={secondary} onChange={(e) => setSecondary(e.target.value)} className="h-10 w-full border border-line-strong bg-card" />
          </label>
          <label className={label}>Number colour
            <input name="numberColor" type="color" value={numberColor} onChange={(e) => setNumberColor(e.target.value)} className="h-10 w-full border border-line-strong bg-card" />
          </label>
          <label className={label}>Number
            <input name="number" value={number} onChange={(e) => setNumber(e.target.value)} className={field} />
          </label>
          <label className={`${label} col-span-2`}>Pattern
            <select name="pattern" value={pattern} onChange={(e) => setPattern(e.target.value as Pattern)} className={field}>
              {PATTERNS.map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
          </label>
        </div>
      </div>

      <div className="lg:col-span-2">
        {state.error && <p className="mb-4 font-mono text-[11px] uppercase tracking-[0.1em] text-[#b4231f]">{state.error}</p>}
        <div className="flex items-center gap-4">
          <button type="submit" disabled={pending} className="flex h-12 items-center justify-center bg-ink px-8 font-mono text-xs uppercase tracking-[0.16em] text-on-ink transition-colors hover:bg-ink-2 disabled:opacity-50">
            {pending ? "Saving…" : submitLabel}
          </button>
          {state.saved && !pending && (
            <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink">Saved ✓</span>
          )}
        </div>
      </div>
    </form>
  );
}
