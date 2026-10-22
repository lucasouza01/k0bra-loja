import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/cn";

/**
 * Text-based K0bra wordmark. The `0` is treated as a graphic detail, rendered
 * in the venom-free monochrome accent. Links home. `aria-label` keeps the accessible name as
 * the real brand name "K0bra".
 */
export function Wordmark({
  className,
  size = "md",
}: {
  className?: string;
  size?: "md" | "lg";
}) {
  return (
    <Link
      href="/"
      aria-label="K0bra — home"
      className={cn(
        "display inline-flex items-baseline leading-none text-bone transition-colors hover:text-bone",
        size === "lg" ? "text-4xl" : "text-2xl",
        className,
      )}
    >
      <span aria-hidden="true">
        K<span className="text-accent">0</span>BRA
      </span>
    </Link>
  );
}
