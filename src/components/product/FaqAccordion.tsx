"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { FAQ_KEYS } from "@/lib/faq";
import { PlusIcon, MinusIcon } from "@/components/ui/Icons";

/** Compact FAQ accordion. Policy copy comes from the message files (configurable). */
export function FaqAccordion() {
  const t = useTranslations("faq");
  const [open, setOpen] = useState<string | null>(FAQ_KEYS[0]);

  return (
    <div className="border-t border-line">
      {FAQ_KEYS.map((key) => {
        const isOpen = open === key;
        return (
          <div key={key} className="border-b border-line">
            <h3>
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setOpen(isOpen ? null : key)}
                className="flex w-full items-center justify-between gap-4 py-5 text-left"
              >
                <span className="font-mono text-sm uppercase tracking-[0.1em] text-ink">
                  {t(`items.${key}.q`)}
                </span>
                {isOpen ? (
                  <MinusIcon width={18} height={18} className="shrink-0 text-ink" />
                ) : (
                  <PlusIcon width={18} height={18} className="shrink-0 text-ink" />
                )}
              </button>
            </h3>
            {isOpen && (
              <p className="max-w-2xl pb-6 text-sm leading-relaxed text-mute">
                {t(`items.${key}.a`)}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}
