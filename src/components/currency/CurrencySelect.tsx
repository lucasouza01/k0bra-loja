"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";

const COOKIE = "k0bra.currency";

/**
 * Footer selector for the approximate-price currency. "Auto" follows the
 * visitor's country; "EUR" shows euro only; any other code is remembered for a
 * year (cookie). Prices are always charged in EUR.
 */
export function CurrencySelect({ options, current, chosen }: { options: string[]; current: string | null; chosen: boolean }) {
  const t = useTranslations("currency");
  const router = useRouter();
  if (options.length === 0) return null;
  const value = chosen ? (current ?? "EUR") : "auto";

  function change(v: string) {
    try {
      document.cookie =
        v === "auto"
          ? `${COOKIE}=; path=/; max-age=0; samesite=lax`
          : `${COOKIE}=${v}; path=/; max-age=31536000; samesite=lax`;
    } catch {
      /* cookies blocked — nothing to remember */
    }
    router.refresh();
  }

  return (
    <label className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.12em] text-on-ink-mute">
      <span>{t("label")}</span>
      <select
        value={value}
        onChange={(e) => change(e.target.value)}
        className="h-9 border border-white/20 bg-transparent px-2 font-mono text-[11px] text-on-ink focus:outline-none focus-visible:outline-2 focus-visible:outline-on-ink"
      >
        <option value="auto" className="text-black">{t("auto")}</option>
        <option value="EUR" className="text-black">{t("euroOnly")}</option>
        {options.map((c) => (
          <option key={c} value={c} className="text-black">
            {c}
          </option>
        ))}
      </select>
    </label>
  );
}
