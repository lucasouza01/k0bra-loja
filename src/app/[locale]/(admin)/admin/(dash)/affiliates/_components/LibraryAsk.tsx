"use client";

import { useState, useTransition } from "react";
import type { ReplyDraft } from "@/lib/outreach-ai";
import { CopyButton } from "@/components/partner/CopyButton";
import { draftLibraryAnswerAction } from "../actions";

const area = "w-full rounded-md border border-line bg-paper p-2.5 text-sm text-ink focus:border-[var(--accent)] focus:bg-card focus:outline-none";

/** Paste a question a page sent → the agent answers it in their language. */
export function LibraryAsk() {
  const [q, setQ] = useState("");
  const [d, setD] = useState<ReplyDraft | null>(null);
  const [text, setText] = useState("");
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-col gap-3">
      <textarea rows={3} value={q} onChange={(e) => setQ(e.target.value)} placeholder="e.g. quanto tempo demora a receber?" className={area} />
      <button
        type="button"
        disabled={!q.trim() || pending}
        onClick={() => start(async () => { const r = await draftLibraryAnswerAction(q); setD(r); setText(r?.reply ?? ""); })}
        className="h-9 self-start rounded-md bg-ink px-4 text-sm text-on-ink hover:bg-ink-2 disabled:opacity-40"
      >
        {pending ? "Writing…" : "Write answer"}
      </button>
      {d && (
        <div className="rounded-lg border border-line bg-cloud/50 p-3">
          <div className="flex items-center justify-between gap-2">
            <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-faint">{d.lang.toUpperCase()}{d.why ? ` · ${d.why}` : ""}</p>
            <CopyButton text={text} label="Copy" done="Copied" className="h-8 rounded-md border-line px-3 text-[11px]" />
          </div>
          <textarea rows={4} value={text} onChange={(e) => setText(e.target.value)} placeholder="No close saved answer — write one, then save it below." className={`${area} mt-2`} />
        </div>
      )}
    </div>
  );
}
