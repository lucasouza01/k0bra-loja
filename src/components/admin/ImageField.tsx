"use client";

import { useRef, useState } from "react";
import { findLinkPhotosAction, saveLinkPhotoAction } from "./image-link-actions";

/**
 * Admin image picker: paste an image URL, upload a file, or paste a TikTok /
 * shop / Pinterest link and pick one of its photos. Upload POSTs to
 * /api/admin/upload (Vercel Blob when configured). The resolved URL is
 * submitted via a hidden input named `name`, so forms store it like any other
 * field. A page link that isn't an image yet is never submitted as the image.
 */

// Vercel refuses request bodies over ~4.5 MB, so bigger photos are shrunk first.
const LIMIT = 4 * 1024 * 1024;

function isPageLink(u: string): boolean {
  const s = u.trim();
  if (!/^https?:\/\//i.test(s) && !/^(www\.)?[a-z0-9-]+(\.[a-z0-9-]+)+\//i.test(s)) return false;
  if (/\.(jpe?g|png|webp|gif|avif|svg)(\?|#|$)/i.test(s)) return false;
  if (/\/api\/media\/|blob\.vercel-storage\.com|cdn\.shopify\.com|\/_next\/image/i.test(s)) return false;
  return true;
}

async function shrink(file: File): Promise<Blob> {
  const src = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error("decode"));
      i.src = src;
    });
    for (const [side, q] of [[2400, 0.88], [2000, 0.82], [1600, 0.78]] as const) {
      const scale = Math.min(1, side / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement("canvas");
      c.width = Math.round(img.naturalWidth * scale);
      c.height = Math.round(img.naturalHeight * scale);
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
      const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", q));
      if (blob && blob.size <= LIMIT) return blob;
    }
    throw new Error("big");
  } finally {
    URL.revokeObjectURL(src);
  }
}

export function ImageField({ name, defaultValue }: { name: string; defaultValue?: string | null }) {
  const [url, setUrl] = useState(defaultValue ?? "");
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [broken, setBroken] = useState(false);
  const [photos, setPhotos] = useState<{ hash: string; thumb: string }[] | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const page = isPageLink(url);

  function change(v: string) {
    setUrl(v);
    setBroken(false);
    setPhotos(null);
    setStatus(null);
  }

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = e.target.files?.[0];
    if (!picked) return;
    setBusy(true);
    setStatus("A enviar…");
    try {
      let body: Blob = picked;
      let fname = picked.name;
      const keep = /^image\/(gif|svg\+xml)$/.test(picked.type) || (picked.size <= LIMIT && /^image\/(jpeg|png|webp)$/.test(picked.type));
      if (!keep) {
        try {
          body = await shrink(picked);
          fname = fname.replace(/\.[^.]+$/, "") + ".jpg";
        } catch (err) {
          if (picked.size > LIMIT || (err instanceof Error && err.message === "big")) {
            setStatus(
              (err instanceof Error && err.message === "decode")
                ? "Não consegui abrir esta foto (formato HEIC?). Exporta-a como JPG e tenta de novo."
                : "Foto grande demais. Tenta outra.",
            );
            return;
          }
        }
      }
      const fd = new FormData();
      fd.append("file", new File([body], fname, { type: body.type || picked.type }));
      const res = await fetch("/api/admin/upload", { method: "POST", body: fd });
      const text = await res.text();
      let data: { url?: string; error?: string } = {};
      try {
        data = JSON.parse(text);
      } catch {
        /* not JSON (e.g. 413 from the platform) */
      }
      if (res.ok && data.url) {
        change(data.url);
        setStatus("Enviada ✓");
      } else {
        setStatus(data.error ?? (res.status === 413 ? "Foto grande demais." : `Falhou o envio (${res.status}).`));
      }
    } catch {
      setStatus("Falhou o envio. Verifica a ligação e tenta de novo.");
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function find() {
    setBusy(true);
    setStatus("A procurar fotos…");
    setPhotos(null);
    const r = await findLinkPhotosAction(url.trim());
    setBusy(false);
    if (!r.ok) return setStatus(r.error);
    setPhotos(r.photos);
    setStatus("Escolhe uma:");
  }

  async function pick(hash: string) {
    setBusy(true);
    setStatus("A guardar…");
    const r = await saveLinkPhotoAction(url.trim(), hash);
    setBusy(false);
    if (!r.ok) return setStatus(r.error);
    change(r.url);
    setStatus("Guardada ✓");
  }

  const field =
    "h-11 border border-line-strong bg-card px-3 text-sm text-ink focus:outline-none focus-visible:outline-2 focus-visible:outline-ink";
  const btn =
    "h-9 border border-line-strong px-3 font-mono text-[11px] uppercase tracking-[0.1em] text-ink transition-colors hover:bg-ink hover:text-on-ink disabled:opacity-50";

  return (
    <div className="flex flex-col gap-2">
      <input type="hidden" name={name} value={page ? "" : url.trim()} />
      <input
        type="text"
        inputMode="url"
        value={url}
        onChange={(e) => change(e.target.value)}
        placeholder="Link da imagem, do TikTok ou de uma loja"
        className={field}
      />
      <div className="flex flex-wrap items-center gap-3">
        {page ? (
          <button type="button" onClick={find} disabled={busy} className={btn}>
            Buscar fotos
          </button>
        ) : (
          <button type="button" onClick={() => fileRef.current?.click()} disabled={busy} className={btn}>
            {busy ? "A enviar…" : "Do computador"}
          </button>
        )}
        {url && (
          <button
            type="button"
            onClick={() => change("")}
            className="font-mono text-[11px] uppercase tracking-[0.1em] text-mute underline underline-offset-4 hover:text-ink"
          >
            Remover
          </button>
        )}
        {status && <span className="font-mono text-[11px] text-faint">{status}</span>}
      </div>
      {page && !photos && !busy && (
        <span className="text-[12px] text-faint">Isto é um link de página: carrega em Buscar fotos e escolhe uma.</span>
      )}
      {photos && (
        <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
          {photos.map((p) => (
            <button
              key={p.hash}
              type="button"
              disabled={busy}
              onClick={() => pick(p.hash)}
              aria-label="Usar esta foto"
              className="aspect-square overflow-hidden border border-line bg-cloud hover:outline hover:outline-2 hover:outline-ink disabled:opacity-50"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.thumb} alt="" className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}
      <input ref={fileRef} type="file" accept="image/*" onChange={onFile} className="hidden" />
      {url && !page && !broken && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={url.trim()}
          alt="preview"
          onError={() => setBroken(true)}
          className="mt-1 h-40 w-full border border-line bg-cloud object-contain p-2"
        />
      )}
      {url && !page && broken && (
        <span className="text-[12px] text-[color:var(--danger-fg)]">Esse link não abre como imagem.</span>
      )}
    </div>
  );
}
