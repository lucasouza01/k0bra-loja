"use client";

import { useId, useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowRightIcon, CheckIcon } from "@/components/ui/Icons";
import { cn } from "@/lib/cn";

/**
 * Newsletter signup — UI only. On submit it just shows a confirmation. `tone`
 * adapts it for charcoal ("onDark") vs light surfaces. Fully labelled.
 */
export function NewsletterForm({
  tone = "light",
  className,
}: {
  tone?: "light" | "onDark";
  className?: string;
}) {
  const t = useTranslations("newsletter");
  const [done, setDone] = useState(false);
  const inputId = useId();
  const onDark = tone === "onDark";

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setDone(true);
  }

  if (done) {
    return (
      <p
        role="status"
        className={cn(
          "inline-flex items-center gap-2 font-mono text-sm",
          onDark ? "text-on-ink" : "text-ink",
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
      <div
        className={cn(
          "flex w-full items-stretch border",
          onDark ? "border-line-dark focus-within:border-on-ink" : "border-line-strong",
        )}
      >
        <input
          id={inputId}
          type="email"
          required
          autoComplete="email"
          placeholder={t("placeholder")}
          className={cn(
            "h-12 w-full bg-transparent px-4 text-sm focus:outline-none",
            onDark ? "text-on-ink placeholder:text-on-ink-mute" : "text-ink placeholder:text-faint",
          )}
        />
        <button
          type="submit"
          aria-label={t("submit")}
          className={cn(
            "inline-flex h-12 shrink-0 items-center justify-center gap-2 px-5 font-mono text-xs uppercase tracking-[0.12em] transition-colors",
            onDark ? "bg-paper text-ink hover:bg-cloud" : "bg-ink text-on-ink hover:bg-ink-2",
          )}
        >
          <span className="hidden sm:inline">{t("submit")}</span>
          <ArrowRightIcon width={16} height={16} />
        </button>
      </div>
    </form>
  );
}
