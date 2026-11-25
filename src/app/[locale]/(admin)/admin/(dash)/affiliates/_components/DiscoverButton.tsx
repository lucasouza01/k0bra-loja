"use client";

import { useFormStatus } from "react-dom";

export function DiscoverButton() {
  const { pending } = useFormStatus();
  return (
    <button disabled={pending} className="h-9 rounded-md bg-[var(--accent)] px-4 text-sm font-medium text-white hover:opacity-90 disabled:opacity-60">
      {pending ? "Searching… (1–3 min)" : "Find pages now"}
    </button>
  );
}
