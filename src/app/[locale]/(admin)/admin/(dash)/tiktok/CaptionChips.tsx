"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { saveCaptionChipsAction } from "./actions";
import { copyText } from "./copy";

/** Button face: 🎁 for the "in bio" line, # for the hashtags, else the first character. */
export const chipIcon = (t: string) => (t.includes("🎁") ? "🎁" : t.trim().startsWith("#") ? "#" : [...t.trim()][0] || "?");

const chip =
  "inline-flex h-8 shrink-0 items-center justify-center rounded-md border border-line text-[15px] font-semibold text-ink transition-colors hover:bg-cloud active:scale-95";

/** Next to each post's Descarregar: one tap copies the text (only the icon shows). Editing lives in Definições.
 *  `joined` (Instagram: one caption field): ONE button copying every text together, the 🎁 line first. */
export function CaptionChips({ texts: raw, joined = false }: { texts: string[]; joined?: boolean }) {
  const texts = joined
    ? [[...raw].sort((a, b) => Number(b.includes("🎁")) - Number(a.includes("🎁"))).join("\n\n")]
    : raw;
  const [done, setDone] = useState<number | null>(null);
  const [failed, setFailed] = useState<number | null>(null);
  const field = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (failed !== null) field.current?.select();
  }, [failed]);

  async function copy(i: number) {
    const ok = await copyText(texts[i]);
    setFailed(ok ? null : i);
    if (ok) {
      setDone(i);
      setTimeout(() => setDone((d) => (d === i ? null : d)), 1500);
    }
  }

  return (
    <>
      <span className="flex shrink-0 gap-2">
        {texts.map((text, i) => (
          <button key={i} type="button" onClick={() => copy(i)} title={`Copiar: ${text}`} aria-label={`Copiar: ${text}`} className={joined ? `${chip} px-2.5` : `${chip} w-10`}>
            {done === i ? "✓" : joined ? raw.map(chipIcon).join("") : chipIcon(text)}
          </button>
        ))}
      </span>
      {failed !== null && (
        <textarea
          ref={field}
          readOnly
          rows={2}
          value={texts[failed]}
          onFocus={(e) => e.currentTarget.select()}
          aria-label="Copia daqui"
          className="w-full rounded-md border border-line bg-paper px-2 py-1 text-[13px] text-ink"
        />
      )}
    </>
  );
}

/** Definições → the texts behind the # and 🎁 buttons. */
export function CaptionChipsEdit({ texts }: { texts: string[] }) {
  const [draft, setDraft] = useState(texts);
  const [saving, start] = useTransition();
  const [saved, setSaved] = useState(false);

  function save() {
    const next = texts.map((t, j) => draft[j]?.trim() || t);
    setDraft(next);
    setSaved(false);
    start(async () => {
      await saveCaptionChipsAction(next);
      setSaved(true);
    });
  }

  return (
    <div className="flex flex-col gap-2">
      <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-faint">Botões de copiar</p>
      {draft.map((t, i) => (
        <label key={i} className="flex items-center gap-2">
          <span className="inline-flex h-9 w-10 shrink-0 items-center justify-center rounded-md border border-line text-[15px] font-semibold">
            {chipIcon(t)}
          </span>
          <input
            value={t}
            onChange={(e) => setDraft((d) => d.map((x, j) => (j === i ? e.target.value : x)))}
            className="h-9 w-full min-w-0 max-w-xl rounded-md border border-line bg-paper px-3 text-[13px] text-ink"
          />
        </label>
      ))}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={save}
          disabled={saving}
          className="h-8 w-fit rounded-md border border-line px-3 font-mono text-[10px] uppercase tracking-[0.1em] text-ink hover:bg-cloud"
        >
          {saving ? "A guardar…" : "Guardar textos"}
        </button>
        {saved && <span className="text-[12px] text-faint">Guardado ✓</span>}
      </div>
    </div>
  );
}
