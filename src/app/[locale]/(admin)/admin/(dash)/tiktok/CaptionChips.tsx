"use client";

import { useState, useTransition } from "react";
import { saveCaptionChipsAction } from "./actions";
import { copyText } from "./copy";

const btn =
  "h-8 shrink-0 rounded-md border border-line px-3 font-mono text-[10px] uppercase tracking-[0.1em] text-ink transition-colors hover:bg-cloud";
const chip = "h-8 max-w-[15rem] shrink-0 truncate rounded-md border border-line px-3 text-[12px] text-ink transition-colors hover:bg-cloud";

/** The owner's caption pieces, next to each post's Descarregar: "Copiar" copies at once; "Mudar" edits the texts. */
export function CaptionChips({ texts }: { texts: string[] }) {
  const [items, setItems] = useState(texts);
  const [done, setDone] = useState<number | null>(null);
  const [failed, setFailed] = useState<number | null>(null);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<string[]>(texts);
  const [saving, start] = useTransition();

  async function copy(i: number) {
    const ok = await copyText(items[i]);
    setFailed(ok ? null : i);
    if (ok) {
      setDone(i);
      setTimeout(() => setDone((d) => (d === i ? null : d)), 2000);
    }
  }

  function save() {
    const next = items.map((t, j) => draft[j]?.trim() || t);
    setItems(next);
    setEditing(false);
    start(() => saveCaptionChipsAction(next));
  }

  if (editing)
    return (
      <div className="flex w-full flex-col gap-2">
        {draft.map((t, i) => (
          <input
            key={i}
            value={t}
            onChange={(e) => setDraft((d) => d.map((x, j) => (j === i ? e.target.value : x)))}
            onKeyDown={(e) => e.key === "Enter" && save()}
            autoFocus={i === 0}
            className="h-9 w-full min-w-0 rounded-md border border-line bg-card px-3 text-[13px] text-ink"
          />
        ))}
        <div className="flex gap-2">
          <button type="button" onClick={save} className={btn}>
            Guardar
          </button>
          <button type="button" onClick={() => setEditing(false)} className={btn}>
            Cancelar
          </button>
        </div>
      </div>
    );

  return (
    <>
      {items.map((text, i) => (
        <button key={i} type="button" onClick={() => copy(i)} title={text} className={chip}>
          {done === i ? "Copiado ✓" : `Copiar ${text}`}
        </button>
      ))}
      <button
        type="button"
        onClick={() => {
          setDraft(items);
          setEditing(true);
        }}
        className="h-8 shrink-0 px-1 text-[12px] text-mute underline underline-offset-2 hover:text-ink"
      >
        Mudar
      </button>
      {failed !== null && <p className="w-full select-all text-[12px] text-mute">Não copiou — toca e segura: {items[failed]}</p>}
      {saving && <p className="w-full text-[12px] text-faint">A guardar…</p>}
    </>
  );
}
