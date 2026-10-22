"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { ChevronDownIcon, GlobeIcon, CheckIcon } from "@/components/ui/Icons";
import { cn } from "@/lib/cn";

const LABELS: Record<string, string> = {
  en: "English",
  pt: "Português",
  es: "Español",
  fr: "Français",
};

/**
 * Language switcher (footer / mobile menu). Performs a locale-aware client
 * navigation that preserves the current path. Keyboard accessible.
 */
export function LocaleSwitcher({ tone = "light" }: { tone?: "light" | "ink" }) {
  const t = useTranslations("selector");
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onClick(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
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

  function select(next: string) {
    setOpen(false);
    if (next === locale) return;
    startTransition(() => router.replace(pathname, { locale: next }));
  }

  const onDark = tone === "light";
  const trigger = cn(
    "inline-flex h-10 items-center gap-2 border px-3 font-mono text-xs uppercase tracking-[0.12em] transition-colors",
    onDark
      ? "border-line-dark text-on-ink hover:border-on-ink"
      : "border-line-strong text-ink hover:bg-ink hover:text-on-ink",
  );

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="true"
        aria-expanded={open}
        aria-label={t("trigger")}
        disabled={isPending}
        className={trigger}
      >
        <GlobeIcon width={16} height={16} />
        {locale.toUpperCase()}
        <ChevronDownIcon width={14} height={14} className={cn("transition-transform", open && "rotate-180")} />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute bottom-full right-0 z-50 mb-2 w-52 border border-line bg-card p-2 shadow-xl shadow-black/5"
        >
          <p className="eyebrow px-2 py-1 text-faint">{t("language")}</p>
          <ul className="flex flex-col">
            {routing.locales.map((loc) => (
              <li key={loc}>
                <button
                  type="button"
                  role="menuitemradio"
                  aria-checked={loc === locale}
                  onClick={() => select(loc)}
                  className="flex w-full items-center justify-between px-2 py-2 text-left text-sm text-ink transition-colors hover:bg-cloud"
                >
                  <span>
                    <span className="font-mono text-xs text-faint">{loc.toUpperCase()}</span> {LABELS[loc]}
                  </span>
                  {loc === locale && <CheckIcon width={16} height={16} />}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
