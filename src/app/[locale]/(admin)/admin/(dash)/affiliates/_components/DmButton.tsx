"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";

/**
 * Copies a drafted message and opens the page's Instagram DM thread in a new
 * tab (ig.me/m/<handle>), so the owner just pastes and sends. Nothing is sent
 * automatically.
 */
export function DmButton({ handle, text, label = "Copy & open DM", className }: { handle: string; text: string; label?: string; className?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
        } catch {
          /* clipboard blocked: the draft is still visible to copy */
        }
        window.open(`https://ig.me/m/${encodeURIComponent(handle)}`, "_blank", "noopener");
        setDone(true);
      }}
      className={cn(
        "h-8 shrink-0 rounded-md bg-[var(--accent)] px-3 text-[12px] font-medium text-white transition-opacity hover:opacity-90",
        className,
      )}
    >
      {done ? "Copied ✓ — paste in Instagram" : label}
    </button>
  );
}
