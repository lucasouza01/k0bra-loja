"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

/**
 * "Renumerar": each photo's ranking line ("10. Real Madrid Away") becomes a
 * white box with its position in the carousel ("3. Real Madrid Away"), in the
 * browser (OCR via tesseract.js, see src/lib/clean-numbers.ts); each new photo
 * is swapped in on the server.
 * The cover (photo 0) is never touched; photos with no number stay as they are.
 */
export type Net = "tt" | "ig";
export type CleanReport = { cleaned: number; total: number; failed: number };

const API = "/api/admin/social/clean-photo";

/** The post can't take changes any more (sent, cancelled, edited elsewhere): stop, don't count as a photo error. */
class Stop extends Error {}

export async function cleanPost(net: Net, postId: string, onStep?: (i: number, n: number) => void): Promise<CleanReport> {
  const res = await fetch(`${API}?net=${net}&post=${encodeURIComponent(postId)}`, { cache: "no-store" });
  const body = (await res.json().catch(() => ({}))) as { photos?: { id: string; url: string }[]; error?: string };
  if (!res.ok || !body.photos) throw new Error(body.error ?? "Não deu para abrir o post.");
  const photos = body.photos;
  const { renumberPhoto, ocrWorker } = await import("@/lib/clean-numbers");
  await ocrWorker(); // fail early (e.g. reading data couldn't download) instead of once per photo
  const out: CleanReport = { cleaned: 0, total: photos.length - 1, failed: 0 };
  for (let i = 1; i < photos.length; i++) {
    onStep?.(i, photos.length - 1);
    try {
      const img = await fetch(photos[i].url);
      if (!img.ok) throw new Error(`download ${img.status}`);
      const r = await renumberPhoto(await img.blob(), i); // photo i of the carousel (0 = cover) → "i."
      if (!r) continue;
      const form = new FormData();
      form.set("net", net);
      form.set("post", postId);
      form.set("index", String(i));
      form.set("old", photos[i].id);
      form.set("file", new File([r.blob], "foto.jpg", { type: "image/jpeg" }));
      const up = await fetch(API, { method: "POST", body: form });
      if (!up.ok) {
        const e = (await up.json().catch(() => ({}))) as { error?: string };
        if (up.status === 409) throw new Stop(e.error ?? "Este post já não pode ser alterado.");
        throw new Error(`upload ${up.status}`);
      }
      out.cleaned++;
    } catch (e) {
      if (e instanceof Stop) throw e;
      out.failed++;
    }
  }
  return out;
}

export function reportText(r: CleanReport): string {
  const base = r.cleaned ? `✓ ${r.cleaned} ${r.cleaned === 1 ? "foto renumerada" : "fotos renumeradas"}` : "Nenhum número encontrado";
  return r.failed ? `${base} · ${r.failed} com erro` : base;
}

export const stepText = (i: number, n: number) => `A renumerar… foto ${i} de ${n}`;

const small =
  "h-8 rounded-md border border-line px-3 font-mono text-[10px] uppercase tracking-[0.1em] text-ink transition-colors hover:bg-cloud disabled:opacity-50";

/** Per-post button on carousel rows (TikTok and Instagram). */
export function CleanNumbersButton({ net, postId }: { net: Net; postId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function run() {
    setBusy(true);
    setMsg("A preparar…");
    try {
      const r = await cleanPost(net, postId, (i, n) => setMsg(stepText(i, n)));
      setMsg(reportText(r));
      if (r.cleaned) router.refresh();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Algo correu mal — tenta outra vez.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button type="button" onClick={run} disabled={busy} className={small}>
        Renumerar
      </button>
      {msg && (
        <span className="text-[12px] text-mute" aria-live="polite">
          {msg}
        </span>
      )}
    </>
  );
}
