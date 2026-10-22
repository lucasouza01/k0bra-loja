import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Container } from "@/components/ui/Container";
import { Wordmark } from "./Wordmark";
import { NewsletterForm } from "./NewsletterForm";
import { FOOTER_HELP, FOOTER_LEGAL, NAV_LINKS } from "@/lib/nav";

/** Generic, non-branded payment-method glyphs (no real card-network logos). */
function PaymentGlyphs() {
  return (
    <ul className="flex flex-wrap items-center gap-2" aria-hidden="true">
      {[0, 1, 2, 3].map((i) => (
        <li
          key={i}
          className="flex h-6 w-9 items-center justify-center border border-line-bright"
        >
          <svg width="22" height="14" viewBox="0 0 22 14" fill="none">
            <rect
              x="0.5"
              y="0.5"
              width="21"
              height="13"
              stroke="var(--color-bone-faint)"
            />
            <rect x="2" y="3" width="6" height="2" fill="var(--color-bone-faint)" />
            <rect x="2" y="9" width="12" height="1.5" fill="var(--color-bone-faint)" />
          </svg>
        </li>
      ))}
    </ul>
  );
}

/**
 * Site footer: brand line, UI-only newsletter, link columns (shop + help +
 * legal) and generic payment glyphs. Brand line stays in English across locales.
 */
export function Footer() {
  const t = useTranslations("footer");
  const tnav = useTranslations("nav");
  const year = new Date().getFullYear();

  return (
    <footer className="mt-24 border-t border-line bg-ink">
      <Container className="py-16">
        <div className="grid gap-12 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
          {/* Brand + newsletter */}
          <div className="max-w-sm">
            <Wordmark size="lg" />
            <p className="mt-4 text-sm leading-relaxed text-bone-dim">
              {/* Brand line — intentionally English in every locale. */}
              Original football-lifestyle designs, built in-house and shipped
              worldwide. No clubs, no copies — only K0bra.
            </p>
            <p className="mt-6 font-mono text-xs uppercase tracking-[0.16em] text-bone-dim">
              {t("newsletterTitle")}
            </p>
            <div className="mt-3">
              <NewsletterForm />
            </div>
          </div>

          {/* Shop */}
          <nav aria-label={t("columns.shop")}>
            <h2 className="mb-4 font-mono text-xs uppercase tracking-[0.18em] text-bone-faint">
              {t("columns.shop")}
            </h2>
            <ul className="flex flex-col gap-3">
              {NAV_LINKS.map((link) => (
                <li key={link.key}>
                  <Link
                    href={`/${link.slug}`}
                    className="text-sm text-bone-dim transition-colors hover:text-accent"
                  >
                    {tnav(`links.${link.key}`)}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          {/* Help */}
          <nav aria-label={t("columns.help")}>
            <h2 className="mb-4 font-mono text-xs uppercase tracking-[0.18em] text-bone-faint">
              {t("columns.help")}
            </h2>
            <ul className="flex flex-col gap-3">
              {FOOTER_HELP.map((link) => (
                <li key={link.key}>
                  <Link
                    href={`/${link.slug}`}
                    className="text-sm text-bone-dim transition-colors hover:text-accent"
                  >
                    {t(`links.${link.key}`)}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          {/* Legal */}
          <nav aria-label={t("columns.legal")}>
            <h2 className="mb-4 font-mono text-xs uppercase tracking-[0.18em] text-bone-faint">
              {t("columns.legal")}
            </h2>
            <ul className="flex flex-col gap-3">
              {FOOTER_LEGAL.map((link) => (
                <li key={link.key}>
                  <Link
                    href={`/${link.slug}`}
                    className="text-sm text-bone-dim transition-colors hover:text-accent"
                  >
                    {t(`links.${link.key}`)}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>

        <div className="mt-14 flex flex-col gap-4 border-t border-line pt-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="font-mono text-xs text-bone-faint">
            © {year} K0bra. {t("rights")}
          </p>
          <PaymentGlyphs />
        </div>
      </Container>
    </footer>
  );
}
