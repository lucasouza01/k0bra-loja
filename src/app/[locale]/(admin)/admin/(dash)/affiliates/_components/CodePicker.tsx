"use client";

import { useState, useTransition } from "react";
import { suggestCodesAction } from "../actions";
import { cn } from "@/lib/cn";

const input =
  "h-9 w-full rounded-md border border-line bg-paper px-2 text-sm text-ink focus:border-[var(--accent)] focus:bg-card focus:outline-none";

/**
 * Code field with "Suggest" — readable code ideas (letters only, 5–10 chars,
 * not taken) derived from the page's handle. Click one to use it, or type.
 */
export function CodePicker({ handleField = "handle", nameField = "name", initialHandle = "", initialName = "", initialBio = "" }: {
  handleField?: string;
  nameField?: string;
  initialHandle?: string;
  initialName?: string;
  initialBio?: string;
}) {
  const [code, setCode] = useState("");
  const [ideas, setIdeas] = useState<string[]>([]);
  const [pending, start] = useTransition();

  const suggest = (el: HTMLElement) => {
    const form = el.closest("form");
    const handle = (form?.elements.namedItem(handleField) as HTMLInputElement | null)?.value || initialHandle;
    const name = (form?.elements.namedItem(nameField) as HTMLInputElement | null)?.value || initialName;
    if (!handle) return;
    start(async () => {
      const list = await suggestCodesAction(handle, name, initialBio);
      setIdeas(list);
      if (!code && list[0]) setCode(list[0]);
    });
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-2">
        <input
          name="code"
          required
          minLength={4}
          maxLength={16}
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
          placeholder="GOLAZO"
          className={cn(input, "font-mono uppercase")}
        />
        <button
          type="button"
          onClick={(e) => suggest(e.currentTarget)}
          className="h-9 shrink-0 rounded-md border border-line px-3 text-[12px] text-ink hover:bg-cloud"
        >
          {pending ? "…" : "Suggest"}
        </button>
      </div>
      {ideas.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {ideas.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCode(c)}
              className={cn(
                "rounded-full border px-2.5 py-1 font-mono text-[11px]",
                c === code ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[color:var(--accent)]" : "border-line text-mute hover:text-ink",
              )}
            >
              {c}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
