"use client";

import { useRef, useState } from "react";

/**
 * Multi-image gallery picker for the admin product form. Manages an ordered list
 * of image URLs — add by pasting a URL or uploading a file (via /api/admin/upload,
 * Vercel Blob). The first image is the primary (used on cards). Each URL is
 * submitted as a repeated hidden input named `name`, read server-side with
 * FormData.getAll(name).
 */
export function ImageGalleryField({ name, defaultValue }: { name: string; defaultValue?: string[] }) {
  const [urls, setUrls] = useState<string[]>(defaultValue?.filter(Boolean) ?? []);
  const [pending, setPending] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  function add(u: string) {
    const v = u.trim();
    if (v && !urls.includes(v)) setUrls((prev) => [...prev, v]);
  }
  function remove(i: number) {
    setUrls((prev) => prev.filter((_, idx) => idx !== i));
  }
  function move(i: number, dir: -1 | 1) {
    setUrls((prev) => {
      const next = [...prev];
      const j = i + dir;
      if (j < 0 || j >= next.length) return prev;
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
  }

  async function onFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    if (!files.length) return;
    setBusy(true);
    setStatus("Uploading…");
    let ok = 0;
    for (const file of files) {
      try {
        const fd = new FormData();
        fd.append("file", file);
        const res = await fetch("/api/admin/upload", { method: "POST", body: fd });
        const data = await res.json();
        if (res.ok && data.url) {
          add(data.url);
          ok++;
        } else {
          setStatus(data.error ?? "Upload failed.");
        }
      } catch {
        setStatus("Upload failed.");
      }
    }
    if (ok) setStatus(`Uploaded ${ok} image${ok > 1 ? "s" : ""}.`);
    setBusy(false);
    if (fileRef.current) fileRef.current.value = "";
  }

  const field =
    "h-11 border border-line-strong bg-card px-3 text-sm text-ink focus:outline-none focus-visible:outline-2 focus-visible:outline-ink";

  return (
    <div className="flex flex-col gap-3">
      {urls.map((u) => (
        <input key={u} type="hidden" name={name} value={u} />
      ))}

      {urls.length > 0 && (
        <div className="flex flex-wrap gap-3">
          {urls.map((u, i) => (
            <div key={u} className="relative w-28">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={u} alt={`image ${i + 1}`} className="h-28 w-28 border border-line bg-cloud object-contain p-1" />
              {i === 0 && (
                <span className="absolute left-1 top-1 bg-ink px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.1em] text-on-ink">
                  Main
                </span>
              )}
              <div className="mt-1 flex items-center justify-between font-mono text-[11px] text-mute">
                <span className="flex gap-1">
                  <button type="button" onClick={() => move(i, -1)} disabled={i === 0} className="disabled:opacity-30 hover:text-ink" aria-label="Move left">←</button>
                  <button type="button" onClick={() => move(i, 1)} disabled={i === urls.length - 1} className="disabled:opacity-30 hover:text-ink" aria-label="Move right">→</button>
                </span>
                <button type="button" onClick={() => remove(i)} className="hover:text-[#b4231f]" aria-label="Remove">✕</button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <input
          type="url"
          value={pending}
          onChange={(e) => setPending(e.target.value)}
          placeholder="https://… image URL"
          className={`${field} w-64`}
        />
        <button
          type="button"
          onClick={() => { add(pending); setPending(""); }}
          className="h-9 border border-line-strong px-3 font-mono text-[11px] uppercase tracking-[0.1em] text-ink transition-colors hover:bg-ink hover:text-on-ink"
        >
          Add URL
        </button>
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={busy}
          className="h-9 border border-line-strong px-3 font-mono text-[11px] uppercase tracking-[0.1em] text-ink transition-colors hover:bg-ink hover:text-on-ink disabled:opacity-50"
        >
          {busy ? "Uploading…" : "Upload files"}
        </button>
        {status && <span className="font-mono text-[11px] text-faint">{status}</span>}
      </div>
      <input ref={fileRef} type="file" accept="image/*" multiple onChange={onFiles} className="hidden" />
      <p className="text-[11px] text-faint">
        Add at least two (e.g. front &amp; back). The first image is the main one shown on cards. Drag order with ← →.
      </p>
    </div>
  );
}
