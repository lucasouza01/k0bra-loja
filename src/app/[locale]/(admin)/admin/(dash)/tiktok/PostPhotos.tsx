"use client";

import { useEffect, useState } from "react";
import { sized } from "./sized";

/**
 * A post's thumbnail; tapping it opens every photo of the post full-screen
 * (cover first). Used on the TikTok and Instagram queue rows.
 */
export function PostPhotos({ urls, className }: { urls: string[]; className: string }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!urls.length) return null;
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="relative shrink-0" aria-label={`Ver as ${urls.length} fotos`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={sized(urls[0], 240)} alt="" loading="lazy" decoding="async" className={className} />
        {urls.length > 1 && (
          <span className="absolute right-1 bottom-1 rounded bg-black/70 px-1 font-mono text-[10px] text-white">{urls.length}</span>
        )}
      </button>
      {open && (
        <div role="dialog" aria-modal="true" aria-label="Fotos do post" className="fixed inset-0 z-50 flex flex-col bg-black/95" onClick={() => setOpen(false)}>
          <div className="flex items-center justify-between px-4 py-3 text-white">
            <span className="font-mono text-[12px]">{urls.length} fotos</span>
            <button type="button" onClick={() => setOpen(false)} className="h-9 rounded-md border border-white/30 px-3 text-[13px]">
              Fechar ✕
            </button>
          </div>
          <div className="flex-1 overflow-y-auto px-4 pb-6">
            <div className="mx-auto grid max-w-5xl grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3" onClick={(e) => e.stopPropagation()}>
              {urls.map((u, i) => (
                <figure key={u} className="relative">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={sized(u, 720)} decoding="async" alt={i === 0 ? "Capa" : `Foto ${i + 1}`} loading="lazy" className="w-full rounded-md bg-white/5" />
                  <figcaption className="absolute top-2 left-2 rounded bg-black/70 px-1.5 py-0.5 font-mono text-[11px] text-white">
                    {i === 0 ? "Capa" : i + 1}
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
