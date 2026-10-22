"use client";

import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  useTransition,
} from "react";
import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { CURRENCIES, type Currency } from "@/lib/currencies";
import {
  getCurrencySnapshot,
  getCurrencyServerSnapshot,
  setCurrency as persistCurrency,
  subscribeCurrency,
} from "@/lib/currency-store";
import { ChevronDownIcon, GlobeIcon, CheckIcon } from "@/components/ui/Icons";
import { cn } from "@/lib/cn";

const LOCALE_LABELS: Record<string, string> = {
  en: "English",
  pt: "Português",
  es: "Español",
  fr: "Français",
};

/**
 * Combined language + currency selector. Switching language performs a
 * locale-aware client navigation that preserves the current path. Switching
 * currency only *stores* the choice (cookie + localStorage) — Phase 1 does no
 * conversion. Keyboard accessible: the trigger is a native button, Escape
 * closes the panel, and a click outside dismisses it.
 */
export function LocaleCurrencySelector({ className }: { className?: string }) {
  const t = useTranslations("selector");
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [open, setOpen] = useState(false);
  const currency = useSyncExternalStore(
    subscribeCurrency,
    getCurrencySnapshot,
    getCurrencyServerSnapshot,
  );
  const wrapRef = useRef<HTMLDivElement>(null);

  // Close on outside click / Escape.
  useEffect(() => {
    if (!open) return;
    function onClick(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function selectLocale(next: string) {
    setOpen(false);
    if (next === locale) return;
    startTransition(() => {
      // `pathname` is the current path without the locale prefix.
      router.replace(pathname, { locale: next });
    });
  }

  function selectCurrency(next: Currency) {
    persistCurrency(next);
  }

  return (
    <div ref={wrapRef} className={cn("relative", className)}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="true"
        aria-expanded={open}
        aria-label={t("trigger")}
        className="inline-flex h-10 items-center gap-1.5 border border-line-bright px-3 font-mono text-xs uppercase tracking-[0.1em] text-bone transition-colors hover:border-bone disabled:opacity-60"
        disabled={isPending}
      >
        <GlobeIcon width={16} height={16} />
        <span>
          {locale.toUpperCase()} / {currency}
        </span>
        <ChevronDownIcon
          width={14}
          height={14}
          className={cn("transition-transform", open && "rotate-180")}
        />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 z-50 mt-2 w-64 border border-line-bright bg-ink-800 p-4 shadow-2xl shadow-black/60"
        >
          <fieldset className="mb-4">
            <legend className="mb-2 font-mono text-[11px] uppercase tracking-[0.18em] text-bone-dim">
              {t("language")}
            </legend>
            <ul className="flex flex-col">
              {routing.locales.map((loc) => (
                <li key={loc}>
                  <button
                    type="button"
                    role="menuitemradio"
                    aria-checked={loc === locale}
                    onClick={() => selectLocale(loc)}
                    className="flex w-full items-center justify-between px-2 py-2 text-left text-sm text-bone transition-colors hover:bg-ink-700"
                  >
                    <span>
                      <span className="font-mono text-xs text-bone-dim">
                        {loc.toUpperCase()}
                      </span>{" "}
                      {LOCALE_LABELS[loc]}
                    </span>
                    {loc === locale && (
                      <CheckIcon width={16} height={16} className="text-accent" />
                    )}
                  </button>
                </li>
              ))}
            </ul>
          </fieldset>

          <fieldset>
            <legend className="mb-2 font-mono text-[11px] uppercase tracking-[0.18em] text-bone-dim">
              {t("currency")}
            </legend>
            <div className="grid grid-cols-3 gap-2">
              {CURRENCIES.map((cur) => (
                <button
                  key={cur}
                  type="button"
                  role="menuitemradio"
                  aria-checked={cur === currency}
                  onClick={() => selectCurrency(cur)}
                  className={cn(
                    "border px-2 py-2 font-mono text-xs transition-colors",
                    cur === currency
                      ? "border-accent bg-accent text-ink"
                      : "border-line-bright text-bone hover:border-bone",
                  )}
                >
                  {cur}
                </button>
              ))}
            </div>
          </fieldset>
        </div>
      )}
    </div>
  );
}
