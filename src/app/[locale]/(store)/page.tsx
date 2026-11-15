import { getTranslations, setRequestLocale } from "next-intl/server";
import { Hero } from "@/components/home/Hero";
import { CategoryPills } from "@/components/home/CategoryPills";
import { ProductRail } from "@/components/home/ProductRail";
import { TeamCrests } from "@/components/home/TeamCrests";
import { NationsRail } from "@/components/home/NationsRail";
import { EditorialBand } from "@/components/home/EditorialBand";
import { RecentlyShipped } from "@/components/home/RecentlyShipped";
import { OurStory } from "@/components/home/OurStory";
import { Container } from "@/components/ui/Container";
import { ReviewGallery } from "@/components/reviews/ReviewGallery";
import { PromoPopup } from "@/components/marketing/PromoPopup";
import { getHomeData } from "@/lib/home";
import { getReviews } from "@/lib/reviews";
import { getSetting, getSettings } from "@/lib/settings";

// Products come from the database, so render on request.
export const dynamic = "force-dynamic";

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "home" });
  const [d, heroImageUrl, heroImageMobileUrl, reviews] = await Promise.all([
    getHomeData(),
    getSetting("heroImageUrl"),
    getSetting("heroImageMobileUrl"),
    getReviews(12),
  ]);
  const settings = await getSettings();
  const heroBadge = settings.heroBadge ?? null;

  return (
    <>
      <Hero imageUrl={heroImageUrl} mobileImageUrl={heroImageMobileUrl} badge={heroBadge} />

      <PromoPopup
        title={settings.promoPopupTitle ?? null}
        text={settings.promoPopupText ?? null}
        code={settings.promoPopupCode ?? null}
        imageUrl={settings.promoPopupImageUrl ?? null}
      />

      <CategoryPills />

      <ProductRail
        eyebrow={t("bestSellers.eyebrow")}
        title={t("bestSellers.title")}
        items={d.bestSellers}
        viewAllHref="/jerseys"
        viewAllLabel={t("bestSellers.viewAll")}
        carousel
      />

      <ProductRail
        eyebrow={t("modernClassics.eyebrow")}
        title={t("modernClassics.title")}
        items={d.modernClassics}
        viewAllHref="/retro"
        viewAllLabel={t("retro.viewAll")}
        tone="cloud"
      />

      <TeamCrests
        eyebrow={t("browseTeams.eyebrow")}
        title={t("browseTeams.title")}
        clubs={d.featuredClubs}
        unit={t("nations.unit")}
      />

      <NationsRail
        eyebrow={t("nations.eyebrow")}
        title={t("nations.title")}
        nations={d.nations}
        unit={t("nations.unit")}
        viewAllHref="/national-teams"
        viewAllLabel={t("nations.viewAll")}
      />

      <ProductRail
        eyebrow={t("retro.eyebrow")}
        title={t("retro.title")}
        items={d.retro}
        viewAllHref="/retro"
        viewAllLabel={t("retro.viewAll")}
        tone="cloud"
        carousel
      />

      <EditorialBand
        eyebrow={t("band.eyebrow")}
        title={t("band.title")}
        body={t("band.body")}
        ctaHref="/jerseys"
        ctaLabel={t("band.cta")}
      />

      <ProductRail
        eyebrow={t("specials.eyebrow")}
        title={t("specials.title")}
        items={d.specials}
        viewAllHref="/jerseys"
        viewAllLabel={t("specials.viewAll")}
      />

      <ProductRail
        eyebrow={t("windbreakers.eyebrow")}
        title={t("windbreakers.title")}
        items={d.windbreakers}
        viewAllHref="/windbreakers"
        viewAllLabel={t("windbreakers.viewAll")}
        tone="cloud"
      />

      {reviews.length > 0 && (
        <section className="border-t border-line py-16">
          <Container>
            <ReviewGallery reviews={reviews} />
          </Container>
        </section>
      )}

      <RecentlyShipped />

      <OurStory
        eyebrow={t("ourStory.eyebrow")}
        title={t("ourStory.title")}
        body={t("ourStory.body")}
        ctaHref="/about"
        ctaLabel={t("ourStory.cta")}
      />
    </>
  );
}
