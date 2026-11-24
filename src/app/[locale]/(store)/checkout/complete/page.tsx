import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Container } from "@/components/ui/Container";
import { TrackPurchase } from "@/components/analytics/TrackPurchase";
import { UpsellRail } from "@/components/checkout/UpsellRail";
import { getOrderByNumber } from "@/lib/orders";
import { ensureOrderReward } from "@/lib/automations";
import { getProductById, getRelatedProducts } from "@/lib/products";
import type { Jersey } from "@/data/catalog";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "paymentReturn" });
  return { title: t("title") };
}

/**
 * Where Revolut redirects the customer after the hosted checkout. Payment is
 * confirmed by the webhook (server-side), so this page reflects the order's
 * current state honestly — "paid" only once the webhook has marked it PAID,
 * otherwise "being confirmed". It never claims a payment the webhook hasn't
 * recorded.
 */
export default async function CheckoutCompletePage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ order?: string }>;
}) {
  const { locale } = await params;
  const { order: orderNumber } = await searchParams;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "paymentReturn" });

  const order = orderNumber ? await getOrderByNumber(orderNumber) : null;
  const paid = order?.status === "PAID";

  // Next-order reward coupon (get-or-create; same code as the email).
  const reward = paid && order ? await ensureOrderReward(order.orderNumber) : null;

  // Post-purchase upsell: complementary items to the first product bought,
  // excluding everything already in this order. Only when the order is paid.
  let upsell: Jersey[] = [];
  if (paid && order) {
    const purchasedIds = new Set(order.items.map((i) => i.productId).filter(Boolean) as string[]);
    const anchorId = order.items.find((i) => i.productId)?.productId ?? null;
    const anchor = anchorId ? await getProductById(anchorId) : null;
    if (anchor) {
      const related = await getRelatedProducts(anchor, 8);
      upsell = related.filter((p) => !purchasedIds.has(p.id)).slice(0, 4);
    }
  }

  return (
    <section className="py-20">
      {paid && order && (
        <TrackPurchase value={Math.max(0, order.subtotalEur - order.discountEur)} orderRef={order.orderNumber} />
      )}
      <Container className="max-w-xl">
        <div className="border border-line bg-paper px-6 py-12 text-center">
          <span
            className={`mx-auto flex h-12 w-12 items-center justify-center rounded-full ${paid ? "bg-ink text-on-ink" : "border border-line-strong text-ink"}`}
          >
            {paid ? "✓" : "…"}
          </span>
          <p className="eyebrow mt-5 text-mute">{paid ? t("paidStatus") : t("pendingStatus")}</p>
          <h1 className="display mt-2 text-3xl text-ink">{paid ? t("paidTitle") : t("pendingTitle")}</h1>
          {order && (
            <p className="mt-4 font-mono text-sm text-ink">
              {t("order")}: <span className="font-semibold">{order.orderNumber}</span>
            </p>
          )}
          <p className="mx-auto mt-4 max-w-sm text-sm leading-relaxed text-mute">
            {paid ? t("paidBody") : t("pendingBody")}
          </p>
          {reward && (
            <div className="mx-auto mt-6 max-w-sm border border-dashed border-line-strong bg-cloud px-5 py-4">
              <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-faint">{reward.note}</p>
              <p className="mt-1.5 font-mono text-xl font-bold tracking-[0.2em] text-ink">{reward.code}</p>
            </div>
          )}
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <Link
              href="/account"
              className="inline-flex h-12 items-center justify-center bg-ink px-6 font-mono text-xs uppercase tracking-[0.14em] text-on-ink hover:bg-ink-2"
            >
              {t("viewOrders")}
            </Link>
            <Link
              href="/jerseys"
              className="inline-flex h-12 items-center justify-center border border-line-strong px-6 font-mono text-xs uppercase tracking-[0.14em] text-ink hover:bg-ink hover:text-on-ink"
            >
              {t("continue")}
            </Link>
          </div>
        </div>
      </Container>
      {upsell.length > 0 && (
        <Container className="mt-4 max-w-5xl">
          <UpsellRail products={upsell} />
        </Container>
      )}
    </section>
  );
}
