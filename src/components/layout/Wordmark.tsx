import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/cn";

/**
 * Text-based K0bra wordmark (original, configurable). The `0` is set slightly
 * apart as a graphic detail. `tone` switches it for charcoal surfaces.
 */
export function Wordmark({
  className,
  size = "md",
  tone = "ink",
}: {
  className?: string;
  size?: "md" | "lg";
  tone?: "ink" | "light";
}) {
  return (
    <Link
      href="/"
      aria-label="K0bra — home"
      className={cn(
        "display inline-flex items-baseline leading-none tracking-[-0.03em]",
        tone === "light" ? "text-on-ink" : "text-ink",
        size === "lg" ? "text-4xl" : "text-[1.7rem]",
        className,
      )}
    >
      <span aria-hidden="true">K0BRA</span>
    </Link>
  );
}
