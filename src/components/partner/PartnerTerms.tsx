"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { acceptTermsAction } from "@/app/[locale]/(store)/partner/actions";
import { AFFILIATE } from "@/data/affiliate";

/** The programme rules; the partner must accept them before seeing the code. */
export function PartnerTerms({ token }: { token: string }) {
  const t = useTranslations("partner.terms");
  const router = useRouter();
  const [checked, setChecked] = useState(false);
  const [pending, start] = useTransition();
  const rules = ["r1", "r2", "r3", "r4", "r5", "r6"] as const;

  return (
    <div className="mt-10 max-w-2xl border border-line bg-card p-6 sm:p-8">
      <h2 className="display text-2xl text-ink">{t("title")}</h2>
      <p className="mt-3 text-sm leading-relaxed text-mute">
        {t("intro", { pct: AFFILIATE.discountPct, eur: AFFILIATE.commissionEur })}
      </p>
      <ol className="mt-6 space-y-3">
        {rules.map((r, i) => (
          <li key={r} className="flex gap-3 text-sm leading-relaxed text-ink">
            <span className="font-mono text-xs text-faint">{String(i + 1).padStart(2, "0")}</span>
            <span>{t(r, { days: AFFILIATE.holdDays, min: AFFILIATE.minPayoutEur, day: AFFILIATE.payoutDay })}</span>
          </li>
        ))}
      </ol>
      <label className="mt-7 flex items-start gap-3">
        <input
          type="checkbox"
          checked={checked}
          onChange={(e) => setChecked(e.target.checked)}
          className="mt-0.5 h-4 w-4 accent-[var(--color-ink)]"
        />
        <span className="text-sm text-ink">{t("agree")}</span>
      </label>
      <button
        type="button"
        disabled={!checked || pending}
        onClick={() =>
          start(async () => {
            await acceptTermsAction(token);
            router.refresh();
          })
        }
        className="mt-6 inline-flex h-11 items-center justify-center border border-ink bg-ink px-6 font-mono text-xs uppercase tracking-[0.14em] text-on-ink transition-colors hover:bg-ink-2 disabled:opacity-50"
      >
        {pending ? t("accepting") : t("accept")}
      </button>
    </div>
  );
}
