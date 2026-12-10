"use client";

import { useState, useTransition } from "react";
import { saveCaptionChipsAction } from "./actions";
import { copyText } from "./copy";

const btn = "h-9 shrink-0 rounded-md border border-line px-3 text-[13px] text-ink transition-colors hover:bg-cloud";

/** The owner's TikTok caption pieces: "Copiar" copies at once; "Mudar" (a separate button) edits the text. */
export function CaptionChips({ texts }: { texts: string[] }) {
  const [items, setItems] = useState(texts);
  const [done, setDone] = useState<number | null>(null);
  const [failed, setFailed] = useState<number | null>(null);
  const [editing, setEditing] = useState<number | null>(null);
  const [draft, setDraft] = useState("");
  const [saving, start] = useTransition();

  async function copy(i: number) {
    const ok = await copyText(items[i]);
    setFailed(ok ? null : i);
    if (ok) {
      setDone(i);
      setTimeout(() => setDone((d) => (d === i ? null : d)), 2000);
    }
  }

  function save(i: number) {
    const next = items.map((t, j) => (j === i ? draft.trim() || t : t));
    setItems(next);
    setEditing(null);
    start(() => saveCaptionChipsAction(next));
  }

  return (
    <div className="mb-3 grid gap-2 sm:grid-cols-2">
      {items.map((text, i) =>
        editing === i ? (
          <div key={i} className="flex min-w-0 flex-wrap items-center gap-2">
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && save(i)}
              autoFocus
              className="h-9 min-w-0 flex-1 rounded-md border border-line bg-card px-3 text-[13px] text-ink"
            />
            <button type="button" onClick={() => save(i)} className={btn}>
              Guardar
            </button>
            <button type="button" onClick={() => setEditing(null)} className={btn}>
              Cancelar
            </button>
          </div>
        ) : (
          <div key={i} className="flex min-w-0 items-center gap-3">
            <button type="button" onClick={() => copy(i)} className={btn + " flex min-w-0 flex-1 items-center text-left"}>
              <span className="mr-2 shrink-0 font-mono text-[10px] uppercase tracking-[0.1em] text-mute">
                {done === i ? "Copiado ✓" : "Copiar"}
              </span>
              <span className="min-w-0 truncate">{text}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setDraft(text);
                setEditing(i);
              }}
              className="h-9 shrink-0 px-2 text-[12px] text-mute underline underline-offset-2 hover:text-ink"
            >
              Mudar
            </button>
          </div>
        ),
      )}
      {failed !== null && <p className="select-all sm:col-span-2 text-[12px] text-mute">Não copiou — toca e segura: {items[failed]}</p>}
      {saving && <p className="sm:col-span-2 text-[12px] text-faint">A guardar…</p>}
    </div>
  );
}
