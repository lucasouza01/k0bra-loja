import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Container } from "@/components/ui/Container";
import { Wordmark } from "./Wordmark";
import { NewsletterForm } from "./NewsletterForm";
import { LocaleSwitcher } from "./LocaleSwitcher";
import { FOOTER_HELP, FOOTER_LEGAL, NAV_LINKS } from "@/lib/nav";

const SOCIAL = ["Instagram", "TikTok", "YouTube"];

/**
 * Charcoal footer: brand + newsletter, organized navigation, support and legal
 * links, social placeholders, and a language switcher. Brand line stays English.
 */
export function Footer() {
  const t = useTranslations("footer");
  const tnav = useTranslations("nav.links");
  const year = new Date().getFullYear();

  return (
    <footer className="mt-24 bg-ink text-on-ink">
      <Container className="py-16">
        <div className="grid gap-12 lg:grid-cols-[1.5fr_1fr_1fr_1fr]">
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

          <nav aria-label={t("columns.help")}>
            <h2 className="eyebrow mb-4 text-on-ink-mute">{t("columns.help")}</h2>
            <ul className="flex flex-col gap-3">
              {FOOTER_HELP.map((link) => (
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

        <div className="mt-14 flex flex-col gap-6 border-t border-line-dark pt-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-5">
            {SOCIAL.map((s) => (
              <button
                key={s}
                type="button"
                className="font-mono text-xs uppercase tracking-[0.14em] text-on-ink-mute transition-colors hover:text-on-ink"
              >
                {s}
              </button>
            ))}
          </div>
          <LocaleSwitcher tone="light" />
        </div>

        <p className="mt-6 font-mono text-xs text-on-ink-mute">
          © {year} K0bra. {t("rights")}
        </p>
      </Container>
    </footer>
  );
}
