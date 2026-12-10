import Link from "next/link";
import { notFound } from "next/navigation";
import { JerseyGraphic } from "@/components/ui/JerseyGraphic";
import { formatPrice, formatCents, orderTotalEur, type Colorway } from "@/data/catalog";
import { getOrder } from "@/lib/orders";
import { setStatusAction, saveOrderMetaAction, saveOrderCustomerAction } from "../actions";
import { ORDER_STATUSES, OrderStatusTag } from "../../_components/order-status";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin — Order" };

export default async function OrderDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ customer?: string }>;
}) {
  const { id } = await params;
  const { customer } = await searchParams;
  const order = await getOrder(id);
  if (!order) notFound();

  const update = setStatusAction.bind(null, id);

  return (
    <>
      <Link href="/admin/orders" className="font-mono text-[11px] uppercase tracking-[0.12em] text-mute hover:text-ink">
        ← Orders
      </Link>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <h1 className="display text-3xl text-ink">{order.orderNumber}</h1>
        <OrderStatusTag status={order.status} />
      </div>
      <p className="mt-2 font-mono text-[11px] uppercase tracking-[0.12em] text-faint">
        {new Date(order.createdAt).toISOString().slice(0, 16).replace("T", " ")} · unpaid
      </p>

      <div className="mt-8 grid gap-10 lg:grid-cols-[1.4fr_1fr]">
        <div>
          <h2 className="font-mono text-xs uppercase tracking-[0.14em] text-ink">Items</h2>
          <ul className="mt-4 divide-y divide-line border-y border-line">
            {order.items.map((i) => (
              <li key={i.id} className="flex items-center gap-3 py-4">
                <span className="h-14 w-12 shrink-0 border border-line bg-cloud">
                  <JerseyGraphic colorway={i.colorway as unknown as Colorway} seed={`ord-${i.id}`} className="h-full w-full p-1" />
                </span>
                <span className="flex-1">
                  <span className="block text-sm font-semibold text-ink">{i.team}</span>
                  <span className="block font-mono text-[11px] uppercase tracking-[0.1em] text-faint">
                    {i.kit} · {i.season} · {i.size} · {i.patch} · ×{i.quantity}
                  </span>
                  {(i.nameOnShirt || i.numberOnShirt) && (
                    <span className="mt-0.5 block font-mono text-[11px] uppercase tracking-[0.1em] text-ink">
                      Print: {[i.nameOnShirt, i.numberOnShirt].filter(Boolean).join(" ")}
                    </span>
                  )}
                </span>
                <span className="font-mono text-sm text-ink">{formatPrice(i.priceEur * i.quantity)}</span>
              </li>
            ))}
          </ul>
          <div className="mt-4 space-y-2 border-b border-line pb-4">
            <div className="flex justify-between text-sm">
              <span className="text-mute">Subtotal</span>
              <span className="font-mono text-ink">{formatPrice(order.subtotalEur)}</span>
            </div>
            {order.discountEur > 0 && (
              <div className="flex justify-between text-sm">
                <span className="text-ink">
                  Discount{order.discountCode ? ` (${order.discountCode})` : ""}
                </span>
                <span className="font-mono text-ink">−{formatPrice(order.discountEur)}</span>
              </div>
            )}
            <div className="flex justify-between text-sm">
              <span className="text-mute">Shipping</span>
              <span className="font-mono text-ink">{order.shippingEur > 0 ? formatCents(order.shippingEur) : "Free"}</span>
            </div>
            <div className="flex justify-between pt-1 text-base">
              <span className="font-semibold text-ink">Total</span>
              <span className="font-mono text-ink">{formatPrice(orderTotalEur(order))}</span>
            </div>
          </div>
        </div>

        <div className="space-y-8">
          <div>
            <h2 className="font-mono text-xs uppercase tracking-[0.14em] text-ink">Status</h2>
            <form action={update} className="mt-4 flex items-center gap-3">
              <select name="status" defaultValue={order.status} className="h-11 border border-line-strong bg-card px-3 text-sm text-ink focus:outline-none focus-visible:outline-2 focus-visible:outline-ink">
                {ORDER_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
              <button type="submit" className="h-11 bg-ink px-5 font-mono text-[11px] uppercase tracking-[0.14em] text-on-ink transition-colors hover:bg-ink-2">
                Update
              </button>
            </form>
          </div>

          <div>
            <h2 className="font-mono text-xs uppercase tracking-[0.14em] text-ink">Fulfilment</h2>
            <form action={saveOrderMetaAction.bind(null, order.id)} className="mt-4 flex flex-col gap-3">
              <label className="flex flex-col gap-1">
                <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-mute">Carrier</span>
                <input name="carrier" defaultValue={order.carrier ?? ""} placeholder="e.g. courier name" className="h-11 border border-line-strong bg-card px-3 text-sm text-ink focus:outline-none focus-visible:outline-2 focus-visible:outline-ink" />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-mute">Tracking code</span>
                <input name="trackingCode" defaultValue={order.trackingCode ?? ""} placeholder="internal reference" className="h-11 border border-line-strong bg-card px-3 font-mono text-sm text-ink focus:outline-none focus-visible:outline-2 focus-visible:outline-ink" />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-mute">Internal notes</span>
                <textarea name="notes" defaultValue={order.notes ?? ""} rows={3} className="border border-line-strong bg-card px-3 py-2 text-sm text-ink focus:outline-none focus-visible:outline-2 focus-visible:outline-ink" />
              </label>
              <button type="submit" className="h-11 w-fit border border-line-strong px-5 font-mono text-[11px] uppercase tracking-[0.12em] text-ink transition-colors hover:bg-ink hover:text-on-ink">
                Save fulfilment
              </button>
              <p className="text-[11px] leading-relaxed text-faint">
                A tracking code here is an internal reference — it does not contact a carrier or notify the customer
                (no shipping integration).
              </p>
            </form>
          </div>

          <div>
            <h2 className="font-mono text-xs uppercase tracking-[0.14em] text-ink">Customer</h2>
            {customer === "saved" && (
              <p className="mt-3 border border-line bg-cloud px-3 py-2 font-mono text-[11px] uppercase tracking-[0.12em] text-ink">
                Customer details saved.
              </p>
            )}
            {customer === "missing" && (
              <p className="mt-3 border border-line-strong px-3 py-2 font-mono text-[11px] uppercase tracking-[0.12em] text-ink">
                Not saved — all fields are required.
              </p>
            )}
            <form action={saveOrderCustomerAction.bind(null, order.id)} className="mt-4 flex flex-col gap-3">
              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col gap-1">
                  <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-mute">First name</span>
                  <input name="firstName" defaultValue={order.firstName} className="h-11 border border-line-strong bg-card px-3 text-sm text-ink focus:outline-none focus-visible:outline-2 focus-visible:outline-ink" />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-mute">Last name</span>
                  <input name="lastName" defaultValue={order.lastName} className="h-11 border border-line-strong bg-card px-3 text-sm text-ink focus:outline-none focus-visible:outline-2 focus-visible:outline-ink" />
                </label>
              </div>
              <label className="flex flex-col gap-1">
                <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-mute">Email</span>
                <input name="email" type="email" defaultValue={order.email} className="h-11 border border-line-strong bg-card px-3 text-sm text-ink focus:outline-none focus-visible:outline-2 focus-visible:outline-ink" />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-mute">Address</span>
                <input name="address" defaultValue={order.address} className="h-11 border border-line-strong bg-card px-3 text-sm text-ink focus:outline-none focus-visible:outline-2 focus-visible:outline-ink" />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col gap-1">
                  <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-mute">Postal code</span>
                  <input name="postal" defaultValue={order.postal} className="h-11 border border-line-strong bg-card px-3 text-sm text-ink focus:outline-none focus-visible:outline-2 focus-visible:outline-ink" />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-mute">City</span>
                  <input name="city" defaultValue={order.city} className="h-11 border border-line-strong bg-card px-3 text-sm text-ink focus:outline-none focus-visible:outline-2 focus-visible:outline-ink" />
                </label>
              </div>
              <label className="flex flex-col gap-1">
                <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-mute">Country</span>
                <input name="country" defaultValue={order.country} className="h-11 border border-line-strong bg-card px-3 text-sm text-ink focus:outline-none focus-visible:outline-2 focus-visible:outline-ink" />
              </label>
              <button type="submit" className="h-11 w-fit border border-line-strong px-5 font-mono text-[11px] uppercase tracking-[0.12em] text-ink transition-colors hover:bg-ink hover:text-on-ink">
                Save customer
              </button>
              <p className="pt-1 font-mono text-[11px] uppercase tracking-[0.1em] text-faint">Delivery: {order.deliveryMethod}</p>
              {order.phone && <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-faint">Phone: {order.phone}</p>}
            </form>
          </div>
        </div>
      </div>
    </>
  );
}
