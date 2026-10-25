"use client";

import { useTranslations } from "next-intl";

/**
 * Light/dark theme switch. The current theme lives on <html data-theme="…">,
 * set before paint by the no-flash script in the root layout; this button flips
 * it and persists the choice. Icon visibility is driven purely by CSS from the
 * data-theme attribute, so there is no React state and no hydration mismatch.
 */
export function ThemeToggle({ className, label = false }: { className?: string; label?: boolean }) {
  const t = useTranslations("nav");

  function toggle() {
    const el = document.documentElement;
    const next = el.getAttribute("data-theme") === "dark" ? "light" : "dark";
    el.setAttribute("data-theme", next);
    try {
      localStorage.setItem("k0bra.theme", next);
    } catch {
      /* storage unavailable — theme still applies for this session */
    }
  }

  return (
    <button type="button" onClick={toggle} aria-label={t("theme")} title={t("theme")} className={className}>
      {/* Sun (shown in light mode) */}
      <svg className="theme-icon-light" width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" aria-hidden>
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M19.1 4.9l-1.4 1.4M6.3 17.7l-1.4 1.4" />
      </svg>
      {/* Moon (shown in dark mode) */}
      <svg className="theme-icon-dark" width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" />
      </svg>
      {label && <span>{t("theme")}</span>}
    </button>
  );
}
