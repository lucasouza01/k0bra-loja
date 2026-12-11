import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Wordmark } from "./Wordmark";
import { LocaleSwitcher } from "./LocaleSwitcher";
import { CurrencySelect } from "@/components/currency/CurrencySelect";
import { FOOTER_LEGAL, FOOTER_SUPPORT, NAV_LINKS } from "@/lib/nav";

/**
 * Footer (owner's reference image, Dec 2026): a charcoal card floating on the
 * page holding a darker inner card with the brand (spinning-logo GIF when set,
 * else the wordmark) + brand line and the link columns, then ©, currency and
 * language. (The centred call-to-action above it was removed on request.)
 */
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

  const linkCls = "text-[13px] text-on-ink-mute transition-colors hover:text-on-ink";
  const cols = [
    { title: t("columns.shop"), links: NAV_LINKS.map((l) => ({ key: l.key, href: `/${l.slug}`, label: tnav(l.key) })) },
    { title: t("columns.support"), links: FOOTER_SUPPORT.map((l) => ({ key: l.key, href: `/${l.slug}`, label: t(`links.${l.key}`) })) },
    { title: t("columns.legal"), links: FOOTER_LEGAL.map((l) => ({ key: l.key, href: `/${l.slug}`, label: t(`links.${l.key}`) })) },
  ];

  return (
    <footer className="mt-16 px-3 pb-3 sm:px-5 sm:pb-5">
      <div className="band mx-auto max-w-7xl border border-line-dark bg-ink p-2 text-on-ink sm:p-3">
        {/* Inner card: brand + links */}
        <div className="border border-line-dark bg-black/40 px-5 py-8 sm:px-10 sm:py-10">
          <div className="grid gap-10 lg:grid-cols-[1.2fr_2fr]">
            <div className="max-w-xs">
              {logoGifUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={logoGifUrl} alt="K0bra" loading="lazy" decoding="async" className="h-14 w-14 object-contain" />
              ) : (
                <Wordmark tone="light" />
              )}
              <p className="mt-4 text-[13px] leading-relaxed text-on-ink-mute">
                {/* Brand line — intentionally English in every locale. */}
                Football shirts from every era, picked for the love of the game.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3">
              {cols.map((c) => (
                <nav key={c.title} aria-label={c.title}>
                  <h3 className="mb-4 text-[15px] font-medium text-on-ink">{c.title}</h3>
                  <ul className="flex flex-col gap-3">
                    {c.links.map((l) => (
                      <li key={l.key}>
                        <Link href={l.href} className={linkCls}>
                          {l.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </nav>
              ))}
            </div>
          </div>

          <div className="mt-10 flex flex-col gap-4 border-t border-line-dark pt-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <p className="font-mono text-xs text-on-ink-mute">© {year} K0bra. {t("rights")}</p>
              <p className="font-mono text-[11px] text-on-ink-mute">K0bra · NIF 506686582 · Lisboa, 1170-300, Portugal · WhatsApp +351 923 539 458</p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              {currency && <CurrencySelect options={currency.options} current={currency.current} chosen={currency.chosen} />}
              <LocaleSwitcher tone="light" />
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
