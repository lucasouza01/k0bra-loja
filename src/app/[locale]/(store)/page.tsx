import { getTranslations, setRequestLocale } from "next-intl/server";
import { Hero } from "@/components/home/Hero";
import { CategoryPills } from "@/components/home/CategoryPills";
import { FeaturedTabs } from "@/components/home/FeaturedTabs";
import { ProductRail } from "@/components/home/ProductRail";
import { TeamCrests } from "@/components/home/TeamCrests";
import { NationsRail } from "@/components/home/NationsRail";
import { RecentlyShipped } from "@/components/home/RecentlyShipped";
import { FeatureBlock } from "@/components/home/FeatureBlock";
import { OurStory } from "@/components/home/OurStory";
import { Container } from "@/components/ui/Container";
import { ReviewSection } from "@/components/reviews/ReviewSection";
import { PromoPopup } from "@/components/marketing/PromoPopup";
import { getHomeData } from "@/lib/home";
import { getReviews } from "@/lib/reviews";
import { getSetting, getSettings } from "@/lib/settings";
import { alternatesFor } from "@/lib/seo";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  return { alternates: alternatesFor(locale, "/") };
}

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
        title={settings.scratchEnabled === "off" ? (settings.promoPopupTitle ?? null) : null}
        text={settings.promoPopupText ?? null}
        code={settings.promoPopupCode ?? null}
        imageUrl={settings.promoPopupImageUrl ?? null}
      />

      <CategoryPills />

      <FeaturedTabs
        tabs={[
          // Retro first: most real orders are pre-2010 shirts.
          { key: "retro", href: "/retro", items: d.featured.retro },
          { key: "classic", href: "/clubs", items: d.featured.classic },
          { key: "national", href: "/nations", items: d.featured.national },
          { key: "windbreakers", href: "/windbreakers", items: d.featured.windbreakers },
        ]}
      />

      <FeatureBlock
        imageUrl={settings.featureImageUrl ?? null}
        title={settings.featureTitle ?? null}
        text={settings.featureText ?? null}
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
        viewAllHref="/nations"
        viewAllLabel={t("nations.viewAll")}
      />

      <ProductRail
        eyebrow={t("specials.eyebrow")}
        title={t("specials.title")}
        items={d.specials}
        viewAllHref="/specials"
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
            <ReviewSection reviews={reviews} />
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
        imageUrl={settings.ourStoryImageUrl ?? null}
        image2Url={settings.ourStoryImage2Url ?? null}
      />
    </>
  );
}
