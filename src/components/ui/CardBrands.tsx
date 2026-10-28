import { cn } from "@/lib/cn";

/**
 * Accepted payment-method marks (Visa, Mastercard, Maestro, Amex). Small inline
 * SVG/badge renditions used to indicate which cards the store accepts.
 */

const tile = "inline-flex h-6 w-9 shrink-0 items-center justify-center rounded border border-line bg-white";

function Visa() {
  return (
    <span className={tile}>
      <span className="text-[9px] font-extrabold italic tracking-tight text-[#1a1f71]">VISA</span>
    </span>
  );
}

function Mastercard() {
  return (
    <span className={tile}>
      <svg width="22" height="14" viewBox="0 0 22 14" aria-hidden>
        <circle cx="8.5" cy="7" r="5.2" fill="#eb001b" />
        <circle cx="13.5" cy="7" r="5.2" fill="#f79e1b" fillOpacity="0.85" />
      </svg>
    </span>
  );
}

function Maestro() {
  return (
    <span className={tile}>
      <svg width="22" height="14" viewBox="0 0 22 14" aria-hidden>
        <circle cx="8.5" cy="7" r="5.2" fill="#0099df" />
        <circle cx="13.5" cy="7" r="5.2" fill="#ed0006" fillOpacity="0.85" />
      </svg>
    </span>
  );
}

function Amex() {
  return (
    <span className="inline-flex h-6 w-9 shrink-0 items-center justify-center rounded bg-[#006fcf]">
      <span className="text-[8px] font-bold tracking-tight text-white">AMEX</span>
    </span>
  );
}

export function CardBrands({ className }: { className?: string }) {
  return (
    <span className={cn("flex flex-wrap items-center gap-1.5", className)} aria-label="Visa, Mastercard, Maestro, American Express">
      <Visa />
      <Mastercard />
      <Maestro />
      <Amex />
    </span>
  );
}
