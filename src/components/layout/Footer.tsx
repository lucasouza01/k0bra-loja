import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Wordmark } from "./Wordmark";
import { LocaleSwitcher } from "./LocaleSwitcher";
import { CurrencySelect } from "@/components/currency/CurrencySelect";
import { FOOTER_LEGAL, FOOTER_SUPPORT, NAV_LINKS, SOCIAL_LINKS } from "@/lib/nav";

/** Social glyphs (24×24, currentColor). */
const SOCIAL_ICON: Record<(typeof SOCIAL_LINKS)[number]["key"], string> = {
  instagram:
    "M12 2.2c3.2 0 3.6 0 4.8.1 1.2.1 1.8.2 2.2.4.6.2 1 .5 1.4.9.4.4.7.8.9 1.4.2.4.4 1 .4 2.2.1 1.3.1 1.6.1 4.8s0 3.6-.1 4.8c-.1 1.2-.2 1.8-.4 2.2-.2.6-.5 1-.9 1.4-.4.4-.8.7-1.4.9-.4.2-1 .4-2.2.4-1.3.1-1.6.1-4.8.1s-3.6 0-4.8-.1c-1.2-.1-1.8-.2-2.2-.4-.6-.2-1-.5-1.4-.9-.4-.4-.7-.8-.9-1.4-.2-.4-.4-1-.4-2.2C2.2 15.6 2.2 15.2 2.2 12s0-3.6.1-4.8c.1-1.2.2-1.8.4-2.2.2-.6.5-1 .9-1.4.4-.4.8-.7 1.4-.9.4-.2 1-.4 2.2-.4C8.4 2.2 8.8 2.2 12 2.2Zm0 4.6a5.2 5.2 0 1 0 0 10.4 5.2 5.2 0 0 0 0-10.4Zm0 8.6a3.4 3.4 0 1 1 0-6.8 3.4 3.4 0 0 1 0 6.8Zm5.4-9.9a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4Z",
  tiktok:
    "M16.6 2h-3.4v13.4a2.9 2.9 0 1 1-2.9-2.9c.3 0 .6 0 .9.1V9.1a6.4 6.4 0 1 0 5.4 6.3V8.6a8 8 0 0 0 4.6 1.5V6.7a4.6 4.6 0 0 1-4.6-4.7Z",
  youtube:
    "M23 7.2a3 3 0 0 0-2.1-2.1C19 4.6 12 4.6 12 4.6s-7 0-8.9.5A3 3 0 0 0 1 7.2 31 31 0 0 0 .5 12a31 31 0 0 0 .5 4.8 3 3 0 0 0 2.1 2.1c1.9.5 8.9.5 8.9.5s7 0 8.9-.5a3 3 0 0 0 2.1-2.1 31 31 0 0 0 .5-4.8 31 31 0 0 0-.5-4.8ZM9.7 15V9l5.8 3-5.8 3Z",
};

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
              <ul className="mt-5 flex items-center gap-2">
                {SOCIAL_LINKS.map((s) => (
                  <li key={s.key}>
                    <a
                      href={s.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={t("followOn", { network: s.label })}
                      className="flex h-10 w-10 items-center justify-center border border-line-dark text-on-ink-mute transition-colors hover:border-on-ink hover:text-on-ink"
                    >
                      <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">
                        <path d={SOCIAL_ICON[s.key]} />
                      </svg>
                    </a>
                  </li>
                ))}
              </ul>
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
