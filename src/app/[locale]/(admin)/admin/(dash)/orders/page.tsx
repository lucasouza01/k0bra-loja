import Link from "next/link";
import { formatPrice, orderTotalEur } from "@/data/catalog";
import { listOrders } from "@/lib/orders";
import { prisma } from "@/lib/prisma";
import { cn } from "@/lib/cn";
import { moduleBySlug } from "@/lib/admin-nav";
import { PageHeader } from "../_components/ui";
import { OrderStatusSelect } from "../_components/OrderStatusSelect";
import { generateDemoOrdersAction, clearDemoOrdersAction } from "./actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin — Encomendas" };

/** Quick filters on the paid-orders tab (?f=). */
const FILTERS = [
  { key: "", label: "Todas" },
  { key: "tofulfil", label: "Por enviar", statuses: ["PAID", "PROCESSING"] },
  { key: "shipped", label: "Enviadas", statuses: ["SHIPPED"] },
  { key: "delivered", label: "Entregues", statuses: ["DELIVERED"] },
  { key: "closed", label: "Canceladas / reembolsadas", statuses: ["CANCELLED", "REFUNDED"] },
] as const;

const dateFmt = new Intl.DateTimeFormat("pt-PT", { day: "numeric", month: "short", timeZone: "Europe/Lisbon" });

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; demo?: string; view?: string; f?: string }>;
}) {
  const sp = await searchParams;
  const unpaidView = sp.view === "unpaid";
  // Real (paid) orders and unpaid checkouts are kept apart: an unpaid checkout
  // is not an order — it lives in its own tab and gets payment reminders.
  const [paidOrders, unpaidOrders] = await Promise.all([listOrders("orders"), listOrders("unpaid")]);
  const all = unpaidView ? unpaidOrders : paidOrders;
  const mod = moduleBySlug("orders")!;

  // Payment reminders already sent per unpaid checkout (EmailLog refKey "<order>#<step>").
  const reminderLogs = unpaidView
    ? await prisma.emailLog.findMany({
        where: { kind: "abandoned-checkout", status: { in: ["sent", "skipped"] } },
        select: { refKey: true, status: true, createdAt: true },
        orderBy: { createdAt: "desc" },
      })
    : [];
  const reminders = new Map<string, { sent: number; skipped: number; last: Date }>();
  for (const l of reminderLogs) {
    const key = l.refKey.split("#")[0];
    const cur = reminders.get(key) ?? { sent: 0, skipped: 0, last: l.createdAt };
    if (l.status === "sent") cur.sent++;
    else cur.skipped++;
    reminders.set(key, cur);
  }

  const demoMsg =
    sp.demo === "added"
      ? "Encomendas de demonstração adicionadas."
      : sp.demo === "cleared"
        ? "Encomendas de demonstração removidas."
        : sp.demo === "noproducts"
          ? "Adiciona primeiro alguns produtos."
          : null;
  const q = (sp.q ?? "").trim();
  const query = q.toLowerCase();
  const filter = unpaidView ? undefined : FILTERS.find((x) => x.key === (sp.f ?? ""));
  const statuses: readonly string[] | undefined = filter && "statuses" in filter ? filter.statuses : undefined;
  const scoped = statuses ? all.filter((o) => statuses.includes(o.status)) : all;
  const countFor = (st?: readonly string[]) => (st ? paidOrders.filter((o) => st.includes(o.status)).length : paidOrders.length);
  const orders = query
    ? scoped.filter((o) =>
        [o.orderNumber, o.firstName, o.lastName, `${o.firstName} ${o.lastName}`, o.email, o.country].some((v) =>
          (v ?? "").toLowerCase().includes(query),
        ),
      )
    : scoped;
  const reminderText = (o: (typeof orders)[number]) => {
    if (o.status === "CANCELLED") return "Cancelado";
    const rem = reminders.get(o.orderNumber);
    return rem ? `${rem.sent} de 3 lembretes${rem.skipped ? ` · ${rem.skipped} por enviar (sem email)` : ""}` : "Sem lembretes ainda";
  };

  return (
    <>
      <PageHeader
        module={mod}
        action={
          <div className="flex items-center gap-2">
            <form action={generateDemoOrdersAction}>
              <button
                type="submit"
                className="h-9 rounded-full border border-line px-3.5 font-mono text-[11px] uppercase tracking-[0.1em] text-ink transition-colors hover:bg-cloud"
              >
                + Demo
              </button>
            </form>
            <form action={clearDemoOrdersAction}>
              <button
                type="submit"
                className="h-9 rounded-full border border-dashed border-line-strong px-3.5 font-mono text-[11px] uppercase tracking-[0.1em] text-mute transition-colors hover:border-[color:var(--danger-fg)] hover:text-[color:var(--danger-fg)]"
              >
                Limpar demo
              </button>
            </form>
          </div>
        }
      />

      {demoMsg && <p className="mb-5 font-mono text-[12px] text-ink">{demoMsg}</p>}

      <div className="mb-5 flex gap-1 border-b border-line">
        {[
          { href: "/admin/orders", label: `Encomendas (${paidOrders.length})`, on: !unpaidView },
          { href: "/admin/orders?view=unpaid", label: `Por pagar (${unpaidOrders.filter((o) => o.status === "PENDING").length})`, on: unpaidView },
        ].map((tab) => (
          <Link
            key={tab.href}
            href={tab.href}
            className={cn(
              "-mb-px border-b-2 px-4 py-2.5 font-mono text-[11px] uppercase tracking-[0.12em] transition-colors",
              tab.on ? "border-[var(--accent)] text-ink" : "border-transparent text-mute hover:text-ink",
            )}
          >
            {tab.label}
          </Link>
        ))}
      </div>

      {unpaidView && (
        <p className="mb-5 max-w-3xl text-[12px] leading-relaxed text-faint">
          Checkouts sem pagamento — não contam como encomendas. Cada um recebe até 3 lembretes (~1 h, 24 h, 72 h; o último
          tira os portes). Quando é pago passa sozinho para Encomendas.
        </p>
      )}

      {!unpaidView && (
        <div className="no-scrollbar -mx-1 mb-5 flex gap-2 overflow-x-auto px-1">
          {FILTERS.map((x) => {
            const on = (sp.f ?? "") === x.key;
            const n = countFor("statuses" in x ? x.statuses : undefined);
            return (
              <Link
                key={x.key}
                href={x.key ? `/admin/orders?f=${x.key}` : "/admin/orders"}
                aria-current={on ? "page" : undefined}
                className={cn(
                  "shrink-0 whitespace-nowrap rounded-full border px-3.5 py-1.5 font-mono text-[11px] uppercase tracking-[0.08em] transition-colors",
                  on ? "border-ink bg-ink text-on-ink" : "border-line text-mute hover:border-line-strong hover:text-ink",
                )}
              >
                {x.label} <span className="tabular-nums opacity-70">{n}</span>
              </Link>
            );
          })}
        </div>
      )}

      <form method="get" className="mb-5 flex flex-wrap items-center gap-2">
        {unpaidView && <input type="hidden" name="view" value="unpaid" />}
        {!unpaidView && sp.f && <input type="hidden" name="f" value={sp.f} />}
        <input
          type="search"
          name="q"
          defaultValue={q}
          placeholder="N.º, cliente, email…"
          className="h-10 w-full max-w-sm rounded-full border border-line-strong bg-card px-4 text-sm text-ink focus:outline-none focus-visible:outline-2 focus-visible:outline-ink"
        />
        <button
          type="submit"
          className="h-10 rounded-full bg-ink px-4 font-mono text-[11px] uppercase tracking-[0.12em] text-on-ink transition-colors hover:bg-ink-2"
        >
          Procurar
        </button>
        {q && (
          <Link href={unpaidView ? "/admin/orders?view=unpaid" : sp.f ? `/admin/orders?f=${sp.f}` : "/admin/orders"} className="font-mono text-[11px] uppercase tracking-[0.12em] text-mute hover:text-ink">
            Limpar
          </Link>
        )}
      </form>

      <p className="mb-6 text-sm text-mute">
        {q
          ? `${orders.length} resultado${orders.length === 1 ? "" : "s"} para “${q}”`
          : unpaidView
            ? `${all.length} checkout${all.length === 1 ? "" : "s"} por pagar`
            : `${orders.length} encomenda${orders.length === 1 ? "" : "s"} · o estado muda sozinho quando o Revolut confirma o pagamento`}
      </p>

      {orders.length === 0 ? (
        <p className="border border-line bg-cloud p-8 text-center font-mono text-sm uppercase tracking-[0.12em] text-mute">
          {q ? "Nenhuma encomenda encontrada." : unpaidView ? "Sem checkouts por pagar." : statuses ? "Nenhuma encomenda neste estado." : "Ainda sem encomendas."}
        </p>
      ) : (
        <>
        {/* Phones: one card per order (number, customer, total, status, date). */}
        <ul className="space-y-3 sm:hidden">
          {orders.map((o) => (
            <li key={o.id} className="rounded-2xl border border-line bg-card p-4 admin-shadow">
              <div className="flex items-start justify-between gap-3">
                <Link href={`/admin/orders/${o.id}`} className="min-w-0">
                  <span className="block font-mono text-[13px] text-ink underline-offset-4 hover:underline">{o.orderNumber}</span>
                  <span className="mt-0.5 block truncate text-[13px] text-mute">
                    {o.firstName} {o.lastName}
                  </span>
                </Link>
                <span className="shrink-0 text-right">
                  <span className="block font-mono text-[14px] text-ink">{formatPrice(orderTotalEur(o))}</span>
                  <span className="block font-mono text-[11px] text-faint">
                    {dateFmt.format(new Date(o.createdAt))} · {o.items.reduce((n, i) => n + i.quantity, 0)} un.
                  </span>
                </span>
              </div>
              <div className="mt-3 flex items-center justify-between gap-3">
                {unpaidView ? (
                  <span className="font-mono text-[11px] text-mute">{reminderText(o)}</span>
                ) : (
                  <OrderStatusSelect id={o.id} status={o.status} />
                )}
                <Link href={`/admin/orders/${o.id}`} className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink underline underline-offset-4">
                  Abrir
                </Link>
              </div>
            </li>
          ))}
        </ul>
        <div className="hidden overflow-x-auto border border-line sm:block">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="border-b border-line bg-cloud text-left font-mono text-[11px] uppercase tracking-[0.1em] text-mute">
                <th className="px-4 py-3 font-medium">Encomenda</th>
                <th className="px-4 py-3 font-medium">Cliente</th>
                <th className="px-4 py-3 font-medium">Artigos</th>
                <th className="px-4 py-3 font-medium">{unpaidView ? "Total por pagar" : "Total pago"}</th>
                <th className="px-4 py-3 font-medium">{unpaidView ? "Lembretes" : "Estado"}</th>
                <th className="px-4 py-3 font-medium">Data</th>
                <th className="px-4 py-3 font-medium"></th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id} className="border-b border-line last:border-0">
                  <td className="px-4 py-3 font-mono text-ink">{o.orderNumber}</td>
                  <td className="px-4 py-3 text-ink">{o.firstName} {o.lastName}</td>
                  <td className="px-4 py-3 text-mute">{o.items.reduce((n, i) => n + i.quantity, 0)}</td>
                  <td className="px-4 py-3 font-mono text-ink">
                    {o.discountEur > 0 ? (
                      <span className="flex items-baseline gap-1.5">
                        <span className="text-[11px] text-faint line-through">{formatPrice(o.subtotalEur)}</span>
                        <span>{formatPrice(orderTotalEur(o))}</span>
                      </span>
                    ) : (
                      formatPrice(orderTotalEur(o))
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {unpaidView ? (
                      <span className="font-mono text-[11px] text-mute">{reminderText(o)}</span>
                    ) : (
                      <OrderStatusSelect id={o.id} status={o.status} />
                    )}
                  </td>
                  <td className="px-4 py-3 font-mono text-[11px] text-faint">{dateFmt.format(new Date(o.createdAt))}</td>
                  <td className="px-4 py-3 text-right">
                    <Link href={`/admin/orders/${o.id}`} className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink underline underline-offset-4 hover:text-mute">
                      Abrir
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        </>
      )}
    </>
  );
}
