"use client";

import { useState, useTransition } from "react";
import type { ReplyDraft } from "@/lib/outreach-ai";
import { logIncomingAction, logOutgoingAction, setStageAction } from "../actions";
import { DmButton } from "./DmButton";

const area = "w-full rounded-md border border-line bg-paper p-2.5 text-sm text-ink focus:border-[var(--accent)] focus:bg-card focus:outline-none";
const STAGE_FOR: Record<string, { stage: string; label: string } | null> = {
  negotiating: { stage: "negotiating", label: "Move to Negotiating" },
  declined: { stage: "declined", label: "Move to Declined" },
  paused: { stage: "paused", label: "Move to Paused" },
  accepted: null,
  none: null,
};

/**
 * Paste the page's message → it's saved on the timeline and the agent drafts
 * our answer (+ suggests the next stage, which the owner confirms). Then copy,
 * send in Instagram, and log what was sent.
 */
export function ConversationBox({ id, handle, onAcceptedAnchor = "#partner" }: { id: string; handle: string; onAcceptedAnchor?: string }) {
  const [incoming, setIncoming] = useState("");
  const [draft, setDraft] = useState<ReplyDraft | null>(null);
  const [reply, setReply] = useState("");
  const [logged, setLogged] = useState(false);
  const [pending, start] = useTransition();
  const suggestion = draft ? STAGE_FOR[draft.stage] : null;

  return (
    <div className="flex flex-col gap-3">
      <label className="flex flex-col gap-1.5">
        <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-faint">Their message (paste from Instagram)</span>
        <textarea rows={3} value={incoming} onChange={(e) => setIncoming(e.target.value)} className={area} />
      </label>
      <button
        type="button"
        disabled={!incoming.trim() || pending}
        onClick={() =>
          start(async () => {
            const d = await logIncomingAction(id, incoming);
            setDraft(d);
            setReply(d?.reply ?? "");
            setIncoming("");
            setLogged(false);
          })
        }
        className="h-9 self-start rounded-md bg-ink px-4 text-sm text-on-ink hover:bg-ink-2 disabled:opacity-40"
      >
        {pending ? "Saving & drafting…" : "Save & draft answer"}
      </button>

      {draft && (
        <div className="mt-2 rounded-lg border border-line bg-cloud/50 p-3">
          <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-faint">
            Suggested answer · {draft.lang.toUpperCase()}
            {draft.why ? ` · ${draft.why}` : ""}
          </p>
          <textarea rows={5} value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Write your answer…" className={`${area} mt-2`} />
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <DmButton handle={handle} text={reply} label="Copy & open DM" />
            <button
              type="button"
              disabled={!reply.trim() || logged || pending}
              onClick={() => start(async () => { await logOutgoingAction(id, reply); setLogged(true); })}
              className="h-8 rounded-md border border-line px-3 text-[12px] text-ink hover:bg-card disabled:opacity-40"
            >
              {logged ? "Logged ✓" : "Log as sent"}
            </button>
            {suggestion && (
              <button
                type="button"
                onClick={() => start(async () => { await setStageAction(id, suggestion.stage); setDraft({ ...draft, stage: "none" }); })}
                className="h-8 rounded-md border border-[var(--accent)] px-3 text-[12px] text-[color:var(--accent)] hover:bg-[var(--accent-soft)]"
              >
                {suggestion.label}
              </button>
            )}
            {draft.stage === "accepted" && (
              <a href={onAcceptedAnchor} className="h-8 rounded-md border border-[var(--accent)] px-3 py-1.5 text-[12px] text-[color:var(--accent)] hover:bg-[var(--accent-soft)]">
                They accepted → create partner
              </a>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
