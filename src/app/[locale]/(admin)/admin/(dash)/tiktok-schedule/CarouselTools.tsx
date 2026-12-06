"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { addCarouselAction, deleteCoverAction, type CarouselResult } from "./actions";

const input =
  "h-10 w-full rounded-md border border-line bg-paper px-3 text-sm text-ink focus:border-[var(--accent)] focus:bg-card focus:outline-none";
const btn =
  "h-10 shrink-0 rounded-md bg-ink px-4 font-mono text-[11px] uppercase tracking-[0.1em] text-on-ink transition-colors hover:bg-ink-2 disabled:opacity-50";

function lisbon(iso: string): string {
  return new Date(iso).toLocaleString("en-GB", { timeZone: "Europe/Lisbon", weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

/** Paste a TikTok carousel link → scheduled (stored, shuffled, random cover first). */
export function AddCarousel({ ready }: { ready: boolean }) {
  const router = useRouter();
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<CarouselResult | null>(null);

  async function go(e: React.FormEvent) {
    e.preventDefault();
    if (!link.trim()) return;
    setBusy(true);
    setRes(null);
    try {
      const r = await addCarouselAction(link);
      setRes(r);
      if (r.ok) {
        setLink("");
        router.refresh();
      }
    } catch {
      setRes({ ok: false, error: "Something went wrong — try again." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={go} className="flex flex-col gap-3">
      <div className="flex gap-2">
        <input
          value={link}
          onChange={(e) => setLink(e.target.value)}
          placeholder="https://www.tiktok.com/@…/photo/… or vm.tiktok.com/…"
          inputMode="url"
          className={input}
          disabled={!ready}
        />
        <button type="submit" disabled={busy || !ready || !link.trim()} className={btn}>
          {busy ? "Working…" : "Schedule"}
        </button>
      </div>
      {!ready && <p className="text-[12px] text-faint">Choose &ldquo;Who can view&rdquo; in the settings below first.</p>}
      {busy && <p className="text-[12px] text-faint">Downloading the photos and building the carousel… (a few seconds)</p>}
      {res?.ok && (
        <p className="rounded-md bg-[color:var(--success-bg)] px-3 py-2 text-[13px] text-[color:var(--success-fg)]">
          Scheduled for <strong>{lisbon(res.scheduledAt)}</strong> (Lisbon) · {res.photos} photos
          {res.withCover ? " · random cover first" : " · no cover pool yet, so no cover added"}
        </p>
      )}
      {res && !res.ok && (
        <p className="rounded-md bg-[color:var(--danger-bg)] px-3 py-2 text-[13px] text-[color:var(--danger-fg)]">{res.error}</p>
      )}
    </form>
  );
}

/** Resize any image (incl. iPhone photos) to a JPEG the store accepts. */
async function toJpeg(file: File, maxSide = 1920): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error("Couldn't read that image."));
      i.src = url;
    });
    const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Couldn't convert the image."))), "image/jpeg", 0.9),
    );
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** The cover pool: one is picked at random as the first image of each carousel. */
export function CoverPool({ covers }: { covers: { id: string; url: string }[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function add(files: FileList | null) {
    if (!files?.length) return;
    setError(null);
    const list = Array.from(files);
    for (let i = 0; i < list.length; i++) {
      setBusy(`Uploading ${i + 1} of ${list.length}…`);
      try {
        const jpeg = await toJpeg(list[i]);
        const fd = new FormData();
        fd.append("file", new File([jpeg], "cover.jpg", { type: "image/jpeg" }));
        const res = await fetch("/api/admin/tiktok/cover", { method: "POST", body: fd });
        if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? `HTTP ${res.status}`);
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      }
    }
    setBusy(null);
    router.refresh();
  }

  return (
    <div id="covers">
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
        {covers.map((c) => (
          <div key={c.id} className="group relative aspect-[3/4] overflow-hidden rounded-md border border-line bg-cloud">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={c.url} alt="" className="h-full w-full object-cover" />
            <form action={deleteCoverAction.bind(null, c.id)} className="absolute right-1 top-1">
              <button
                type="submit"
                aria-label="Remove cover"
                className="flex h-7 w-7 items-center justify-center rounded-full bg-black/70 text-white hover:bg-black"
              >
                ×
              </button>
            </form>
          </div>
        ))}
        <label className="flex aspect-[3/4] cursor-pointer flex-col items-center justify-center rounded-md border border-dashed border-line-strong text-center text-[12px] text-mute hover:bg-cloud">
          <span className="text-2xl leading-none">+</span>
          <span className="mt-1 px-2">Add covers</span>
          <input type="file" accept="image/*" multiple className="sr-only" onChange={(e) => add(e.target.files)} />
        </label>
      </div>
      {busy && <p className="mt-2 text-[12px] text-faint">{busy}</p>}
      {error && <p className="mt-2 text-[12px] text-[color:var(--danger-fg)]">{error}</p>}
      <p className="mt-2 text-[12px] text-faint">
        {covers.length
          ? `${covers.length} cover${covers.length === 1 ? "" : "s"} — one is picked at random as the first photo of each carousel.`
          : "No covers yet — add the images you want as the first photo (one is picked at random each time)."}
      </p>
    </div>
  );
}
