import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

type BadgeTone = "venom" | "terrace" | "bone";

const TONES: Record<BadgeTone, string> = {
  venom: "bg-venom text-ink",
  terrace: "bg-terrace text-ink",
  bone: "bg-transparent text-bone border border-line-bright",
};

/** Small uppercase mono label (e.g. "New", "Sale"). Zero radius, high contrast. */
export function Badge({
  children,
  tone = "venom",
  className,
}: {
  children: ReactNode;
  tone?: BadgeTone;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center px-2 py-0.5 font-mono text-[11px] uppercase tracking-[0.14em] leading-none",
        TONES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
