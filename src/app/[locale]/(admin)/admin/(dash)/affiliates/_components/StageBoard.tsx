"use client";

import Link from "next/link";
import { useOptimistic, useTransition } from "react";
import { cn } from "@/lib/cn";
import { setStageAction } from "../actions";

export type BoardCard = { id: string; handle: string; followers: number | null; score: number | null; stage: string; tags: string[]; lang: string; waiting: boolean };

/** Kanban: drag a card to another column to change its stage. */
export function StageBoard({ stages, cards }: { stages: { key: string; label: string }[]; cards: BoardCard[] }) {
  const [, start] = useTransition();
  const [optimistic, move] = useOptimistic(cards, (state, m: { id: string; stage: string }) =>
    state.map((c) => (c.id === m.id ? { ...c, stage: m.stage } : c)),
  );

  const drop = (stage: string, id: string) => {
    const card = optimistic.find((c) => c.id === id);
    if (!card || card.stage === stage || stage === "affiliate") return; // partners are created from the card
    start(async () => {
      move({ id, stage });
      await setStageAction(id, stage);
    });
  };

  return (
    <div className="-mx-1 flex gap-3 overflow-x-auto pb-3">
      {stages.map((s) => {
        const col = optimistic.filter((c) => c.stage === s.key);
        return (
          <section
            key={s.key}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => drop(s.key, e.dataTransfer.getData("text/plain"))}
            className="flex w-60 shrink-0 flex-col rounded-xl border border-line bg-cloud/60"
          >
            <header className="flex items-center justify-between px-3 py-2.5">
              <h3 className="text-[12px] font-semibold text-ink">{s.label}</h3>
              <span className="rounded-full bg-card px-2 py-0.5 text-[11px] text-mute">{col.length}</span>
            </header>
            <div className="flex min-h-24 flex-col gap-2 px-2 pb-2">
              {col.slice(0, 80).map((c) => (
                <Link
                  key={c.id}
                  href={`/admin/affiliates/crm/${c.id}`}
                  draggable
                  onDragStart={(e) => e.dataTransfer.setData("text/plain", c.id)}
                  className={cn(
                    "block rounded-lg border bg-card p-2.5 text-[12px] shadow-sm hover:border-line-strong",
                    c.waiting ? "border-[var(--accent)]" : "border-line",
                  )}
                >
                  <p className="truncate font-medium text-ink">@{c.handle}</p>
                  <p className="mt-1 flex items-center gap-2 text-faint">
                    <span>{c.followers != null ? `${(c.followers / 1000).toFixed(1)}k` : "—"}</span>
                    <span>· {c.lang.toUpperCase()}</span>
                    {c.score != null && <span className="ml-auto font-mono text-ink">{c.score}</span>}
                  </p>
                  {c.waiting && <p className="mt-1 text-[11px] text-[color:var(--accent)]">waiting for you</p>}
                  {c.tags.length > 0 && <p className="mt-1 truncate text-[11px] text-mute">#{c.tags.join(" #")}</p>}
                </Link>
              ))}
              {col.length > 80 && <p className="px-1 text-[11px] text-faint">+{col.length - 80} more in List view</p>}
            </div>
          </section>
        );
      })}
    </div>
  );
}
