"use client";

import { useEffect, useState } from "react";
import { useTranslations, useLocale } from "next-intl";
import { CheckIcon, BoxIcon, TruckIcon } from "@/components/ui/Icons";
import { cn } from "@/lib/cn";

const STAGES = [
  { key: "ordered", icon: CheckIcon, range: [0, 0] as const },
  { key: "ready", icon: BoxIcon, range: [0, 2] as const },
  { key: "delivered", icon: TruckIcon, range: [7, 15] as const },
];

/**
 * Estimated delivery timeline, computed from today:
 *  - Ordered: today
 *  - Order ready: today … +2 days
 *  - Delivered: +7 … +15 days
 * Dates are computed client-side (after mount) to avoid SSR/timezone hydration
 * mismatches. These are ESTIMATES — clearly labelled, never a guaranteed date
 * or a real carrier confirmation (there is no shipping integration).
 */
export function DeliveryTimeline() {
  const t = useTranslations("deliveryEstimate");
  const locale = useLocale();
  const [dates, setDates] = useState<string[] | null>(null);

  useEffect(() => {
    const fmt = new Intl.DateTimeFormat(locale, { month: "short", day: "numeric" });
    const at = (n: number) => {
      const d = new Date();
      d.setDate(d.getDate() + n);
      return d;
    };
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDates(
      STAGES.map((s) => {
        const [a, b] = s.range;
        return a === b ? fmt.format(at(a)) : `${fmt.format(at(a))} – ${fmt.format(at(b))}`;
      }),
    );
  }, [locale]);

  return (
    <div className="mt-8 rounded-2xl border border-line bg-card p-5">
      <p className="eyebrow mb-5 text-mute">{t("title")}</p>
      <ol className="relative space-y-6">
        <span className="absolute bottom-5 left-[17px] top-5 w-px bg-line" aria-hidden />
        {STAGES.map((s, i) => {
          const Icon = s.icon;
          return (
            <li key={s.key} className="relative flex items-start gap-3.5">
              <span
                className={cn(
                  "relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border",
                  i === 0 ? "border-ink bg-ink text-on-ink" : "border-line bg-card text-ink",
                )}
              >
                <Icon width={16} height={16} />
              </span>
              <div className="pt-0.5">
                <p className="text-sm font-semibold text-ink">{t(s.key)}</p>
                <p className="min-h-[18px] text-[13px] text-mute">{dates ? dates[i] : ""}</p>
              </div>
            </li>
          );
        })}
      </ol>
      <p className="mt-5 text-[11px] leading-relaxed text-faint">{t("note")}</p>
    </div>
  );
}
