import Link from "next/link";
import { JerseyGraphic } from "@/components/ui/JerseyGraphic";
import { formatPrice } from "@/data/catalog";
import { getAllProducts } from "@/lib/products";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin — Products" };

export default async function AdminProductsPage() {
  const products = await getAllProducts();

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="display text-3xl text-ink">
          Products <span className="font-mono text-sm text-mute">({products.length})</span>
        </h1>
        <Link
          href="/admin/products/new"
          className="inline-flex h-11 items-center bg-ink px-5 font-mono text-xs uppercase tracking-[0.14em] text-on-ink transition-colors hover:bg-ink-2"
        >
          + New product
        </Link>
      </div>

      <div className="mt-8 overflow-x-auto border border-line">
        <table className="w-full min-w-[720px] text-sm">
          <thead>
            <tr className="border-b border-line bg-cloud text-left font-mono text-[11px] uppercase tracking-[0.1em] text-mute">
              <th className="px-4 py-3 font-medium">Product</th>
              <th className="px-4 py-3 font-medium">Category</th>
              <th className="px-4 py-3 font-medium">Kit</th>
              <th className="px-4 py-3 font-medium">Season</th>
              <th className="px-4 py-3 font-medium">Price</th>
              <th className="px-4 py-3 font-medium">Stock</th>
              <th className="px-4 py-3 font-medium"></th>
            </tr>
          </thead>
          <tbody>
            {products.map((p) => (
              <tr key={p.id} className="border-b border-line last:border-0">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    <span className="h-12 w-10 shrink-0 border border-line bg-cloud">
                      <JerseyGraphic colorway={p.colorway} seed={`adm-${p.id}`} className="h-full w-full p-1" />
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
                <td className="px-4 py-3 font-mono text-ink">{formatPrice(p.priceEur)}</td>
                <td className="px-4 py-3">
                  <span className={p.stock <= 12 ? "font-mono font-semibold text-[#b4231f]" : "font-mono text-ink"}>{p.stock}</span>
                </td>
                <td className="px-4 py-3 text-right">
                  <Link href={`/admin/products/${p.id}`} className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink underline underline-offset-4 hover:text-mute">
                    Edit
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
