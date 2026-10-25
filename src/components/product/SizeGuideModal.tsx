"use client";

import { useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import { SIZE_GUIDE } from "@/lib/faq";
import { CloseIcon } from "@/components/ui/Icons";

/** Size guide modal — measurement chart in centimetres. */
export function SizeGuideModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useTranslations("sizeGuide");
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label={t("title")}>
      <button type="button" aria-label={t("close")} onClick={onClose} className="absolute inset-0 bg-black/50" tabIndex={-1} />
      <div className="relative w-full max-w-lg border border-line bg-paper p-6 shadow-2xl">
        <div className="flex items-start justify-between">
          <div>
            <p className="eyebrow text-mute">{t("eyebrow")}</p>
            <h2 className="display mt-1 text-2xl text-ink">{t("title")}</h2>
          </div>
          <button ref={closeRef} type="button" onClick={onClose} aria-label={t("close")} className="inline-flex h-9 w-9 items-center justify-center text-ink hover:bg-cloud">
            <CloseIcon />
          </button>
        </div>

        <table className="mt-6 w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-line-strong text-left font-mono text-[11px] uppercase tracking-[0.12em] text-mute">
              <th className="py-2 pr-4 font-medium">{t("size")}</th>
              <th className="py-2 pr-4 font-medium">{t("chest")}</th>
              <th className="py-2 font-medium">{t("length")}</th>
            </tr>
          </thead>
          <tbody>
            {SIZE_GUIDE.map((row) => (
              <tr key={row.size} className="border-b border-line">
                <td className="py-2.5 pr-4 font-mono font-semibold text-ink">{row.size}</td>
                <td className="py-2.5 pr-4 text-mute">{row.chest} cm</td>
                <td className="py-2.5 text-mute">{row.length} cm</td>
              </tr>
            ))}
          </tbody>
        </table>

        <p className="mt-4 text-xs leading-relaxed text-faint">{t("note")}</p>
      </div>
    </div>
  );
}
