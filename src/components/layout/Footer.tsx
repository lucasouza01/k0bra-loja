import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Container } from "@/components/ui/Container";
import { Wordmark } from "./Wordmark";
import { NewsletterForm } from "./NewsletterForm";
import { LocaleSwitcher } from "./LocaleSwitcher";
import { FOOTER_LEGAL, FOOTER_SUPPORT, NAV_LINKS } from "@/lib/nav";

const SOCIAL = ["Instagram", "TikTok", "YouTube", "X"];

/** Generic, non-branded payment glyphs (no real card-network logos). */
function PaymentGlyphs() {
  return (
    <ul className="flex flex-wrap items-center gap-2" aria-hidden="true">
      {[0, 1, 2, 3, 4].map((i) => (
        <li key={i} className="flex h-6 w-9 items-center justify-center border border-line-dark">
          <svg width="22" height="14" viewBox="0 0 22 14" fill="none">
            <rect x="0.5" y="0.5" width="21" height="13" stroke="var(--color-on-ink-mute)" opacity="0.6" />
            <rect x="2" y="3" width="6" height="2" fill="var(--color-on-ink-mute)" opacity="0.6" />
            <rect x="2" y="9" width="12" height="1.5" fill="var(--color-on-ink-mute)" opacity="0.6" />
          </svg>
        </li>
      ))}
    </ul>
  );
}

/** Full footer: brand + newsletter, shop / support / legal, social, payment, legal bar. */
export function Footer() {
  const t = useTranslations("footer");
  const tnav = useTranslations("nav.links");
  const year = new Date().getFullYear();

  return (
    <footer className="mt-24 bg-ink text-on-ink">
      <Container className="py-16">
        <div className="grid gap-12 lg:grid-cols-[1.6fr_1fr_1fr_1fr]">
          <div className="max-w-sm">
            <Wordmark size="lg" tone="light" />
            <p className="mt-4 text-sm leading-relaxed text-on-ink-mute">
              {/* Brand line — intentionally English in every locale. */}
              Original football jerseys, designed in-house for the love of the
              game. No real clubs. No copies. Only K0bra.
            </p>
            <p className="eyebrow mt-6 text-on-ink-mute">{t("newsletterTitle")}</p>
            <div className="mt-3">
              <NewsletterForm tone="onDark" />
            </div>
          </div>

          <nav aria-label={t("columns.shop")}>
            <h2 className="eyebrow mb-4 text-on-ink-mute">{t("columns.shop")}</h2>
            <ul className="flex flex-col gap-3">
              {NAV_LINKS.map((link) => (
                <li key={link.key}>
                  <Link href={`/${link.slug}`} className="text-sm text-on-ink-mute transition-colors hover:text-on-ink">
                    {tnav(link.key)}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label={t("columns.support")}>
            <h2 className="eyebrow mb-4 text-on-ink-mute">{t("columns.support")}</h2>
            <ul className="flex flex-col gap-3">
              {FOOTER_SUPPORT.map((link) => (
                <li key={link.key}>
                  <Link href={`/${link.slug}`} className="text-sm text-on-ink-mute transition-colors hover:text-on-ink">
                    {t(`links.${link.key}`)}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label={t("columns.legal")}>
            <h2 className="eyebrow mb-4 text-on-ink-mute">{t("columns.legal")}</h2>
            <ul className="flex flex-col gap-3">
              {FOOTER_LEGAL.map((link) => (
                <li key={link.key}>
                  <Link href={`/${link.slug}`} className="text-sm text-on-ink-mute transition-colors hover:text-on-ink">
                    {t(`links.${link.key}`)}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>

        <div className="mt-14 flex flex-col gap-6 border-t border-line-dark pt-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-5">
            {SOCIAL.map((s) => (
              <button key={s} type="button" className="font-mono text-xs uppercase tracking-[0.14em] text-on-ink-mute transition-colors hover:text-on-ink">
                {s}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-6">
            <PaymentGlyphs />
            <LocaleSwitcher tone="light" />
          </div>
        </div>

        <p className="mt-6 font-mono text-xs text-on-ink-mute">© {year} K0bra. {t("rights")}</p>
      </Container>
    </footer>
  );
}
