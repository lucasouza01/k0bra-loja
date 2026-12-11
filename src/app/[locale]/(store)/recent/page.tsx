import { getTranslations, setRequestLocale } from "next-intl/server";
import { Container } from "@/components/ui/Container";
import { RecentOrderCard } from "@/components/recent/RecentOrderCard";
import { ReviewSection } from "@/components/reviews/ReviewSection";
import { getRecentOrders } from "@/lib/recent";
import { getReviews } from "@/lib/reviews";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "recent" });
  return { title: t("title") };
}

export default async function RecentPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "recent" });
  const [orders, reviews] = await Promise.all([getRecentOrders(), getReviews()]);

  return (
    <section className="py-14">
      <Container>
        <p className="eyebrow mb-3 text-mute">{t("eyebrow")}</p>
        <h1 className="display text-4xl text-ink sm:text-5xl">{t("title")}</h1>
        <p className="mt-4 max-w-2xl text-sm leading-relaxed text-mute">{t("intro")}</p>

        {/* Customer reviews gallery — above the completed-orders section. */}
        {reviews.length > 0 && (
          <div className="mt-12">
            <ReviewSection reviews={reviews} />
          </div>
        )}

        <h2 className="display mt-16 text-2xl text-ink sm:text-3xl">{t("ordersHeading")}</h2>

        {orders.length === 0 ? (
          <p className="mt-12 border border-line bg-cloud px-6 py-16 text-center text-mute">{t("empty")}</p>
        ) : (
          <div className="mt-10 space-y-6">
            {orders.map((o) => (
              <RecentOrderCard key={o.number} order={o} />
            ))}
          </div>
        )}

        <p className="mt-8 text-[12px] leading-relaxed text-faint">{t("privacyNote")}</p>
      </Container>
    </section>
  );
}
