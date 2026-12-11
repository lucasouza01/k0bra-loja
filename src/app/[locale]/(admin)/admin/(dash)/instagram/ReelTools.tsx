"use client";

import { useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { upload } from "@vercel/blob/client";
import { PhoneFiles, randomName, toJpeg } from "../tiktok/CarouselTools";
import { addTikTokReelAction, addUploadedReelAction, setCoverOffsetAction, type ReelResult } from "./actions";

const input =
  "h-12 w-full min-w-0 rounded-md border border-line bg-paper px-3 text-[15px] text-ink focus:border-[var(--accent)] focus:bg-card focus:outline-none";
const solid =
  "inline-flex h-12 shrink-0 cursor-pointer items-center justify-center rounded-md bg-ink px-5 font-mono text-[11px] uppercase tracking-[0.1em] text-on-ink transition-colors hover:bg-ink-2 disabled:opacity-50";
const small =
  "inline-flex h-8 cursor-pointer items-center rounded-md border border-line px-3 font-mono text-[10px] uppercase tracking-[0.1em] text-ink transition-colors hover:bg-cloud disabled:opacity-50";

const MAX_BYTES = 300 * 1024 * 1024; // Instagram's Reels limit

function lisbon(iso: string): string {
  return new Date(iso).toLocaleString("pt-PT", {
    timeZone: "Europe/Lisbon",
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function Seg<T extends string>({ value, options, onChange, label }: { value: T; options: [T, string][]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="flex w-fit flex-wrap gap-1 rounded-lg border border-line p-1" role="group" aria-label={label}>
      {options.map(([v, text]) => (
        <button
          key={v}
          type="button"
          onClick={() => onChange(v)}
          aria-pressed={value === v}
          className={"h-9 rounded-md px-3 text-[13px] transition-colors " + (value === v ? "bg-ink text-on-ink" : "text-mute hover:bg-cloud")}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

/** "Novo post": Vídeo (upload / own TikTok link) | Carrossel (the existing paste box). */
export function NewPost({
  ready,
  canAuto,
  access,
  carousel,
}: {
  ready: boolean;
  canAuto: boolean;
  access: "public" | "private";
  carousel: ReactNode;
}) {
  const [tab, setTab] = useState<"video" | "carousel">("video");
  return (
    <div className="flex flex-col gap-4">
      <Seg
        label="Tipo de post"
        value={tab}
        onChange={setTab}
        options={[
          ["video", "Vídeo (Reel)"],
          ["carousel", "Carrossel"],
        ]}
      />
      {tab === "video" ? <VideoAdder ready={ready} canAuto={canAuto} access={access} /> : carousel}
    </div>
  );
}

type Line = { name: string; state: "busy" | "ok" | "error"; text: string };

function videoSize(file: File): Promise<{ width: number; height: number } | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const v = document.createElement("video");
    v.preload = "metadata";
    v.onloadedmetadata = () => {
      resolve(v.videoWidth && v.videoHeight ? { width: v.videoWidth, height: v.videoHeight } : null);
      URL.revokeObjectURL(url);
    };
    v.onerror = () => {
      resolve(null);
      URL.revokeObjectURL(url);
    };
    v.src = url;
  });
}

function resultText(r: Extract<ReelResult, { ok: true }>): string {
  const when = lisbon(r.scheduledAt);
  let t = r.mode === "app" ? `✓ Pronto — publica-o na app do Instagram às ${when}` : `✓ Agendado para ${when}`;
  if (r.vertical === false) t += " · ⚠️ não é vertical (9:16): vai aparecer com barras ou cortado";
  if (r.duplicateOf) t += ` · ⚠️ este vídeo já tinha sido usado (${lisbon(r.duplicateOf)})`;
  if (r.otherAuthor) t += ` · vídeo de @${r.otherAuthor} — confirma que tens autorização e dá crédito na legenda`;
  return t;
}

function VideoAdder({ ready, canAuto, access }: { ready: boolean; canAuto: boolean; access: "public" | "private" }) {
  const router = useRouter();
  const [picked, setMode] = useState<"auto" | "app">("auto");
  const mode = canAuto ? picked : "app";
  const [lines, setLines] = useState<Line[]>([]);
  const [busy, setBusy] = useState(false);
  const [link, setLink] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const setLine = (i: number, l: Line) => setLines((prev) => prev.map((x, j) => (j === i ? l : x)));

  async function addFiles(files: FileList | null) {
    if (!files?.length || busy) return;
    const list = Array.from(files);
    const base = lines.length;
    setLines((prev) => [...prev, ...list.map((f) => ({ name: f.name, state: "busy" as const, text: "À espera…" }))]);
    setBusy(true);
    // One at a time, in the order chosen, so slots follow that order.
    for (let k = 0; k < list.length; k++) {
      const f = list[k];
      const i = base + k;
      try {
        if (f.size > MAX_BYTES) throw new Error("Tem mais de 300 MB (limite do Instagram).");
        if (f.type && !/^video\/(mp4|quicktime)$/.test(f.type)) throw new Error("Formato não aceite — usa MP4 ou MOV.");
        const dims = await videoSize(f);
        const safe = f.name.replace(/[^a-zA-Z0-9._-]/g, "-").slice(-60) || "video.mp4";
        const blob = await upload(`instagram/${Date.now()}-${safe}`, f, {
          access, // the Blob store's mode (public or private)
          handleUploadUrl: "/api/admin/tiktok/video-upload",
          contentType: f.type || "video/mp4",
          multipart: f.size > 40 * 1024 * 1024,
          onUploadProgress: (p) => setLine(i, { name: f.name, state: "busy", text: `A carregar… ${Math.round(p.percentage)}%` }),
        });
        setLine(i, { name: f.name, state: "busy", text: "A agendar…" });
        const r = await addUploadedReelAction({ videoUrl: blob.url, mode, width: dims?.width, height: dims?.height });
        if (!r.ok) throw new Error(r.error);
        setLine(i, { name: f.name, state: "ok", text: resultText(r) });
      } catch (e) {
        setLine(i, { name: f.name, state: "error", text: e instanceof Error ? e.message : "Falhou." });
      }
    }
    setBusy(false);
    if (fileRef.current) fileRef.current.value = "";
    router.refresh();
  }

  async function addLink(value: string) {
    const v = value.trim();
    if (!v || busy) return;
    const i = lines.length;
    setLines((prev) => [...prev, { name: "Vídeo do TikTok", state: "busy", text: "A buscar o vídeo sem marca de água… (até ~1 min)" }]);
    setBusy(true);
    try {
      const r = await addTikTokReelAction(v, mode);
      if (!r.ok) throw new Error(r.error);
      setLine(i, { name: "Vídeo do TikTok", state: "ok", text: resultText(r) });
      setLink("");
      router.refresh();
    } catch (e) {
      setLine(i, { name: "Vídeo do TikTok", state: "error", text: e instanceof Error ? e.message : "Falhou." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      {canAuto && (
        <Seg
          label="Como publicar"
          value={mode}
          onChange={setMode}
          options={[
            ["auto", "Publicar sozinho"],
            ["app", "Preparar para a app (música)"],
          ]}
        />
      )}
      <div className="flex flex-col gap-2 sm:flex-row">
        <label className={solid + (!ready || busy ? " pointer-events-none opacity-50" : "")}>
          Escolher vídeos
          <input
            ref={fileRef}
            type="file"
            accept="video/mp4,video/quicktime"
            multiple
            className="sr-only"
            disabled={!ready || busy}
            onChange={(e) => addFiles(e.target.files)}
          />
        </label>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            addLink(link);
          }}
          className="flex min-w-0 flex-1 gap-2"
        >
          <input
            value={link}
            onChange={(e) => setLink(e.target.value)}
            onPaste={(e) => {
              const text = e.clipboardData.getData("text");
              if (/tiktok\.com\//i.test(text)) {
                e.preventDefault();
                setLink(text);
                addLink(text);
              }
            }}
            placeholder="…ou cola o link de um vídeo do TikTok"
            inputMode="url"
            aria-label="Link de um vídeo do TikTok"
            className={input}
            disabled={!ready || busy}
          />
          {link.trim() && !busy && (
            <button type="submit" className={solid}>
              Agendar
            </button>
          )}
        </form>
      </div>
      <p className="text-[12px] text-faint">
        Vários de uma vez · MP4/MOV até 300 MB
      </p>
      {lines.length > 0 && (
        <ul className="flex flex-col gap-1.5" aria-live="polite">
          {lines.map((l, i) => (
            <li
              key={i}
              className={
                "rounded-md px-3 py-2 text-[13px] " +
                (l.state === "ok"
                  ? "bg-[color:var(--success-bg)] text-[color:var(--success-fg)]"
                  : l.state === "error"
                    ? "bg-[color:var(--danger-bg)] text-[color:var(--danger-fg)]"
                    : "bg-cloud text-mute")
              }
            >
              <span className="font-medium">{l.name}</span> — {l.text}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** "Mudar capa": pick a moment of the video, or upload an image. */
export function CoverEditor({ postId, videoUrl, offsetMs }: { postId: string; videoUrl: string; offsetMs: number | null }) {
  const router = useRouter();
  const ref = useRef<HTMLVideoElement>(null);
  const [duration, setDuration] = useState(0);
  const [t, setT] = useState((offsetMs ?? 0) / 1000);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function useFrame() {
    setBusy(true);
    setMsg(null);
    try {
      await setCoverOffsetAction(postId, Math.round(t * 1000));
      setMsg("✓ Capa = este momento do vídeo.");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function uploadImage(files: FileList | null) {
    const f = files?.[0];
    if (!f) return;
    setBusy(true);
    setMsg(null);
    try {
      const jpeg = await toJpeg(f);
      const fd = new FormData();
      fd.append("postId", postId);
      fd.append("file", new File([jpeg], "capa.jpg", { type: "image/jpeg" }));
      const res = await fetch("/api/admin/instagram/cover", { method: "POST", body: fd });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? `HTTP ${res.status}`);
      setMsg("✓ Capa carregada.");
      router.refresh();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Falhou.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-start">
      <video
        ref={ref}
        src={`${videoUrl}#t=${t}`}
        muted
        playsInline
        preload="metadata"
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 0)}
        className="h-56 w-[126px] shrink-0 rounded-md bg-cloud object-cover"
      />
      <div className="flex min-w-0 flex-1 flex-col gap-2 text-[12px] text-mute">
        <label className="flex flex-col gap-1">
          Momento do vídeo: {t.toFixed(1)} s
          <input
            type="range"
            min={0}
            max={Math.max(0.1, duration)}
            step={0.1}
            value={t}
            onChange={(e) => {
              const v = Number(e.target.value);
              setT(v);
              if (ref.current) ref.current.currentTime = v;
            }}
          />
        </label>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={useFrame} disabled={busy} className={small}>
            Usar este momento
          </button>
          <label className={small + (busy ? " pointer-events-none opacity-50" : "")}>
            Carregar imagem
            <input type="file" accept="image/*" className="sr-only" onChange={(e) => uploadImage(e.target.files)} />
          </label>
        </div>
        {msg && <p aria-live="polite">{msg}</p>}
      </div>
    </div>
  );
}

/** "Para a app": hand over video + cover (phone: download links, else downloads). Files only. */
/** Fetches each video and names it at random ("qhwzkea.mp4") — the cover is never included. */
async function videoFiles(urls: string[], onStep?: (i: number) => void): Promise<File[]> {
  const files: File[] = [];
  for (let i = 0; i < urls.length; i++) {
    onStep?.(i);
    const v = await fetch(urls[i]);
    if (!v.ok) throw new Error("fetch");
    files.push(new File([await v.blob()], randomName("mp4"), { type: "video/mp4" }));
  }
  return files;
}

/** Computer: every file straight to Downloads, one after the other. */
function saveAll(files: File[]) {
  files.forEach((f, i) =>
    setTimeout(() => {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(f);
      a.download = f.name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
    }, i * 700),
  );
}

const phone = () => matchMedia("(pointer: coarse)").matches;

/** One reel: the .mp4 only, downloaded at once (phone: links / gallery stay as a fallback). */
export function AppKit({ videoUrl }: { videoUrl: string }) {
  const [state, setState] = useState<string | null>(null);
  const [ready, setReady] = useState<File[] | null>(null);

  async function go() {
    setState("A preparar…");
    try {
      const files = await videoFiles([videoUrl]);
      if (phone()) {
        setReady(files);
        setState(null);
        return;
      }
      saveAll(files);
      setState("✓ Descarregado.");
    } catch {
      window.open(videoUrl, "_blank", "noopener");
      setState("Abri o vídeo noutro separador (guarda-o daí).");
    }
  }

  if (ready) return <PhoneFiles files={ready} onClose={() => setReady(null)} auto />;
  return (
    <div className="flex flex-col gap-1">
      <button type="button" onClick={go} className={small}>
        Descarregar vídeo
      </button>
      {state && <p className="text-[12px] text-mute">{state}</p>}
    </div>
  );
}

/** Every reel waiting for the owner: all the .mp4 files in one tap (separate files, no zip). */
export function AllReels({ videoUrls }: { videoUrls: string[] }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState<File[] | null>(null);

  async function go() {
    setError(null);
    try {
      const files = await videoFiles(videoUrls, (i) => setBusy(`A preparar ${i + 1} de ${videoUrls.length}…`));
      if (phone()) setReady(files);
      else saveAll(files);
    } catch {
      setError("Não deu para descarregar.");
    } finally {
      setBusy(null);
    }
  }

  if (ready) return <PhoneFiles files={ready} onClose={() => setReady(null)} auto />;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" onClick={go} disabled={!!busy} className={small}>
        {busy ?? `Todos os vídeos (${videoUrls.length})`}
      </button>
      {error && <span className="text-[12px] text-[color:var(--danger-fg)]">{error}</span>}
    </div>
  );
}
