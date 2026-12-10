"use client";

import { useEffect, useState, useTransition } from "react";
import { useLocale } from "next-intl";
import { usePathname, useRouter } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { CloseIcon } from "@/components/ui/Icons";

const KEY = "k0bra.langHint";

/**
 * The store opens in English for everyone (no auto-detection). When the
 * browser's language is one we have, offer it once — never switch on our own.
 * The copy is written in the TARGET language (the visitor may not read
 * English), so it lives here instead of the current locale's messages.
 */
const COPY: Record<string, { ask: string; yes: string; no: string }> = {
  pt: { ask: "Ver a loja em português?", yes: "Mudar para português", no: "Fechar" },
  es: { ask: "¿Ver la tienda en español?", yes: "Cambiar a español", no: "Cerrar" },
  fr: { ask: "Voir la boutique en français ?", yes: "Passer en français", no: "Fermer" },
};

export function LanguageHint() {
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();
  const [target, setTarget] = useState<string | null>(null);
  const [, start] = useTransition();

  useEffect(() => {
    if (locale !== routing.defaultLocale) return;
    try {
      if (localStorage.getItem(KEY)) return;
    } catch {
      return;
    }
    const langs = navigator.languages?.length ? navigator.languages : [navigator.language];
    const first = (langs[0] || "").slice(0, 2).toLowerCase();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (first in COPY) setTarget(first);
  }, [locale]);

  if (!target) return null;
  const c = COPY[target];
  const dismiss = () => {
    try {
      localStorage.setItem(KEY, "1");
    } catch {
      /* private mode — just hide it for now */
    }
    setTarget(null);
  };

  return (
    <div lang={target} className="border-b border-line bg-cloud">
      <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-2 text-[13px] text-ink sm:px-6">
        <span className="min-w-0 flex-1">{c.ask}</span>
        <button
          type="button"
          onClick={() => {
            dismiss();
            start(() => router.replace(pathname, { locale: target }));
          }}
          className="shrink-0 bg-ink px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.1em] text-on-ink"
        >
          {c.yes}
        </button>
        <button type="button" onClick={dismiss} aria-label={c.no} className="inline-flex h-8 w-8 shrink-0 items-center justify-center text-mute hover:text-ink">
          <CloseIcon width={16} height={16} />
        </button>
      </div>
    </div>
  );
}
