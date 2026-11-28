"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { useCart } from "@/cart/useCart";

/**
 * Welcome-offer popup (OFFCULTURE-style). Entirely admin-driven: it only
 * appears when the owner has set a title in the Storefront module, and it
 * reveals the owner's real discount code to copy — it does NOT collect email or
 * promise any delivery (the store has no email integration), so nothing is
 * fabricated. Dismissal is remembered per-offer in localStorage so it never
 * nags; a new offer (changed title/code) shows again.
 */
export function PromoPopup({
  title,
  text,
  code,
  imageUrl,
}: {
  title?: string | null;
  text?: string | null;
  code?: string | null;
  imageUrl?: string | null;
}) {
  const t = useTranslations("promo");
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  // A code is already in the bag (e.g. from a partner link) → don't offer a
  // competing one that would replace it.
  const { promo } = useCart();

  // A signature so a changed offer re-shows after a previous dismissal.
  const sig = `${title ?? ""}|${code ?? ""}`;
  const storageKey = "k0bra.promo";

  useEffect(() => {
    if (!title) return;
    let dismissed = "";
    try {
      dismissed = localStorage.getItem(storageKey) ?? "";
    } catch {
      /* private mode / blocked storage */
    }
    if (dismissed === sig) return;
    const id = setTimeout(() => setOpen(true), 1200);
    return () => clearTimeout(id);
  }, [title, sig]);

  if (!title || !open || promo) return null;

  const close = () => {
    setOpen(false);
    try {
      localStorage.setItem(storageKey, sig);
    } catch {
      /* ignore */
    }
  };

  const copy = async () => {
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      /* clipboard blocked — the code is still visible to type manually */
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <button type="button" aria-label={t("close")} onClick={close} className="absolute inset-0 bg-black/70 backdrop-blur-sm" />

      <div className="band relative grid w-full max-w-3xl overflow-hidden border border-line-dark bg-ink text-on-ink shadow-2xl sm:grid-cols-[1.1fr_0.9fr]">
        <button
          type="button"
          aria-label={t("close")}
          onClick={close}
          className="absolute right-3 top-3 z-10 inline-flex h-8 w-8 items-center justify-center rounded-full text-on-ink-mute transition-colors hover:bg-white/10 hover:text-on-ink"
        >
          ✕
        </button>

        <div className="flex flex-col justify-center gap-4 p-8 sm:p-10">
          <h2 className="display text-3xl text-on-ink sm:text-4xl">{title}</h2>
          {text && <p className="max-w-sm text-sm leading-relaxed text-on-ink-mute">{text}</p>}

          {code && (
            <div>
              <p className="eyebrow mb-2 text-on-ink-mute">{t("codeLabel")}</p>
              <div className="flex items-stretch border border-line-dark">
                <span className="flex flex-1 items-center px-4 font-mono text-base uppercase tracking-[0.18em] text-on-ink">
                  {code}
                </span>
                <button
                  type="button"
                  onClick={copy}
                  className="shrink-0 bg-on-ink px-5 font-mono text-[11px] uppercase tracking-[0.14em] text-ink transition-opacity hover:opacity-90"
                >
                  {copied ? t("copied") : t("copy")}
                </button>
              </div>
              <p className="mt-2 font-mono text-[10px] uppercase tracking-[0.1em] text-on-ink-mute">{t("applyNote")}</p>
            </div>
          )}

          <Link
            href="/jerseys"
            onClick={close}
            className="mt-1 inline-flex h-11 w-fit items-center justify-center rounded-full bg-on-ink px-7 text-sm font-semibold text-ink transition-opacity hover:opacity-90"
          >
            {t("shopNow")}
          </Link>
        </div>

        {imageUrl ? (
          <div className="relative hidden min-h-[260px] sm:block">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={imageUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />
          </div>
        ) : (
          <div className="hidden bg-cloud sm:block" aria-hidden />
        )}
      </div>
    </div>
  );
}
