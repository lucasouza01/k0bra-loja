"use client";

import { useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { FOOTER_SUPPORT, NAV_LINKS } from "@/lib/nav";

const HELP_LINKS = ["sizeGuide", "shipping", "returns", "track", "faq", "contact"] as const;
import { Wordmark } from "./Wordmark";
import { LocaleSwitcher } from "./LocaleSwitcher";
import { SearchBox } from "./SearchBox";
import { CloseIcon, UserIcon } from "@/components/ui/Icons";

/** Full-screen mobile navigation (light). Locks scroll, closes on Escape. */
export function MobileMenu({ onClose }: { onClose: () => void }) {
  const t = useTranslations("nav");
  const tf = useTranslations("footer");
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeRef.current?.focus();
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[70] flex flex-col bg-paper lg:hidden"
      role="dialog"
      aria-modal="true"
      aria-label={t("menuLabel")}
    >
      <div className="flex items-center justify-between border-b border-line px-4 py-4">
        <Wordmark />
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          aria-label={t("close")}
          className="inline-flex h-10 w-10 items-center justify-center text-ink transition-colors hover:bg-cloud"
        >
          <CloseIcon />
        </button>
      </div>

      <nav aria-label={t("primary")} className="flex-1 overflow-y-auto px-4 py-4">
        <div className="mb-6">
          <SearchBox onNavigate={onClose} />
        </div>
        <ul className="flex flex-col">
          {NAV_LINKS.map((link) => (
            <li key={link.key} className="border-b border-line">
              <Link
                href={`/${link.slug}`}
                onClick={onClose}
                className="display flex items-center justify-between py-5 text-3xl text-ink"
              >
                {t(`links.${link.key}`)}
              </Link>
            </li>
          ))}
        </ul>

        <div className="mt-8 flex flex-col gap-4">
          <Link
            href="/account"
            onClick={onClose}
            className="inline-flex items-center gap-3 font-mono text-sm uppercase tracking-[0.14em] text-ink"
          >
            <UserIcon /> {t("account")}
          </Link>
        </div>

        {/* Help links customers look for before buying (also in the footer). */}
        <ul className="mt-8 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-line pt-6">
          {HELP_LINKS.map((key) => {
            const link = FOOTER_SUPPORT.find((l) => l.key === key)!;
            return (
              <li key={key}>
                <Link href={`/${link.slug}`} onClick={onClose} className="text-sm text-mute transition-colors hover:text-ink">
                  {tf(`links.${key}`)}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="border-t border-line px-4 py-5">
        <LocaleSwitcher />
      </div>
    </div>
  );
}
