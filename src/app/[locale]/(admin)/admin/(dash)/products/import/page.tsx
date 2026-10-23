import Link from "next/link";
import { ProductImportForm } from "@/components/admin/ProductImportForm";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin — Import products" };

export default function ImportProductsPage() {
  return (
    <>
      <Link href="/admin/products" className="font-mono text-[11px] uppercase tracking-[0.12em] text-mute hover:text-ink">
        ← Products
      </Link>
      <h1 className="display mt-3 text-3xl text-ink">Import products</h1>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-mute">
        Upload or paste a CSV. Rows are matched by <span className="font-mono text-ink">slug</span> — an existing slug
        is updated, a new one is created. Columns can be in any order. A{" "}
        <span className="text-ink">Shopify product export</span> is detected automatically and converted (variants →
        sizes/stock, images, price/compare-at → sale, status).
      </p>

      <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_320px]">
        <div className="border border-line bg-card p-6">
          <ProductImportForm />
        </div>

        <aside className="border border-line bg-card p-6">
          <h2 className="font-mono text-[12px] uppercase tracking-[0.14em] text-ink">Columns</h2>
          <ul className="mt-3 space-y-1 font-mono text-[11px] text-mute">
            {[
              "slug *", "title *", "team *", "season *", "category", "kit",
              "priceEur", "stock", "isNew", "sizes (S|M|L)", "primary", "secondary",
              "number", "numberColor", "pattern", "description",
            ].map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
          <p className="mt-4 text-[12px] leading-relaxed text-faint">
            * required. Images are optional (URL or uploaded); without them the artwork is generated from the
            colourway columns.
          </p>
          <p className="mt-3 border-t border-line pt-3 text-[12px] leading-relaxed text-faint">
            <span className="font-mono text-ink">Shopify:</span> export your products from Shopify (Products → Export →
            CSV) and drop that file here as-is — it&apos;s recognised and mapped automatically. Season and kit aren&apos;t
            in Shopify exports, so set those after importing.
          </p>
          {/* Download endpoint — a real <a> is required (Link would client-navigate). */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a
            href="/api/admin/products/export"
            className="mt-5 inline-flex h-10 items-center border border-line-strong px-4 font-mono text-[11px] uppercase tracking-[0.12em] text-ink transition-colors hover:bg-ink hover:text-on-ink"
          >
            Download current as CSV
          </a>
          <p className="mt-2 text-[11px] text-faint">Use an export as your template.</p>
        </aside>
      </div>
    </>
  );
}
