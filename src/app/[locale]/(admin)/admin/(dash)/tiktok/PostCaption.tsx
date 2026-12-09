"use client";

import { useState } from "react";

/** The post's caption: one line; tap → the whole text + Copiar. */
export function PostCaption({ caption }: { caption: string }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const text = caption.trim();
  if (!text) return <p className="mt-1 text-[12px] italic text-faint">Sem legenda</p>;
  return (
    <div className="mt-1 max-w-xl">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className={
          "block w-full text-left text-[12px] text-mute hover:text-ink " + (open ? "whitespace-pre-wrap break-words" : "truncate")
        }
      >
        {open ? text : `“${text.split("\n")[0]}”`}
      </button>
      {open && (
        <button
          type="button"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(text);
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            } catch {
              /* no clipboard permission */
            }
          }}
          className="mt-1 h-7 rounded-md border border-line px-2.5 font-mono text-[10px] uppercase tracking-[0.1em] text-ink hover:bg-cloud"
        >
          {copied ? "Copiado ✓" : "Copiar"}
        </button>
      )}
    </div>
  );
}
