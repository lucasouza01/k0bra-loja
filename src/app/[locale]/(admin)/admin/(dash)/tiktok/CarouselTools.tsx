"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { makeZip } from "@/lib/zip";
import {
  addCarouselAction,
  deleteCoverAction,
  firstPhotoAction,
  markExportedAction,
  reschedulePostAction,
  sendDraftAction,
  sendPostToTikTokAction,
  undoCarouselAction,
  type CarouselResult,
  type DraftResult,
} from "./actions";
import { igRescheduleAction } from "../instagram/actions";

const input =
  "h-12 w-full min-w-0 rounded-md border border-line bg-paper px-3 text-[15px] text-ink focus:border-[var(--accent)] focus:bg-card focus:outline-none";
const solid =
  "h-12 shrink-0 rounded-md bg-ink px-5 font-mono text-[11px] uppercase tracking-[0.1em] text-on-ink transition-colors hover:bg-ink-2 disabled:opacity-50";
const small =
  "h-8 rounded-md border border-line px-3 font-mono text-[10px] uppercase tracking-[0.1em] text-ink transition-colors hover:bg-cloud disabled:opacity-50";

function lisbon(iso: string | Date): string {
  return new Date(iso).toLocaleString("pt-PT", {
    timeZone: "Europe/Lisbon",
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

const looksLikeTikTok = (v: string) => /tiktok\.com\//i.test(v);

export type ImportPrefs = { skipFirst: boolean; shuffle: boolean; textCover: boolean };

/** The two choices for an imported TikTok carousel (shared by the TikTok and Instagram paste boxes). */
export function ImportOptionsPicker({
  value,
  onChange,
  disabled,
  withTextCover,
}: {
  value: ImportPrefs;
  onChange: (v: ImportPrefs) => void;
  disabled?: boolean;
  /** Offer "Capa com a escrita da 1.ª foto" (TikTok tab only). */
  withTextCover?: boolean;
}) {
  const replaced = withTextCover && value.textCover;
  const box = "h-4 w-4 shrink-0 accent-[var(--accent)]";
  return (
    <fieldset className="flex flex-col gap-2 text-[13px] text-mute sm:flex-row sm:gap-6" disabled={disabled}>
      <legend className="sr-only">Opções das fotos</legend>
      <label className="flex cursor-pointer items-center gap-2">
        <input
          type="checkbox"
          className={box}
          checked={replaced || value.skipFirst}
          disabled={replaced}
          onChange={(e) => onChange({ ...value, skipFirst: e.target.checked })}
        />
        <span className={replaced ? "opacity-50" : undefined}>
          <span className="text-ink">Apagar a 1.ª foto</span> do TikTok (começa na 2.ª)
        </span>
      </label>
      <label className="flex cursor-pointer items-center gap-2">
        <input type="checkbox" className={box} checked={value.shuffle} onChange={(e) => onChange({ ...value, shuffle: e.target.checked })} />
        <span>
          <span className="text-ink">Baralhar as fotos</span> (desligado = ordem do TikTok)
        </span>
      </label>
      {withTextCover && (
        <label className="flex cursor-pointer items-center gap-2">
          <input type="checkbox" className={box} checked={value.textCover} onChange={(e) => onChange({ ...value, textCover: e.target.checked })} />
          <span>
            <span className="text-ink">Capa = escrita da 1.ª foto</span> em fundo liso (teste)
          </span>
        </label>
      )}
    </fieldset>
  );
}

/** "capa + fotos baralhadas, sem a 1.ª" — what a pasted link will produce, in words. */
export function describePrefs(p: ImportPrefs): string {
  return `${p.shuffle ? "fotos baralhadas" : "fotos pela ordem do TikTok"}${p.textCover ? ", capa com a escrita da 1.ª" : p.skipFirst ? ", sem a 1.ª" : ""}`;
}

/**
 * The one thing to do on this page: paste a TikTok carousel link. Pasting
 * starts it straight away; the result can be taken back with "Anular".
 */
export function PasteBox({
  ready,
  prefs: initialPrefs,
  studio,
  canDraft,
  last,
}: {
  ready: boolean;
  prefs: ImportPrefs;
  studio: boolean;
  canDraft: boolean;
  /** The owner's last choice, remembered server-side. */
  last?: "drafts" | "schedule";
}) {
  const router = useRouter();
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<CarouselResult | null>(null);
  const [draft, setDraft] = useState<DraftResult | null>(null);
  const [undone, setUndone] = useState(false);
  // What a pasted link does: into the daily slots (5 a day; in Studio mode = ready to download) or straight to TikTok drafts.
  const [target, setTarget] = useState<"drafts" | "schedule">(!canDraft ? "schedule" : (last ?? (studio ? "schedule" : "drafts")));
  const [prefs, setPrefs] = useState<ImportPrefs>(initialPrefs);
  const [stage, setStage] = useState<"plain" | null>(null);
  const [plainNote, setPlainNote] = useState<string | null>(null);
  const field = useRef<HTMLInputElement>(null);

  /** TikTok's 1st photo → only its writing on a plain canvas (here, in the browser) → saved; it becomes the cover. */
  async function makeTextCover(v: string): Promise<string | undefined> {
    setStage("plain");
    try {
      const first = await firstPhotoAction(v);
      if (!first.ok) throw new Error(first.error);
      const img = await fetch(`/api/admin/tiktok/image?u=${encodeURIComponent(first.url)}`);
      if (!img.ok) throw new Error("foto");
      const { textCover } = await import("./text-cover");
      const jpeg = await textCover(await img.blob());
      if (!jpeg) {
        setPlainNote("⚠️ Sem escrita na 1.ª foto — ficou uma capa tua.");
        return undefined;
      }
      const form = new FormData();
      form.append("file", new File([jpeg], "capa.jpg", { type: "image/jpeg" }));
      const up = await fetch("/api/admin/tiktok/slide", { method: "POST", body: form });
      const j = (await up.json().catch(() => ({}))) as { id?: string };
      if (!up.ok || !j.id) throw new Error("upload");
      return j.id;
    } catch {
      setPlainNote("⚠️ A capa de texto falhou — ficou uma capa tua.");
      return undefined;
    } finally {
      setStage(null);
    }
  }

  async function go(value: string) {
    const v = value.trim();
    if (!v || busy) return;
    setBusy(true);
    setRes(null);
    setDraft(null);
    setUndone(false);
    setPlainNote(null);
    const textCoverId = prefs.textCover ? await makeTextCover(v) : undefined;
    if (target === "drafts") {
      try {
        const d = await sendDraftAction(v, prefs, textCoverId);
        if (d.ok) setLink("");
        setDraft(d);
        router.refresh();
      } catch {
        setDraft({ ok: false, error: "Algo correu mal — tenta outra vez." });
      } finally {
        setBusy(false);
      }
      return;
    }
    try {
      const r = await addCarouselAction(v, prefs, textCoverId);
      setRes(r);
      if (r.ok) {
        setLink("");
        router.refresh();
      }
    } catch {
      setRes({ ok: false, error: "Algo correu mal — tenta outra vez." });
    } finally {
      setBusy(false);
    }
  }

  async function pasteFromClipboard() {
    try {
      const text = await navigator.clipboard.readText();
      setLink(text);
      if (looksLikeTikTok(text)) go(text);
    } catch {
      field.current?.focus(); // no clipboard permission → paste by hand
    }
  }

  async function undo(id: string) {
    setBusy(true);
    try {
      const r = await undoCarouselAction(id);
      if (r.ok) {
        setUndone(true);
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  const seg = (t: "drafts" | "schedule", label: string) => (
    <button
      type="button"
      onClick={() => setTarget(t)}
      aria-pressed={target === t}
      className={
        "h-9 rounded-md px-3 text-[13px] transition-colors " +
        (target === t ? "bg-ink text-on-ink" : "text-mute hover:bg-cloud")
      }
    >
      {label}
    </button>
  );

  return (
    <div className="flex flex-col gap-3">
      <div className="flex w-fit gap-1 rounded-lg border border-line p-1" role="group" aria-label="O que fazer ao colar">
        {studio ? (
          <>
            {seg("schedule", "Preparar para o TikTok Studio")}
            {canDraft && seg("drafts", "Enviar para o TikTok")}
          </>
        ) : (
          <>
            {canDraft && seg("drafts", "Enviar para o TikTok")}
            {seg("schedule", "Agendar (5 por dia)")}
          </>
        )}
      </div>
      <ImportOptionsPicker value={prefs} onChange={setPrefs} disabled={busy} withTextCover />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          go(link);
        }}
        className="flex flex-col gap-2 sm:flex-row"
      >
        <input
          ref={field}
          value={link}
          onChange={(e) => setLink(e.target.value)}
          onPaste={(e) => {
            const text = e.clipboardData.getData("text");
            if (looksLikeTikTok(text)) {
              e.preventDefault();
              setLink(text);
              go(text);
            }
          }}
          placeholder="Cola aqui o link do carrossel do TikTok"
          inputMode="url"
          aria-label="Link do carrossel do TikTok"
          className={input}
          disabled={!ready || busy}
        />
        <div className="flex gap-2">
          <button type="button" onClick={pasteFromClipboard} disabled={!ready || busy} className={solid}>
            Colar link
          </button>
          {link.trim() && !busy && (
            <button type="submit" disabled={!ready} className={solid}>
              {target === "drafts" ? "Enviar" : "Agendar"}
            </button>
          )}
        </div>
      </form>

      {busy && !res && (
        <p className="flex items-center gap-2 text-[13px] text-mute" aria-live="polite">
          <span className="h-3 w-3 animate-spin rounded-full border-2 border-line border-t-ink" />
          {stage === "plain"
            ? "A fazer a capa com a escrita da 1.ª foto…"
            : target === "drafts"
            ? `A montar o carrossel (capa + ${describePrefs(prefs)} + legenda) e a enviar para o TikTok… (até ~40 s)`
            : `A guardar as fotos (${describePrefs(prefs)}) e a pôr a capa… (uns segundos)`}
        </p>
      )}

      {plainNote && !busy && <p className="text-[13px] text-[color:var(--warning-fg)]">{plainNote}</p>}

      {draft?.ok && (
        <div className="rounded-md bg-[color:var(--success-bg)] px-4 py-3 text-[13px] text-[color:var(--success-fg)]" aria-live="polite">
          <p>
            {draft.arrived ? (
              <>
                ✓ <strong>Está nos teus rascunhos do TikTok</strong> · {draft.photos} fotos (capa + {draft.photos - 1}). Abre o TikTok →
                notificação / caixa de entrada → confirma &ldquo;Todos&rdquo; → Publicar.
              </>
            ) : (
              <>
                ✓ Enviado · {draft.photos} fotos. O TikTok ainda está a processar — deve chegar aos rascunhos dentro de 1–2 minutos.
              </>
            )}
          </p>
          {draft.duplicateOf && (
            <p className="mt-2 text-[color:var(--warning-fg)]">⚠️ Este carrossel já tinha sido usado ({lisbon(draft.duplicateOf)}). Foi enviado na mesma.</p>
          )}
        </div>
      )}
      {draft && !draft.ok && (
        <p className="rounded-md bg-[color:var(--danger-bg)] px-4 py-3 text-[13px] text-[color:var(--danger-fg)]" aria-live="polite">
          {draft.error}
        </p>
      )}

      {res?.ok && !undone && (
        <div className="rounded-md bg-[color:var(--success-bg)] px-4 py-3 text-[13px] text-[color:var(--success-fg)]" aria-live="polite">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p>
              {studio ? "✓ Pronto para " : "✓ Agendado para "}
              <strong>{lisbon(res.scheduledAt)}</strong> · {res.photos} fotos (capa + {res.photos - 1})
            </p>
            <button type="button" onClick={() => undo(res.postId)} disabled={busy} className={small}>
              Anular
            </button>
          </div>
          {res.duplicateOf && (
            <p className="mt-2 text-[color:var(--warning-fg)]">
              ⚠️ Este carrossel já tinha sido usado ({lisbon(res.duplicateOf)}). Foi agendado na mesma.
            </p>
          )}
        </div>
      )}
      {undone && <p className="text-[13px] text-mute">Anulado — esse post foi retirado da fila.</p>}
      {res && !res.ok && (
        <p className="rounded-md bg-[color:var(--danger-bg)] px-4 py-3 text-[13px] text-[color:var(--danger-fg)]" aria-live="polite">
          {res.error}
        </p>
      )}
    </div>
  );
}

/** "Mudar hora" for one queued post. */
/** "YYYY-MM-DDTHH:mm" in Lisbon — every time in the admin is Lisbon time, whatever the device's zone. */
function lisbonInput(iso: string): string {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "Europe/Lisbon",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(new Date(iso))
      .map((x) => [x.type, x.value]),
  );
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}

export function ChangeTime({ id, current, net = "tt" }: { id: string; current: string; net?: "tt" | "ig" }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [value, setValue] = useState(() => lisbonInput(current));

  async function save(wall: string) {
    setBusy(true);
    setError(null);
    const r = await (net === "ig" ? igRescheduleAction : reschedulePostAction)(id, wall);
    setBusy(false);
    if (r.ok) {
      setOpen(false);
      router.refresh();
    } else setError(r.error);
  }

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className={small}>
        Mudar hora
      </button>
    );
  }
  return (
    <div className="flex w-full flex-wrap items-center gap-2">
      <input
        type="datetime-local"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        className="h-8 rounded-md border border-line bg-paper px-2 text-[13px] text-ink"
      />
      <span className="text-[12px] text-faint">Lisboa</span>
      <button type="button" disabled={busy || !value} onClick={() => save(value)} className={small}>
        Guardar
      </button>
      <button type="button" disabled={busy} onClick={() => save("")} className={small}>
        Próxima vaga livre
      </button>
      <button type="button" onClick={() => setOpen(false)} className="text-[12px] text-faint underline">
        fechar
      </button>
      {error && <span className="text-[12px] text-[color:var(--danger-fg)]">{error}</span>}
    </div>
  );
}

/** "Enviar para o TikTok" on a queued carousel → TikTok inbox/drafts (~30 s); the owner publishes it in the app. */
export function SendToTikTok({ id }: { id: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  async function go() {
    setBusy(true);
    setNote(null);
    const r = await sendPostToTikTokAction(id);
    setBusy(false);
    if (r.ok) {
      setNote(r.arrived ? "✓ No TikTok — abre a app e publica." : "✓ Enviado — chega ao TikTok em 1–2 min.");
      router.refresh();
    } else setNote(r.error);
  }
  return (
    <>
      <button type="button" onClick={go} disabled={busy} className={small}>
        {busy ? "A enviar… (até 30 s)" : "Enviar para o TikTok"}
      </button>
      {note && <span className="w-full text-[12px] text-mute">{note}</span>}
    </>
  );
}

/** Copy a value without showing it (used for the cron link, which holds a secret). */
export function CopyButton({ value, label }: { value: string; label: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setDone(true);
          setTimeout(() => setDone(false), 2500);
        } catch {
          window.prompt("Copia este link:", value);
        }
      }}
      className="h-10 rounded-md bg-ink px-4 font-mono text-[11px] uppercase tracking-[0.1em] text-on-ink hover:bg-ink-2"
    >
      {done ? "Copiado ✓" : label}
    </button>
  );
}

/** Resize any image (incl. iPhone photos) to a JPEG the store accepts. */
export async function toJpeg(file: File, maxSide = 1920): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error("Não consegui ler essa imagem."));
      i.src = url;
    });
    const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Não consegui converter a imagem."))), "image/jpeg", 0.9),
    );
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** The cover pool: each carousel starts with one, picked at random without repeats. */
export function CoverPool({ covers }: { covers: { id: string; url: string }[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function add(files: FileList | null) {
    if (!files?.length) return;
    setError(null);
    const list = Array.from(files);
    for (let i = 0; i < list.length; i++) {
      setBusy(`A enviar ${i + 1} de ${list.length}…`);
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
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
        {covers.map((c) => (
          <div key={c.id} className="relative aspect-[3/4] overflow-hidden rounded-md border border-line bg-cloud">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={c.url} alt="" loading="lazy" className="h-full w-full object-cover" />
            <form action={deleteCoverAction.bind(null, c.id)} className="absolute right-1 top-1">
              <button
                type="submit"
                aria-label="Remover capa"
                className="flex h-7 w-7 items-center justify-center rounded-full bg-black/70 text-white hover:bg-black"
              >
                ×
              </button>
            </form>
          </div>
        ))}
        <label className="flex aspect-[3/4] cursor-pointer flex-col items-center justify-center rounded-md border border-dashed border-line-strong text-center text-[12px] text-mute hover:bg-cloud">
          <span className="text-2xl leading-none">+</span>
          <span className="mt-1 px-2">Adicionar capas</span>
          <input type="file" accept="image/*" multiple className="sr-only" onChange={(e) => add(e.target.files)} />
        </label>
      </div>
      {busy && <p className="mt-2 text-[12px] text-faint">{busy}</p>}
      {error && <p className="mt-2 text-[12px] text-[color:var(--danger-fg)]">{error}</p>}
      <p className="mt-2 text-[12px] text-faint">
        {covers.length
          ? `${covers.length} capa${covers.length === 1 ? "" : "s"} — cada carrossel começa com uma, escolhida ao acaso e sem repetir até usar todas.`
          : "Ainda não há capas — adiciona as imagens que queres como 1.ª foto. Nenhum post sai sem capa."}
      </p>
    </div>
  );
}

// ------------------------------------------------------------ "Descarregar pronto"

export type ReadyPost = { id: string; when: string; caption: string; photos: string[] };

function folderName(iso: string): string {
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}h${p(d.getMinutes())}`;
}

/** A random file name ("gerfoiu.jpg"): downloads never carry our order/labels or clash with earlier ones. */
export function randomName(ext: string): string {
  const abc = "abcdefghijklmnopqrstuvwxyz";
  const r = crypto.getRandomValues(new Uint8Array(7));
  return `${Array.from(r, (x) => abc[x % 26]).join("")}.${ext}`;
}

/** The carousel exactly as it should be posted: cover first, then the shuffled photos, in order. */
async function postFiles(post: ReadyPost, prefix = ""): Promise<{ name: string; blob: Blob }[]> {
  const files: { name: string; blob: Blob }[] = [];
  for (let i = 0; i < post.photos.length; i++) {
    const path = new URL(post.photos[i], location.href).pathname; // same origin, www or not
    const res = await fetch(path);
    if (!res.ok) throw new Error(`Foto ${i + 1} não carregou (HTTP ${res.status}).`);
    const blob = await res.blob();
    files.push({ name: `${prefix}${randomName("jpg")}`, blob }); // order = list/zip order (cover first)
  }
  return files;
}

function saveFile(blob: Blob, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}

const isPhone = () => matchMedia("(pointer: coarse)").matches;

/** Real download of one file (no share sheet): phone → Ficheiros/Transferências, computer → Downloads. */
function downloadOne(f: File) {
  saveFile(f, f.name);
}

/**
 * Phone panel once the files are ready: each file is a real download link (no share
 * sheet), "Descarregar todos" downloads them one by one, and "Guardar na galeria"
 * opens the phone menu only on request (Meta Business Suite reads from the gallery —
 * it is not offered as a share target).
 */
export function PhoneFiles({ files, onClose }: { files: File[]; onClose: () => void }) {
  const [urls] = useState(() => files.map((f) => URL.createObjectURL(f)));
  const [note, setNote] = useState<string | null>(null);
  const media = files.filter((f) => f.type.startsWith("image/") || f.type.startsWith("video/")); // no .txt → "Guardar imagens" shows
  const share =
    media.length > 0 && typeof navigator !== "undefined" && typeof navigator.canShare === "function" && navigator.canShare({ files: media });
  const video = files.some((f) => f.type.startsWith("video/"));

  function all() {
    files.forEach((f, i) => setTimeout(() => downloadOne(f), i * 700)); // one by one, in order
    setNote("Se o telemóvel perguntar, confirma cada um.");
  }

  async function gallery() {
    try {
      await navigator.share({ files: media });
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return;
      setNote("Não abriu o menu — usa Descarregar.");
    }
  }

  function close() {
    urls.forEach((u) => URL.revokeObjectURL(u));
    onClose();
  }

  return (
    <div className="flex w-full flex-col gap-2 rounded-md border border-line bg-paper p-3">
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={all} className={small}>
          Descarregar {files.length === 1 ? "ficheiro" : `todos (${files.length})`}
        </button>
        {share && (
          <button type="button" onClick={gallery} className={small}>
            Guardar na galeria
          </button>
        )}
        <button type="button" onClick={close} className={small}>
          Fechar
        </button>
      </div>
      <ul className="flex flex-wrap gap-x-3 gap-y-1 text-[12px]">
        {files.map((f, i) => (
          <li key={f.name}>
            <a href={urls[i]} download={f.name} className="text-ink underline underline-offset-2">
              {i + 1}. {f.name}
            </a>
          </li>
        ))}
      </ul>
      <p className="text-[12px] text-mute">
        Legenda copiada.{share && (video ? " Business Suite: Guardar na galeria → Guardar vídeo." : " Business Suite: Guardar na galeria → Guardar imagens.")}
      </p>
      {note && <p className="text-[12px] text-mute">{note}</p>}
    </div>
  );
}

/** One carousel → computer: .zip with legenda.txt; phone: real download links (+ optional gallery). Caption copied. */
export function ReadyDownload({ post, markDone }: { post: ReadyPost; markDone: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [ready, setReady] = useState<File[] | null>(null);

  async function go() {
    setBusy(true);
    setNote(null);
    try {
      try {
        await navigator.clipboard.writeText(post.caption); // ready to paste in the app
      } catch {
        /* the zip has legenda.txt */
      }
      const files = await postFiles(post);
      if (isPhone()) {
        const caption = new File([post.caption], "legenda.txt", { type: "text/plain" });
        setReady([...files.map((f) => new File([f.blob], f.name, { type: "image/jpeg" })), caption]);
      } else {
        const zip = await makeZip([...files, { name: "legenda.txt", blob: new Blob([post.caption], { type: "text/plain" }) }]);
        saveFile(zip, `${folderName(post.when)}.zip`);
        setNote("✓ Legenda copiada.");
      }
      if (markDone) await markExportedAction([post.id]);
      router.refresh();
    } catch (e) {
      setNote(e instanceof Error ? e.message : "Não deu para descarregar.");
    } finally {
      setBusy(false);
    }
  }

  if (ready) return <PhoneFiles files={ready} onClose={() => setReady(null)} />;
  return (
    <>
      <button type="button" onClick={go} disabled={busy} className={small}>
        {busy ? "A preparar…" : "Descarregar pronto"}
      </button>
      {note && <span className="w-full text-[12px] text-mute">{note}</span>}
    </>
  );
}

/** Every scheduled carousel in one .zip — one folder per post, named by its time (best on a computer). */
export function DownloadAll({ posts, markDone }: { posts: ReadyPost[]; markDone: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function go() {
    setError(null);
    try {
      const all: { name: string; blob: Blob }[] = [];
      for (let i = 0; i < posts.length; i++) {
        setBusy(`A preparar ${i + 1} de ${posts.length}…`);
        const dir = `${folderName(posts[i].when)}/`;
        all.push(...(await postFiles(posts[i], dir)));
        all.push({ name: `${dir}legenda.txt`, blob: new Blob([posts[i].caption], { type: "text/plain" }) });
      }
      setBusy("A criar o ficheiro…");
      saveFile(await makeZip(all), `tiktok-carrosseis-${folderName(new Date().toISOString()).slice(0, 10)}.zip`);
      if (markDone) await markExportedAction(posts.map((p) => p.id));
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não deu para descarregar.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" onClick={go} disabled={!!busy} className={small}>
        {busy ?? `Descarregar todos (${posts.length})`}
      </button>
      {error && <span className="text-[12px] text-[color:var(--danger-fg)]">{error}</span>}
    </div>
  );
}
