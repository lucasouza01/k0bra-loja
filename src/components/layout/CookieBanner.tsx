"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { getConsent, setConsent, type Consent } from "@/lib/consent";

/**
 * Cookie-consent banner. Shows on the first visit until the visitor chooses.
 * Copy in the `cookieBanner` namespace (en/pt/es/fr). "Accept" enables first-party analytics (and any future marketing pixels);
 * "Essential only" keeps only the cookies the store needs to work. The choice
 * is stored per-browser and gates analytics via src/lib/track-client.
 */
export function CookieBanner() {
  const t = useTranslations("cookieBanner");
  const [show, setShow] = useState(false);

  useEffect(() => {
    // Client-only: localStorage isn't available during SSR, so decide after mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setShow(getConsent() === null);
  }, []);

  if (!show) return null;

  const choose = (v: Consent) => {
    setConsent(v);
    setShow(false);
    try {
      window.dispatchEvent(new CustomEvent("k0bra:consent-changed", { detail: v }));
    } catch {
      /* ignore */
    }
  };

  return (
    <div
      role="dialog"
      aria-label={t("label")}
      className="band fixed inset-x-0 bottom-0 z-[60] border-t border-white/10"
      style={{ paddingBottom: "max(1rem, env(safe-area-inset-bottom, 0px))" }}
    >
      <div className="mx-auto flex max-w-5xl flex-col gap-4 px-4 pt-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p className="max-w-2xl text-[13px] leading-relaxed text-on-ink-mute">
          {t("text")}{" "}
          <Link href="/cookies" className="whitespace-nowrap text-on-ink underline underline-offset-2">
            {t("learnMore")}
          </Link>
          .
        </p>
        <div className="flex shrink-0 gap-2.5">
          <button
            type="button"
            onClick={() => choose("essential")}
            className="h-10 border border-white/25 px-4 font-mono text-[11px] uppercase tracking-[0.12em] text-on-ink transition-colors hover:bg-white/10"
          >
            {t("essential")}
          </button>
          <button
            type="button"
            onClick={() => choose("all")}
            className="h-10 bg-on-ink px-5 font-mono text-[11px] uppercase tracking-[0.12em] text-ink transition-opacity hover:opacity-90"
          >
            {t("accept")}
          </button>
        </div>
      </div>
    </div>
  );
}
