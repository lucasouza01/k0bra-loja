"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { savePayoutAction } from "@/app/[locale]/(store)/partner/actions";
import { PAYOUT_METHODS } from "@/data/affiliate";

const field =
  "h-11 w-full border border-line bg-card px-3 text-sm text-ink placeholder:text-faint focus:border-ink focus:outline-none";

/** Where the partner wants to be paid. Optional — filled in whenever they like. */
export function PayoutDetailsForm({
  token,
  initial,
}: {
  token: string;
  initial: { email: string; method: string; details: string };
}) {
  const t = useTranslations("partner.details");
  const [email, setEmail] = useState(initial.email);
  const [method, setMethod] = useState(initial.method || "iban");
  const [details, setDetails] = useState(initial.details);
  const [status, setStatus] = useState<null | "ok" | "invalid">(null);
  const [pending, start] = useTransition();

  return (
    <form
      className="mt-10 max-w-2xl border border-line bg-card p-6"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const res = await savePayoutAction(token, { email, method, details });
          setStatus(res === "ok" ? "ok" : "invalid");
        });
      }}
    >
      <h2 className="display text-2xl text-ink">{t("title")}</h2>
      <p className="mt-2 text-sm leading-relaxed text-mute">{t("intro")}</p>
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5 sm:col-span-2">
          <span className="eyebrow text-faint">{t("email")}</span>
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className={field} />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="eyebrow text-faint">{t("method")}</span>
          <select value={method} onChange={(e) => setMethod(e.target.value)} className={field}>
            {PAYOUT_METHODS.map((m) => (
              <option key={m} value={m}>
                {t(`methods.${m}`)}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="eyebrow text-faint">{t("details")}</span>
          <input
            required
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            placeholder={t(`placeholders.${method}` as "placeholders.iban")}
            className={field}
          />
        </label>
      </div>
      <p className="mt-4 text-[12px] text-faint">{t("selfNote")}</p>
      <div className="mt-5 flex items-center gap-4">
        <button
          type="submit"
          disabled={pending}
          className="inline-flex h-11 items-center justify-center border border-ink bg-ink px-6 font-mono text-xs uppercase tracking-[0.14em] text-on-ink transition-colors hover:bg-ink-2 disabled:opacity-50"
        >
          {pending ? t("saving") : t("save")}
        </button>
        {status === "ok" && <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink">{t("saved")}</span>}
        {status === "invalid" && <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#b42318]">{t("invalid")}</span>}
      </div>
    </form>
  );
}
