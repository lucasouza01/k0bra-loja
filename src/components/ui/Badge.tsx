import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

type BadgeTone = "solid" | "outline" | "muted";

const TONES: Record<BadgeTone, string> = {
  solid: "bg-ink text-on-ink",
  outline: "bg-transparent text-ink border border-line-strong",
  muted: "bg-cloud text-ink",
};

/** Small uppercase mono label (kit name, "New", etc.). Zero radius. */
export function Badge({
  children,
  tone = "outline",
  className,
}: {
  children: ReactNode;
  tone?: BadgeTone;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center px-2 py-1 font-mono text-[10px] uppercase tracking-[0.14em] leading-none",
        TONES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
