"use client";

import { useRef, useState } from "react";

/**
 * Admin image picker: paste an image URL, or upload a file. Upload POSTs to
 * /api/admin/upload (Vercel Blob when configured) and fills in the returned URL.
 * The resolved URL is submitted via a hidden input named `name`, so the product
 * form stores it like any other field. Falls back gracefully to URL-only when
 * uploads are not configured.
 */
export function ImageField({ name, defaultValue }: { name: string; defaultValue?: string | null }) {
  const [url, setUrl] = useState(defaultValue ?? "");
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setStatus("Uploading…");
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/admin/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) {
        setStatus(data.error ?? "Upload failed.");
      } else {
        setUrl(data.url);
        setStatus("Uploaded.");
      }
    } catch {
      setStatus("Upload failed.");
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  const field =
    "h-11 border border-line-strong bg-card px-3 text-sm text-ink focus:outline-none focus-visible:outline-2 focus-visible:outline-ink";

  return (
    <div className="flex flex-col gap-2">
      <input type="hidden" name={name} value={url} />
      <input
        type="url"
        value={url}
        onChange={(e) => setUrl(e.target.value)}
        placeholder="https://… image URL"
        className={field}
      />
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={busy}
          className="h-9 border border-line-strong px-3 font-mono text-[11px] uppercase tracking-[0.1em] text-ink transition-colors hover:bg-ink hover:text-on-ink disabled:opacity-50"
        >
          {busy ? "Uploading…" : "Upload file"}
        </button>
        {url && (
          <button
            type="button"
            onClick={() => setUrl("")}
            className="font-mono text-[11px] uppercase tracking-[0.1em] text-mute underline underline-offset-4 hover:text-ink"
          >
            Remove
          </button>
        )}
        {status && <span className="font-mono text-[11px] text-faint">{status}</span>}
      </div>
      <input ref={fileRef} type="file" accept="image/*" onChange={onFile} className="hidden" />
      {url && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt="preview" className="mt-1 h-40 w-full border border-line bg-cloud object-contain p-2" />
      )}
    </div>
  );
}
