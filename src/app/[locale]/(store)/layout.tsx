import type { ReactNode } from "react";
import { getTranslations } from "next-intl/server";
import { AnnouncementBar } from "@/components/layout/AnnouncementBar";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { CartDrawer } from "@/components/cart/CartDrawer";
import { Tracker } from "@/components/analytics/Tracker";
import { Pixels } from "@/components/analytics/Pixels";
import { CookieBanner } from "@/components/layout/CookieBanner";
import { RefCapture } from "@/components/partner/RefCapture";
import { getSettings } from "@/lib/settings";
import { after } from "next/server";
import { runPaymentRemindersIfDue } from "@/lib/automations";
import { runTikTokIfDue } from "@/lib/tiktok-post";
import { runInstagramIfDue } from "@/lib/instagram-post";
import { getDisplayCurrency } from "@/lib/currency-rates";
import { CurrencyProvider } from "@/components/currency/CurrencyProvider";
import { ScratchPopup } from "@/components/marketing/ScratchPopup";
import { getScratchOffer } from "@/lib/scratch";
import { catalogDec2026Once, fixCatalogTitlesOnce } from "@/lib/catalog-fixes";
import { LanguageHint } from "@/components/layout/LanguageHint";
import { bundleOn } from "@/data/catalog";

/** Storefront chrome: announcement bar, sticky nav, footer and the cart drawer. */
export default async function StoreLayout({ children }: { children: ReactNode }) {
  const t = await getTranslations("a11y");
  const [settings, fx, scratch] = await Promise.all([
    getSettings(),
    getDisplayCurrency(),
    getScratchOffer(),
  ]);
  // After the page is sent: send any due payment reminders for unpaid orders
  // (throttled to once per ~10 min across instances; never delays the page).
  after(runPaymentRemindersIfDue);
  after(runTikTokIfDue); // scheduled TikTok posts (throttled to ~1/min)
  after(runInstagramIfDue);
  after(fixCatalogTitlesOnce); // one-off typo fix (claimed; no-op afterwards)
  after(catalogDec2026Once); // one-off: 16 new shirts + full-price tiers (claimed)
  const bundle = bundleOn(settings.bundle3for120); // automatic 3-for-€120 (Admin → Storefront)
  return (
    <CurrencyProvider value={{ currency: fx.currency, rate: fx.rate, country: fx.country }}>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[100] focus:bg-ink focus:px-4 focus:py-2 focus:font-mono focus:text-xs focus:uppercase focus:tracking-[0.12em] focus:text-on-ink"
      >
        {t("skip")}
      </a>
      {/* Above everything: the home hero pulls itself up under the navbar. */}
      <LanguageHint />
      <AnnouncementBar bundle={bundle} />
      <Navbar />
      {/* Compare-at / SALE marks are hidden unless the owner turns them on (Admin → Storefront). */}
      <main id="main" className="flex-1" data-sale={settings.showSaleMarks === "on" ? "shown" : "hidden"}>
        {children}
      </main>
      <Footer
        logoGifUrl={settings.footerLogoGifUrl ?? null}
        currency={{ options: fx.options, current: fx.currency, chosen: fx.chosen }}
      />
      <CartDrawer bundle={bundle} />
      <Tracker />
      <RefCapture />
      <Pixels />
      <CookieBanner />
      {scratch && <ScratchPopup offer={scratch} />}
    </CurrencyProvider>
  );
}
