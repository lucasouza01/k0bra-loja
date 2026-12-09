"use client";

import { useState } from "react";

/** The owner's two fixed TikTok caption pieces, one tap to copy each. */
const CHIPS = [
  { label: "Copiar hashtags", text: "#footballjerseys #football #soccer #worldcup #soccershirt" },
  { label: "Copiar “All Available in Bio”", text: "All Available in Bio 🎁🔗" },
];

export function CaptionChips() {
  const [done, setDone] = useState<number | null>(null);
  return (
    <div className="mb-3 flex flex-wrap gap-2">
      {CHIPS.map((c, i) => (
        <button
          key={c.label}
          type="button"
          title={c.text}
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(c.text);
              setDone(i);
              setTimeout(() => setDone((d) => (d === i ? null : d)), 2000);
            } catch {
              window.prompt("Copia:", c.text);
            }
          }}
          className="h-9 rounded-md border border-line px-3 text-[13px] text-ink transition-colors hover:bg-cloud"
        >
          {done === i ? "Copiado ✓" : c.label}
        </button>
      ))}
    </div>
  );
}
