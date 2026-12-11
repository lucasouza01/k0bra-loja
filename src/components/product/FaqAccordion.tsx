"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { FAQ_KEYS } from "@/lib/faq";
import { PlusIcon, MinusIcon } from "@/components/ui/Icons";
import { cn } from "@/lib/cn";

/** FAQ accordion. Policy copy comes from the message files (configurable).
 * `keys` picks the questions; `compact` = tighter rows, all closed at first. */
export function FaqAccordion({
  keys = FAQ_KEYS,
  compact = false,
}: {
  keys?: readonly (typeof FAQ_KEYS)[number][];
  compact?: boolean;
}) {
  const t = useTranslations("faq");
  const [open, setOpen] = useState<string | null>(compact ? null : keys[0]);

  return (
    <div className="border-t border-line">
      {keys.map((key) => {
        const isOpen = open === key;
        return (
          <div key={key} className="border-b border-line">
            <h3>
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setOpen(isOpen ? null : key)}
                className={cn("flex w-full items-center justify-between gap-4 text-left", compact ? "py-3.5" : "py-5")}
              >
                <span className={cn("font-mono uppercase tracking-[0.1em] text-ink", compact ? "text-xs" : "text-sm")}>
                  {t(`items.${key}.q`)}
                </span>
                {isOpen ? (
                  <MinusIcon width={compact ? 15 : 18} height={compact ? 15 : 18} className="shrink-0 text-ink" />
                ) : (
                  <PlusIcon width={compact ? 15 : 18} height={compact ? 15 : 18} className="shrink-0 text-ink" />
                )}
              </button>
            </h3>
            {isOpen && (
              <p className={cn("max-w-2xl leading-relaxed text-mute", compact ? "pb-4 text-[13px]" : "pb-6 text-sm")}>
                {t(`items.${key}.a`)}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}
