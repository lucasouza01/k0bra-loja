"use client";

import { useId, useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowRightIcon, CheckIcon } from "@/components/ui/Icons";
import { cn } from "@/lib/cn";

/**
 * Newsletter signup — UI only. Phase 1 does not submit anywhere; on submit it
 * just shows a confirmation message. Fully labelled for assistive tech.
 */
export function NewsletterForm({
  variant = "dark",
  className,
}: {
  variant?: "dark" | "bare";
  className?: string;
}) {
  const t = useTranslations("newsletter");
  const [done, setDone] = useState(false);
  const inputId = useId();

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setDone(true);
  }

  if (done) {
    return (
      <p
        role="status"
        className={cn(
          "inline-flex items-center gap-2 font-mono text-sm text-accent",
          className,
        )}
      >
        <CheckIcon width={18} height={18} />
        {t("success")}
      </p>
    );
  }

  return (
    <form onSubmit={onSubmit} className={cn("w-full", className)} noValidate>
      <label htmlFor={inputId} className="sr-only">
        {t("label")}
      </label>
      <div className="flex w-full items-stretch border border-line-bright bg-ink/40 focus-within:border-bone">
        <input
          id={inputId}
          type="email"
          required
          autoComplete="email"
          placeholder={t("placeholder")}
          className="h-12 w-full bg-transparent px-4 text-sm text-bone placeholder:text-bone-faint focus:outline-none"
        />
        <button
          type="submit"
          aria-label={t("submit")}
          className={cn(
            "inline-flex h-12 shrink-0 items-center justify-center gap-2 px-4 font-mono text-xs uppercase tracking-[0.12em] transition-colors",
            variant === "dark"
              ? "bg-accent text-ink hover:bg-accent-dim"
              : "bg-bone text-ink hover:bg-white",
          )}
        >
          <span className="hidden sm:inline">{t("submit")}</span>
          <ArrowRightIcon width={16} height={16} />
        </button>
      </div>
    </form>
  );
}
