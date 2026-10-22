"use client";

import { useId, useState } from "react";
import { useTranslations } from "next-intl";

/** Track Order — clearly labeled placeholder (no tracking integration). */
export function TrackOrderForm() {
  const t = useTranslations("track");
  const [submitted, setSubmitted] = useState(false);
  const id = useId();

  return (
    <div className="max-w-xl">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setSubmitted(true);
        }}
        className="flex flex-col gap-4 sm:flex-row sm:items-end"
        noValidate
      >
        <label htmlFor={id} className="flex flex-1 flex-col gap-1.5">
          <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-mute">{t("label")}</span>
          <input
            id={id}
            type="text"
            placeholder={t("placeholder")}
            className="h-12 border border-line-strong bg-card px-3 text-sm text-ink focus:outline-none focus-visible:outline-2 focus-visible:outline-ink"
          />
        </label>
        <button
          type="submit"
          className="inline-flex h-12 items-center justify-center bg-ink px-6 font-mono text-xs uppercase tracking-[0.16em] text-on-ink transition-colors hover:bg-ink-2"
        >
          {t("cta")}
        </button>
      </form>

      {submitted && (
        <div role="status" className="mt-6 border border-line bg-cloud p-5">
          <p className="text-sm text-ink">{t("notConfigured")}</p>
          <p className="mt-2 text-xs leading-relaxed text-faint">{t("note")}</p>
        </div>
      )}
    </div>
  );
}
