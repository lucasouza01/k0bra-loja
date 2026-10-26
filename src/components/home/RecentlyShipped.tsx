import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Container } from "@/components/ui/Container";
import { ArrowRightIcon } from "@/components/ui/Icons";
import { listShippedOrders } from "@/lib/orders";

/**
 * "Recently Shipped" — real orders that have been marked Shipped in the admin.
 * Only the order number and the item name(s) are shown — no customer names,
 * emails or addresses. DEMO/seed orders are excluded, and the whole section is
 * hidden when there are no shipped orders, so nothing is ever fabricated.
 */
export async function RecentlyShipped() {
  const t = await getTranslations("shipped");
  const orders = (await listShippedOrders(6)).filter(
    (o) => o.notes !== "DEMO" && !o.orderNumber.startsWith("DEMO"),
  );
  if (orders.length === 0) return null;

  return (
    <section className="border-y border-line bg-cloud py-20">
      <Container>
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line-strong/20 pb-5">
          <div>
            <p className="eyebrow mb-3 text-mute">{t("eyebrow")}</p>
            <h2 className="display text-3xl text-ink sm:text-4xl">{t("title")}</h2>
          </div>
          <Link
            href="/track-order"
            className="group inline-flex items-center gap-2 font-mono text-xs uppercase tracking-[0.14em] text-ink transition-colors hover:text-mute"
          >
            {t("trackCta")}
            <ArrowRightIcon width={16} height={16} className="transition-transform group-hover:translate-x-1" />
          </Link>
        </div>

        <ul className="mt-8 divide-y divide-line border-y border-line">
          {orders.map((o) => {
            const first = o.items[0];
            const extra = o.items.length - 1;
            const item = first ? `${first.team}${extra > 0 ? ` +${extra}` : ""}` : "";
            return (
              <li key={o.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
                <span className="font-mono text-sm text-ink">{o.orderNumber}</span>
                <span className="flex-1 px-4 text-sm text-mute">{item}</span>
                <span className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.12em] text-ink">
                  <span className="inline-block h-1.5 w-1.5 rounded-full bg-ink" aria-hidden="true" />
                  {t("status")}
                </span>
              </li>
            );
          })}
        </ul>
      </Container>
    </section>
  );
}
