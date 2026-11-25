"use client";

import { useFormatter, useTranslations } from "next-intl";
import { CopyButton } from "./CopyButton";
import { PerformancePanel } from "./PerformancePanel";
import { PERIODS, type AFFILIATE, type DailyPoint, type PeriodKey } from "@/data/affiliate";

/**
 * The partner's own dashboard: their code + link, how to promote without
 * showing their face, a ready caption, performance over time and the next
 * payment. No per-order values and no customer data are ever shown.
 */
export function PartnerDashboard({
  code,
  link,
  series,
  today,
  firstDay,
  paidOrders,
  nextPayout,
  paidOutEur,
  rules,
}: {
  code: string;
  link: string;
  series: DailyPoint[];
  today: string;
  firstDay: string;
  paidOrders: number;
  nextPayout: { date: string; amountEur: number; ready: boolean };
  paidOutEur: number;
  rules: typeof AFFILIATE;
}) {
  const t = useTranslations("partner");
  const format = useFormatter();
  const caption = t("promote.captionText", { code, pct: rules.discountPct, link });
  const payoutDate = format.dateTime(new Date(`${nextPayout.date}T12:00:00Z`), { day: "numeric", month: "long" });

  return (
    <div className="mt-10 space-y-10">
      {/* Code + link */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="border border-ink bg-card p-6">
          <p className="eyebrow text-faint">{t("code.title")}</p>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <p className="font-mono text-3xl font-semibold tracking-[0.08em] text-ink">{code}</p>
            <CopyButton text={code} label={t("code.copy")} done={t("code.copied")} />
          </div>
          <p className="mt-3 text-sm text-mute">
            {t("code.discount", { pct: rules.discountPct })} · {t("code.commission", { eur: rules.commissionEur })}
          </p>
        </div>
        <div className="border border-line bg-card p-6">
          <p className="eyebrow text-faint">{t("code.link")}</p>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <p className="min-w-0 break-all font-mono text-sm text-ink">{link}</p>
            <CopyButton text={link} label={t("code.copy")} done={t("code.copied")} />
          </div>
          <p className="mt-3 text-sm text-mute">{t("code.linkHint", { days: rules.refDays })}</p>
        </div>
      </div>

      {/* Performance */}
      <div>
        <h2 className="display text-2xl text-ink">{t("metrics.title")}</h2>
        <PerformancePanel
          className="mt-4"
          series={series}
          today={today}
          firstDay={firstDay}
          labels={{
            periods: Object.fromEntries(PERIODS.map((p) => [p, t(`metrics.${p}`)])) as Record<PeriodKey, string>,
            visits: t("metrics.visits"),
            conversion: t("metrics.conversion"),
            orders: t("metrics.orders"),
            vsPrev: t("metrics.vsPrev"),
            perDay: t("metrics.perDay"),
            note: t("metrics.note"),
          }}
        />
      </div>

      {/* Next payment */}
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="border border-ink bg-card p-6 lg:col-span-2">
          <p className="eyebrow text-faint">{t("payout.title")}</p>
          {nextPayout.ready ? (
            <p className="mt-3 text-3xl font-semibold tracking-tight text-ink">
              {t("payout.ready", { amount: nextPayout.amountEur, date: payoutDate })}
            </p>
          ) : (
            <p className="mt-3 text-base text-ink">{t("payout.accumulating", { min: rules.minPayoutEur })}</p>
          )}
          <p className="mt-3 text-[13px] leading-relaxed text-mute">
            {t("payout.howItWorks", { days: rules.holdDays, day: rules.payoutDay })}
          </p>
        </div>
        <div className="border border-line bg-card p-6">
          <p className="eyebrow text-faint">{t("payout.totals")}</p>
          <p className="mt-3 text-sm text-ink">{t("payout.paidOrders", { count: paidOrders })}</p>
          <p className="mt-1 text-sm text-ink">{t("payout.paidOut", { amount: paidOutEur })}</p>
        </div>
      </div>

      {/* How to promote */}
      <div>
        <h2 className="display text-2xl text-ink">{t("promote.title")}</h2>
        <ul className="mt-4 grid gap-3 sm:grid-cols-3">
          {(["bio", "caption", "story"] as const).map((k) => (
            <li key={k} className="border border-line bg-card p-5">
              <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink">{t(`promote.${k}Title`)}</p>
              <p className="mt-2 text-sm leading-relaxed text-mute">{t(`promote.${k}`, { code })}</p>
            </li>
          ))}
        </ul>
        <div className="mt-4 border border-line bg-cloud p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink">{t("promote.captionReady")}</p>
            <CopyButton text={caption} label={t("code.copy")} done={t("code.copied")} />
          </div>
          <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-ink">{caption}</p>
        </div>
      </div>
    </div>
  );
}
