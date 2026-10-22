"use client";

import { useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { NAV_LINKS } from "@/lib/nav";
import { Wordmark } from "./Wordmark";
import { LocaleCurrencySelector } from "./LocaleCurrencySelector";
import { CloseIcon, SearchIcon, UserIcon } from "@/components/ui/Icons";

/**
 * Full-screen mobile navigation. Opened from the navbar hamburger. Locks body
 * scroll while open, closes on Escape, and moves focus to the close button on
 * open for keyboard users.
 */
export function MobileMenu({ onClose }: { onClose: () => void }) {
  const t = useTranslations("nav");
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
      className="fixed inset-0 z-[70] flex flex-col bg-ink lg:hidden"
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
          className="inline-flex h-10 w-10 items-center justify-center border border-line-bright text-bone transition-colors hover:border-bone"
        >
          <CloseIcon />
        </button>
      </div>

      <nav aria-label={t("primary")} className="flex-1 overflow-y-auto px-4 py-6">
        <ul className="flex flex-col">
          {NAV_LINKS.map((link) => (
            <li key={link.key} className="border-b border-line">
              <Link
                href={`/${link.slug}`}
                onClick={onClose}
                className="display flex items-center justify-between py-4 text-3xl text-bone transition-colors hover:text-accent"
              >
                {t(`links.${link.key}`)}
              </Link>
            </li>
          ))}
        </ul>

        {/* Search / account are UI placeholders in Phase 1 (no routes yet). */}
        <div className="mt-8 flex flex-col gap-4">
          <button
            type="button"
            className="inline-flex items-center gap-3 font-mono text-sm uppercase tracking-[0.12em] text-bone transition-colors hover:text-accent"
          >
            <SearchIcon /> {t("search")}
          </button>
          <button
            type="button"
            className="inline-flex items-center gap-3 font-mono text-sm uppercase tracking-[0.12em] text-bone transition-colors hover:text-accent"
          >
            <UserIcon /> {t("account")}
          </button>
        </div>
      </nav>

      <div className="border-t border-line px-4 py-5">
        <LocaleCurrencySelector />
      </div>
    </div>
  );
}
