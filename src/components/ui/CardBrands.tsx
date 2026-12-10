import { AppleIcon, GoogleIcon, RevolutPayIcon } from "./Icons";
import { cn } from "@/lib/cn";

/**
 * Accepted payment-method marks: Visa, Mastercard, Maestro, Amex, Apple Pay,
 * Google Pay, Revolut Pay and Pay by Bank. Small inline SVG/badge renditions to
 * indicate which methods the store accepts.
 */

const tile = "inline-flex h-6 shrink-0 items-center justify-center gap-1 rounded border border-[#e2e0d8] bg-white px-1.5";

function Visa() {
  return (
    <span className="inline-flex h-6 w-9 shrink-0 items-center justify-center rounded border border-[#e2e0d8] bg-white">
      <span className="text-[9px] font-extrabold italic tracking-tight text-[#1a1f71]">VISA</span>
    </span>
  );
}

function TwoCircles({ a, b }: { a: string; b: string }) {
  return (
    <span className="inline-flex h-6 w-9 shrink-0 items-center justify-center rounded border border-[#e2e0d8] bg-white">
      <svg width="22" height="14" viewBox="0 0 22 14" aria-hidden>
        <circle cx="8.5" cy="7" r="5.2" fill={a} />
        <circle cx="13.5" cy="7" r="5.2" fill={b} fillOpacity="0.85" />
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

function ApplePay() {
  return (
    <span className="inline-flex h-6 shrink-0 items-center gap-0.5 rounded bg-black px-2 text-white">
      <AppleIcon width={11} height={11} />
      <span className="text-[9px] font-semibold">Pay</span>
    </span>
  );
}

function GooglePay() {
  return (
    <span className={tile}>
      <GoogleIcon width={11} height={11} className="text-[#141414]" />
      <span className="text-[9px] font-semibold text-[#141414]">Pay</span>
    </span>
  );
}

function RevolutPay() {
  return (
    <span className="inline-flex h-6 shrink-0 items-center gap-0.5 rounded bg-black px-2 text-white">
      <RevolutPayIcon width={11} height={11} />
      <span className="text-[9px] font-semibold">Pay</span>
    </span>
  );
}

function PayByBank() {
  return (
    <span className={tile}>
      <span className="text-[9px] font-semibold text-[#141414]">Pay by Bank</span>
    </span>
  );
}

export function CardBrands({ className }: { className?: string }) {
  return (
    <span
      className={cn("flex flex-wrap items-center gap-1.5", className)}
      aria-label="Visa, Mastercard, Maestro, American Express, Apple Pay, Google Pay, Revolut Pay, Pay by Bank"
    >
      <Visa />
      <TwoCircles a="#eb001b" b="#f79e1b" />
      <TwoCircles a="#0099df" b="#ed0006" />
      <Amex />
      <ApplePay />
      <GooglePay />
      <RevolutPay />
      <PayByBank />
    </span>
  );
}
