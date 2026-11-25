"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";

/** Copies `text` to the clipboard and briefly confirms. */
export function CopyButton({ text, label, done, className }: { text: string; label: string; done: string; className?: string }) {
  const [ok, setOk] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setOk(true);
          setTimeout(() => setOk(false), 1600);
        } catch {
          /* clipboard blocked — the text is still visible to copy by hand */
        }
      }}
      className={cn(
        "inline-flex h-9 shrink-0 items-center justify-center border border-line-strong px-4 font-mono text-[11px] uppercase tracking-[0.12em] text-ink transition-colors hover:bg-ink hover:text-on-ink",
        className,
      )}
    >
      {ok ? done : label}
    </button>
  );
}
