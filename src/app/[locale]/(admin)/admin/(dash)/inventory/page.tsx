import Link from "next/link";
import { getAllProducts } from "@/lib/products";
import { moduleBySlug } from "@/lib/admin-nav";
import { cn } from "@/lib/cn";
import { PageHeader, StatTile } from "../_components/ui";
import { updateStockPriceAction } from "./actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin — Inventory" };

const LOW = 12;

function level(stock: number): { label: string; cls: string } {
  if (stock <= 0) return { label: "Out of stock", cls: "bg-[color:var(--danger-bg)] text-[color:var(--danger-fg)]" };
  if (stock <= LOW) return { label: "Low", cls: "bg-[color:var(--warning-bg)] text-[color:var(--warning-fg)]" };
  return { label: "In stock", cls: "bg-[color:var(--success-bg)] text-[color:var(--success-fg)]" };
}

const input =
  "h-9 w-20 rounded-md border border-line bg-paper px-2 text-sm text-ink focus:border-[var(--accent)] focus:bg-card focus:outline-none";

export default async function InventoryPage() {
  const products = await getAllProducts();
  const mod = moduleBySlug("inventory")!;
  const totalUnits = products.reduce((s, p) => s + p.stock, 0);
  const low = products.filter((p) => p.stock > 0 && p.stock <= LOW).length;
  const out = products.filter((p) => p.stock <= 0).length;

  const sorted = [...products].sort((a, b) => a.stock - b.stock);

  return (
    <>
      <PageHeader module={mod} />

      <div className="mb-8 grid gap-4 sm:grid-cols-4">
        <StatTile label="Total units" value={totalUnits} />
        <StatTile label="Products" value={products.length} />
        <StatTile label="Low stock" value={low} sub={`≤ ${LOW} units`} />
        <StatTile label="Out of stock" value={out} />
      </div>

      <p className="mb-5 text-[12px] leading-relaxed text-faint">
        Change stock or price directly here and press <span className="font-mono text-ink">Save</span>. Setting stock to{" "}
        <span className="font-mono text-ink">0</span> marks the product out of stock on the storefront.
      </p>

      <div className="overflow-hidden rounded-xl border border-line bg-card admin-shadow">
        {/* header row */}
        <div className="hidden grid-cols-[1fr_110px_110px_130px_90px] gap-3 border-b border-line bg-cloud/50 px-4 py-2.5 font-mono text-[10px] uppercase tracking-[0.12em] text-faint md:grid">
          <span>Product</span>
          <span>Stock</span>
          <span>Price €</span>
          <span>Status</span>
          <span className="text-right">Save</span>
        </div>

        <ul className="divide-y divide-line">
          {sorted.map((p) => {
            const lv = level(p.stock);
            return (
              <li key={p.id}>
                <form
                  action={updateStockPriceAction.bind(null, p.id)}
                  className="grid grid-cols-2 items-center gap-3 px-4 py-3 md:grid-cols-[1fr_110px_110px_130px_90px]"
                >
                  <div className="col-span-2 min-w-0 md:col-span-1">
                    <Link href={`/admin/products/${p.id}`} className="block truncate text-sm text-ink hover:text-[color:var(--accent)]">
                      {p.title}
                    </Link>
                    <span className="block font-mono text-[11px] text-faint">{p.category}</span>
                  </div>
                  <label className="flex flex-col gap-0.5">
                    <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-faint md:hidden">Stock</span>
                    <input name="stock" type="number" min="0" defaultValue={p.stock} className={input} />
                  </label>
                  <label className="flex flex-col gap-0.5">
                    <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-faint md:hidden">Price €</span>
                    <input name="priceEur" type="number" min="1" defaultValue={p.priceEur} className={input} />
                  </label>
                  <span className={cn("inline-flex w-fit items-center rounded-full px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.08em]", lv.cls)}>
                    {lv.label}
                  </span>
                  <div className="col-span-2 md:col-span-1 md:text-right">
                    <button
                      type="submit"
                      className="h-9 rounded-md bg-ink px-4 font-mono text-[11px] uppercase tracking-[0.1em] text-on-ink transition-colors hover:bg-ink-2"
                    >
                      Save
                    </button>
                  </div>
                </form>
              </li>
            );
          })}
        </ul>
      </div>
    </>
  );
}
