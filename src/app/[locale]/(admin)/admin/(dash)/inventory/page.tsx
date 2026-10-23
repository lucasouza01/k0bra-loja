import Link from "next/link";
import { getAllProducts } from "@/lib/products";
import { moduleBySlug } from "@/lib/admin-nav";
import { cn } from "@/lib/cn";
import { PageHeader, StatTile } from "../_components/ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin — Inventory" };

const LOW = 12;

function level(stock: number): { label: string; cls: string } {
  if (stock <= 0) return { label: "Out", cls: "bg-ink text-on-ink" };
  if (stock <= LOW) return { label: "Low", cls: "border border-line-strong text-ink" };
  return { label: "OK", cls: "border border-line text-mute" };
}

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

      <div className="mb-6 border border-dashed border-line-strong bg-cloud p-4">
        <p className="text-sm leading-relaxed text-mute">
          Stock is currently tracked per product. <span className="text-ink">Per-size and per-patch variant stock</span>{" "}
          (e.g. separate counts for M vs XL) is the next step — it needs a variant table. Edit a product&apos;s total
          stock from its page for now.
        </p>
      </div>

      <div className="overflow-x-auto border border-line bg-card">
        <table className="w-full min-w-[720px] text-sm">
          <thead>
            <tr className="border-b border-line text-left font-mono text-[10px] uppercase tracking-[0.12em] text-faint">
              <th className="px-4 py-3 font-normal">Product</th>
              <th className="px-4 py-3 font-normal">Category</th>
              <th className="px-4 py-3 font-normal">Sizes</th>
              <th className="px-4 py-3 font-normal text-right">Stock</th>
              <th className="px-4 py-3 font-normal">Status</th>
              <th className="px-4 py-3 font-normal text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {sorted.map((p) => {
              const lv = level(p.stock);
              return (
                <tr key={p.id} className="transition-colors hover:bg-cloud/40">
                  <td className="px-4 py-3">
                    <span className="block text-ink">{p.title}</span>
                    <span className="block font-mono text-[11px] text-faint">{p.team}</span>
                  </td>
                  <td className="px-4 py-3 text-mute">{p.category}</td>
                  <td className="px-4 py-3 font-mono text-[11px] text-mute">
                    {p.stockBySize
                      ? p.sizes
                          .map((s) => `${s}:${p.stockBySize?.[s] ?? 0}`)
                          .join("  ")
                      : p.sizes.join(" · ")}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-ink">{p.stock}</td>
                  <td className="px-4 py-3">
                    <span className={cn("inline-block px-2 py-1 font-mono text-[10px] uppercase tracking-[0.1em]", lv.cls)}>
                      {lv.label}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Link
                      href={`/admin/products/${p.id}`}
                      className="font-mono text-[11px] uppercase tracking-[0.1em] text-mute hover:text-ink"
                    >
                      Edit →
                    </Link>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
