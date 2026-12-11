"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { setCarouselCoverAction } from "./actions";
import { toJpeg } from "../tiktok/CarouselTools";
import { sized } from "../tiktok/sized";

export type Pic = { id: string; url: string };

const tile = "relative h-16 w-16 shrink-0 overflow-hidden rounded-md bg-cloud ring-offset-2 transition";
const small =
  "inline-flex h-8 cursor-pointer items-center rounded-md border border-line px-3 font-mono text-[10px] uppercase tracking-[0.1em] text-ink transition-colors hover:bg-cloud disabled:opacity-50";

/** Paste box: "Auto" (the usual rotation) or one cover of the pool, picked before pasting. */
export function CoverChoice({ covers, value, onChange, disabled }: { covers: Pic[]; value: string | null; onChange: (id: string | null) => void; disabled?: boolean }) {
  if (!covers.length) return null;
  return (
    <div className="flex flex-col gap-1.5">
      <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-faint">Capa</p>
      <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          disabled={disabled}
          onClick={() => onChange(null)}
          aria-pressed={value === null}
          className={`${tile} flex items-center justify-center font-mono text-[10px] uppercase tracking-[0.08em] text-ink ${value === null ? "ring-2 ring-ink" : "border border-line"}`}
        >
          Auto
        </button>
        {covers.map((c) => (
          <button
            key={c.id}
            type="button"
            disabled={disabled}
            onClick={() => onChange(c.id)}
            aria-pressed={value === c.id}
            aria-label="Usar esta capa"
            className={`${tile} ${value === c.id ? "ring-2 ring-ink" : "opacity-80 hover:opacity-100"}`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={sized(c.url, 160)} alt="" loading="lazy" className="h-full w-full object-cover" />
          </button>
        ))}
      </div>
    </div>
  );
}

/** Queue → "Mudar capa" of a carousel: a pool cover, one of its own photos, or an uploaded image. */
export function CarouselCoverEditor({ postId, covers, photos }: { postId: string; covers: Pic[]; photos: Pic[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const file = useRef<HTMLInputElement>(null);

  function pick(p: { poolId: string } | { photoId: string }) {
    setError(null);
    start(async () => {
      const r = await setCarouselCoverAction(postId, p);
      if (!r.ok) setError(r.error ?? "Não deu.");
      router.refresh();
    });
  }

  function upload(f: File | undefined) {
    if (!f) return;
    setError(null);
    start(async () => {
      try {
        const fd = new FormData();
        fd.append("postId", postId);
        fd.append("target", "carousel");
        fd.append("file", new File([await toJpeg(f)], "capa.jpg", { type: "image/jpeg" }));
        const res = await fetch("/api/admin/instagram/cover", { method: "POST", body: fd });
        const j = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) setError(j.error ?? "Não deu para carregar.");
        router.refresh();
      } catch {
        setError("Não deu para carregar.");
      }
    });
  }

  const grid = (list: Pic[], onPick: (id: string) => void) => (
    <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
      {list.map((c) => (
        <button key={c.id} type="button" disabled={pending} onClick={() => onPick(c.id)} aria-label="Usar como capa" className={`${tile} hover:ring-2 hover:ring-ink disabled:opacity-50`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={sized(c.url, 160)} alt="" loading="lazy" className="h-full w-full object-cover" />
        </button>
      ))}
    </div>
  );

  return (
    <div className="mt-2 flex flex-col gap-3">
      {covers.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-faint">Capas</p>
          {grid(covers, (id) => pick({ poolId: id }))}
        </div>
      )}
      {photos.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-faint">Fotos deste carrossel</p>
          {grid(photos, (id) => pick({ photoId: id }))}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" disabled={pending} onClick={() => file.current?.click()} className={small}>
          Carregar imagem
        </button>
        <input ref={file} type="file" accept="image/*" hidden onChange={(e) => upload(e.target.files?.[0])} />
        {pending && <span className="text-[12px] text-mute">A mudar…</span>}
        {error && <span className="text-[12px] text-[color:var(--danger-fg)]">{error}</span>}
      </div>
    </div>
  );
}
