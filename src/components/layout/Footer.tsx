import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Container } from "@/components/ui/Container";
import { Wordmark } from "./Wordmark";
import { LocaleSwitcher } from "./LocaleSwitcher";
import { CurrencySelect } from "@/components/currency/CurrencySelect";
import { FOOTER_LEGAL, FOOTER_SUPPORT, NAV_LINKS } from "@/lib/nav";

/** Minimal footer: wordmark + brand line, compact link rows, legal bar. The
 *  big brand band shows an admin-uploaded spinning-logo GIF when set, else the
 *  text wordmark. */
export function Footer({
  logoGifUrl,
  currency,
}: {
  logoGifUrl?: string | null;
  currency?: { options: string[]; current: string | null; chosen: boolean };
}) {
  const t = useTranslations("footer");
  const tnav = useTranslations("nav.links");
  const year = new Date().getFullYear();

  const linkCls = "text-sm text-on-ink-mute transition-colors hover:text-on-ink";

  return (
    <footer className="band mt-16 bg-ink text-on-ink">
      <Container className="py-10">
        <div className="flex flex-col gap-8 lg:flex-row lg:items-start lg:justify-between">
          <div className="max-w-xs">
            <Wordmark tone="light" />
            <p className="mt-3 text-[13px] leading-relaxed text-on-ink-mute">
              {/* Brand line — intentionally English in every locale. */}
              Football shirts from every era, picked for the love of the game.
            </p>
          </div>

          <div className="flex flex-wrap gap-x-10 gap-y-6">
            <nav aria-label={t("columns.shop")}>
              <h2 className="eyebrow mb-4 text-on-ink-mute">{t("columns.shop")}</h2>
              <ul className="flex flex-col gap-2.5">
                {NAV_LINKS.map((link) => (
                  <li key={link.key}>
                    <Link href={`/${link.slug}`} className={linkCls}>
                      {tnav(link.key)}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>

            <nav aria-label={t("columns.support")}>
              <h2 className="eyebrow mb-4 text-on-ink-mute">{t("columns.support")}</h2>
              <ul className="flex flex-col gap-2.5">
                {FOOTER_SUPPORT.map((link) => (
                  <li key={link.key}>
                    <Link href={`/${link.slug}`} className={linkCls}>
                      {t(`links.${link.key}`)}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>

            <nav aria-label={t("columns.legal")}>
              <h2 className="eyebrow mb-4 text-on-ink-mute">{t("columns.legal")}</h2>
              <ul className="flex flex-col gap-2.5">
                {FOOTER_LEGAL.map((link) => (
                  <li key={link.key}>
                    <Link href={`/${link.slug}`} className={linkCls}>
                      {t(`links.${link.key}`)}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          </div>
        </div>

        <div className="mt-8 flex flex-col gap-3 border-t border-line-dark pt-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <p className="font-mono text-xs text-on-ink-mute">© {year} K0bra. {t("rights")}</p>
            <p className="font-mono text-[11px] text-on-ink-mute">K0bra · NIF 506686582 · Lisboa, 1170-300, Portugal · WhatsApp +351 923 539 458</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {currency && <CurrencySelect options={currency.options} current={currency.current} chosen={currency.chosen} />}
            <LocaleSwitcher tone="light" />
          </div>
        </div>
      </Container>

      {/* Brand band: spinning-logo GIF when set, else the oversized wordmark. */}
      {logoGifUrl ? (
        <div className="flex items-center justify-center border-t border-line-dark py-10">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={logoGifUrl} alt="K0bra" loading="lazy" decoding="async" className="h-40 w-40 object-contain sm:h-56 sm:w-56" />
        </div>
      ) : (
        <div className="overflow-hidden border-t border-line-dark" aria-hidden>
          <p className="display select-none px-4 py-5 text-center text-[clamp(2.25rem,11vw,7rem)] leading-none text-on-ink/90">
            K0BRA
          </p>
        </div>
      )}
    </footer>
  );
}
