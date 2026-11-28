"use client";

import { useState } from "react";

/** A partner link with a one-click copy button (to paste into a DM). */
export function CopyLink({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard blocked — the link is selectable text */
    }
  };
  return (
    <span className="mt-1 flex min-w-0 items-center gap-2">
      <span className="truncate font-mono text-[11px] text-mute select-all">{url}</span>
      <button
        type="button"
        onClick={copy}
        className="shrink-0 rounded border border-line px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.08em] text-ink transition-colors hover:bg-cloud"
      >
        {copied ? "Copied" : "Copy link"}
      </button>
    </span>
  );
}
