"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { SearchIcon } from "@/components/ui/Icons";

/**
 * Search input that navigates to /search?q=… on submit. Used on the search page
 * and inside the navbar's search overlay.
 */
export function SearchBox({
  initialQuery = "",
  autoFocus = false,
  onNavigate,
}: {
  initialQuery?: string;
  autoFocus?: boolean;
  /** Called after a successful submit (e.g. to close the navbar overlay). */
  onNavigate?: () => void;
}) {
  const t = useTranslations("search");
  const router = useRouter();
  const [value, setValue] = useState(initialQuery);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const q = value.trim();
    if (!q) return;
    router.push(`/search?q=${encodeURIComponent(q)}`);
    onNavigate?.();
  }

  return (
    <form onSubmit={submit} role="search" className="flex items-center gap-2">
      <div className="relative flex-1">
        <SearchIcon
          width={16}
          height={16}
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint"
        />
        <input
          type="search"
          autoFocus={autoFocus}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder={t("placeholder")}
          aria-label={t("title")}
          className="h-12 w-full border border-line-strong bg-card pl-9 pr-3 text-sm text-ink focus:outline-none focus-visible:outline-2 focus-visible:outline-ink"
        />
      </div>
      <button
        type="submit"
        className="h-12 shrink-0 bg-ink px-5 font-mono text-[11px] uppercase tracking-[0.14em] text-on-ink transition-colors hover:bg-ink-2"
      >
        {t("submit")}
      </button>
    </form>
  );
}
