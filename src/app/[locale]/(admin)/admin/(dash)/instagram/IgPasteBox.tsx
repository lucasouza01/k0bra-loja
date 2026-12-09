"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { addIgCarouselAction, undoIgCarouselAction, type IgResult } from "./actions";
import { describePrefs, ImportOptionsPicker, type ImportPrefs } from "../tiktok/CarouselTools";
import { cleanPost, reportText, stepText } from "../tiktok/CleanNumbers";

const input =
  "h-12 w-full min-w-0 rounded-md border border-line bg-paper px-3 text-[15px] text-ink focus:border-[var(--accent)] focus:bg-card focus:outline-none";
const solid =
  "h-12 shrink-0 rounded-md bg-ink px-5 font-mono text-[11px] uppercase tracking-[0.1em] text-on-ink transition-colors hover:bg-ink-2 disabled:opacity-50";
const small =
  "h-8 rounded-md border border-line px-3 font-mono text-[10px] uppercase tracking-[0.1em] text-ink transition-colors hover:bg-cloud disabled:opacity-50";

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

const looksLikeTikTok = (v: string) => /tiktok\.com\//i.test(v);

/** Paste a TikTok carousel link → scheduled on Instagram in the next free slot. */
export function IgPasteBox({ ready, prefs: initialPrefs }: { ready: boolean; prefs: ImportPrefs }) {
  const router = useRouter();
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<IgResult | null>(null);
  const [undone, setUndone] = useState(false);
  const [step, setStep] = useState<string | null>(null);
  const [cleanNote, setCleanNote] = useState<string | null>(null);
  const [prefs, setPrefs] = useState<ImportPrefs>(initialPrefs);
  const field = useRef<HTMLInputElement>(null);

  async function go(value: string) {
    const v = value.trim();
    if (!v || busy) return;
    setBusy(true);
    setRes(null);
    setUndone(false);
    setCleanNote(null);
    try {
      const r = await addIgCarouselAction(v, prefs);
      setRes(r);
      if (r.ok) {
        setLink("");
        router.refresh();
        if (prefs.clean) {
          setStep("A tirar números…");
          try {
            setCleanNote(reportText(await cleanPost("ig", r.postId, (i, n) => setStep(stepText(i, n)))));
          } catch (e) {
            setCleanNote(`Números não tirados: ${e instanceof Error ? e.message : "erro"}`);
          }
          router.refresh();
        }
      }
    } catch {
      setRes({ ok: false, error: "Algo correu mal — tenta outra vez." });
    } finally {
      setStep(null);
      setBusy(false);
    }
  }

  async function pasteFromClipboard() {
    try {
      const text = await navigator.clipboard.readText();
      setLink(text);
      if (looksLikeTikTok(text)) go(text);
    } catch {
      field.current?.focus();
    }
  }

  async function undo(id: string) {
    setBusy(true);
    try {
      await undoIgCarouselAction(id);
      setUndone(true);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <ImportOptionsPicker value={prefs} onChange={setPrefs} disabled={busy} />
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
              Agendar
            </button>
          )}
        </div>
      </form>

      {busy && step && (
        <p className="flex items-center gap-2 text-[13px] text-mute" aria-live="polite">
          <span className="h-3 w-3 animate-spin rounded-full border-2 border-line border-t-ink" />
          {step}
        </p>
      )}
      {busy && !res && (
        <p className="flex items-center gap-2 text-[13px] text-mute" aria-live="polite">
          <span className="h-3 w-3 animate-spin rounded-full border-2 border-line border-t-ink" />A preparar: capa +{" "}
          {describePrefs(prefs)}, cortadas para 4:5… (uns segundos)
        </p>
      )}

      {res?.ok && !undone && (
        <div className="rounded-md bg-[color:var(--success-bg)] px-4 py-3 text-[13px] text-[color:var(--success-fg)]" aria-live="polite">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p>
              <strong>
                {res.mode === "app" ? `✓ Pronto para ${lisbon(res.scheduledAt)}` : `✓ Agendado para ${lisbon(res.scheduledAt)}`}
              </strong>{" "}
              · {res.photos} fotos (capa + {res.photos - 1})
              {res.left > 0 && <> · {res.left} ficaram de fora (o Instagram aceita no máximo 10)</>}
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
      {cleanNote && !undone && !busy && (
        <p className="text-[13px] text-mute" aria-live="polite">
          {cleanNote}
        </p>
      )}
      {res?.ok && undone && <p className="text-[13px] text-mute">Anulado — não vai ser publicado.</p>}
      {res && !res.ok && (
        <p className="rounded-md bg-[color:var(--danger-bg)] px-4 py-3 text-[13px] text-[color:var(--danger-fg)]" aria-live="polite">
          {res.error}
        </p>
      )}
    </div>
  );
}
