"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { makeZip } from "@/lib/zip";

type Img = { url: string; proxy: string; width: number | null; height: number | null };
type Post = { id: string; author: string | null; caption: string | null; images: Img[] };
type Ready = { name: string; blob: Blob }[];

const input =
  "h-11 w-full min-w-0 rounded-md border border-line bg-paper px-3 text-sm text-ink focus:border-[var(--accent)] focus:bg-card focus:outline-none";
const solid =
  "h-11 shrink-0 rounded-md bg-ink px-4 font-mono text-[11px] uppercase tracking-[0.1em] text-on-ink transition-colors hover:bg-ink-2 disabled:opacity-50";
const ghost =
  "h-11 shrink-0 rounded-md border border-line px-4 font-mono text-[11px] uppercase tracking-[0.1em] text-ink transition-colors hover:bg-cloud disabled:opacity-50";

function ext(type: string): string {
  if (type.includes("png")) return "png";
  if (type.includes("webp")) return "webp";
  if (type.includes("heic")) return "heic";
  return "jpg";
}

function saveBlob(blob: Blob, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}

/** Phones/tablets: the share sheet has "Save images" → straight to the gallery. */
function canShareFiles(files: File[]): boolean {
  return (
    typeof navigator !== "undefined" &&
    typeof navigator.canShare === "function" &&
    matchMedia("(pointer: coarse)").matches &&
    navigator.canShare({ files })
  );
}

export function TikTokSaver({ initialUrl }: { initialUrl?: string }) {
  const [link, setLink] = useState(initialUrl ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [post, setPost] = useState<Post | null>(null);
  const [ready, setReady] = useState<Ready | null>(null);
  const [loaded, setLoaded] = useState(0);
  const run = useRef(0);

  const lookup = useCallback(async (value: string) => {
    const id = ++run.current;
    setBusy(true);
    setError(null);
    setNote(null);
    setPost(null);
    setReady(null);
    setLoaded(0);
    try {
      const res = await fetch("/api/admin/tiktok", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ url: value }),
      });
      const data = await res.json().catch(() => ({}));
      if (id !== run.current) return;
      if (!res.ok) {
        setError(data.error ?? "Something went wrong. Try again.");
        return;
      }
      const p = data as Post;
      setPost(p);

      // Fetch every photo now, so "Save all" can open the share sheet instantly
      // (phones only allow it straight after the tap).
      const base = `${(p.author ?? "tiktok").replace(/[^\w.-]/g, "")}-${p.id}`;
      let done = 0;
      const files = await Promise.all(
        p.images.map(async (im, i) => {
          const r = await fetch(im.proxy);
          if (!r.ok) throw new Error(await r.text());
          const blob = await r.blob();
          if (id === run.current) setLoaded(++done);
          return { name: `${base}-${String(i + 1).padStart(2, "0")}.${ext(blob.type)}`, blob };
        }),
      );
      if (id === run.current) setReady(files);
    } catch (e) {
      if (id === run.current) setError(e instanceof Error && e.message ? e.message : "Couldn't download the photos.");
    } finally {
      if (id === run.current) setBusy(false);
    }
  }, []);

  // /admin/tiktok?url=… (e.g. from a phone shortcut) looks the post up straight away.
  useEffect(() => {
    if (!initialUrl) return;
    const t = setTimeout(() => void lookup(initialUrl), 0);
    return () => clearTimeout(t);
  }, [initialUrl, lookup]);

  async function paste() {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        setLink(text);
        void lookup(text);
      }
    } catch {
      setNote("Your browser blocked reading the clipboard. Long-press the field and choose Paste.");
    }
  }

  async function shareOrZip(files: Ready, forceZip = false) {
    setNote(null);
    const asFiles = files.map((f) => new File([f.blob], f.name, { type: f.blob.type }));
    if (!forceZip && canShareFiles(asFiles)) {
      try {
        await navigator.share({ files: asFiles });
        return;
      } catch (e) {
        if (e instanceof DOMException && e.name === "AbortError") return; // closed the sheet
        if (e instanceof DOMException && e.name === "NotAllowedError") {
          setNote("Tap Save all again to open the save menu.");
          return;
        }
      }
    }
    if (files.length === 1) {
      saveBlob(files[0].blob, files[0].name);
      return;
    }
    saveBlob(await makeZip(files), `${files[0].name.replace(/-\d+\.\w+$/, "")}.zip`);
  }

  const total = post?.images.length ?? 0;

  return (
    <div className="flex flex-col gap-6">
      <form
        className="flex flex-col gap-3 sm:flex-row"
        onSubmit={(e) => {
          e.preventDefault();
          if (link.trim()) void lookup(link);
        }}
      >
        <label htmlFor="tt-link" className="sr-only">
          TikTok link
        </label>
        <input
          id="tt-link"
          className={input}
          inputMode="url"
          autoComplete="off"
          placeholder="https://vm.tiktok.com/… or https://www.tiktok.com/@user/photo/…"
          value={link}
          onChange={(e) => setLink(e.target.value)}
        />
        <div className="flex gap-2">
          <button type="button" className={ghost} onClick={paste} disabled={busy}>
            Paste
          </button>
          <button type="submit" className={`${solid} flex-1 sm:flex-none`} disabled={busy || !link.trim()}>
            {busy && !post ? "Looking…" : "Find photos"}
          </button>
        </div>
      </form>

      {error && (
        <p role="alert" className="rounded-md border border-line bg-[color:var(--danger-bg)] px-4 py-3 text-sm text-[color:var(--danger-fg)]">
          {error}
        </p>
      )}
      {note && <p className="text-sm text-mute">{note}</p>}

      {post && (
        <div className="flex flex-col gap-5">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="min-w-0">
              <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-faint">
                {post.author ? `@${post.author}` : "TikTok"} · {total} photo{total === 1 ? "" : "s"}
              </p>
              {post.caption && <p className="mt-1.5 line-clamp-2 max-w-2xl text-sm text-mute">{post.caption}</p>}
            </div>
            <div className="flex w-full gap-2 sm:w-auto">
              <button
                type="button"
                className={`${solid} flex-1 sm:flex-none`}
                disabled={!ready}
                onClick={() => ready && shareOrZip(ready)}
              >
                {ready ? `Save all (${total})` : `Preparing ${loaded}/${total}…`}
              </button>
              <button type="button" className={ghost} disabled={!ready} onClick={() => ready && shareOrZip(ready, true)}>
                .zip
              </button>
            </div>
          </div>

          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {post.images.map((im, i) => (
              <li key={im.url} className="overflow-hidden rounded-xl border border-line bg-card">
                <div className="relative bg-cloud" style={{ aspectRatio: im.width && im.height ? `${im.width} / ${im.height}` : "3 / 4" }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={im.proxy} alt={`Photo ${i + 1} of ${total}`} className="absolute inset-0 h-full w-full object-cover" loading="lazy" />
                  <span className="absolute left-2 top-2 rounded bg-ink/80 px-1.5 py-0.5 font-mono text-[10px] text-on-ink">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                </div>
                <button
                  type="button"
                  disabled={!ready}
                  onClick={() => ready && shareOrZip([ready[i]])}
                  className="h-10 w-full border-t border-line font-mono text-[10px] uppercase tracking-[0.1em] text-ink transition-colors hover:bg-cloud disabled:opacity-50"
                >
                  Save
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
