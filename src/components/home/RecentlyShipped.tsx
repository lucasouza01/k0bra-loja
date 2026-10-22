import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Container } from "@/components/ui/Container";
import { Badge } from "@/components/ui/Badge";
import { ArrowRightIcon } from "@/components/ui/Icons";

/**
 * "Recently Shipped" — DEMONSTRATION DATA ONLY, clearly labeled. No real orders,
 * customers or delivery confirmations are represented here.
 */
const MOCK_ORDERS = [
  { id: "K0-10482", item: "Nord FC Home 25/26" },
  { id: "K0-10479", item: "Veloria Home 25/26" },
  { id: "K0-10471", item: "Serrano '94 Retro" },
  { id: "K0-10468", item: "Lumen AC Third 25/26" },
];

export function RecentlyShipped() {
  const t = useTranslations("shipped");

  return (
    <section className="border-y border-line bg-cloud py-20">
      <Container>
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line-strong/20 pb-5">
          <div>
            <div className="mb-3 flex items-center gap-3">
              <p className="eyebrow text-mute">{t("eyebrow")}</p>
              <Badge tone="outline">{t("demoBadge")}</Badge>
            </div>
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
          {MOCK_ORDERS.map((o) => (
            <li key={o.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
              <span className="font-mono text-sm text-ink">{o.id}</span>
              <span className="flex-1 px-4 text-sm text-mute">{o.item}</span>
              <span className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.12em] text-ink">
                <span className="inline-block h-1.5 w-1.5 rounded-full bg-ink" aria-hidden="true" />
                {t("status")}
              </span>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}
