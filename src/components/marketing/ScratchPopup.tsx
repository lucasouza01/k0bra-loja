"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { useCart } from "@/cart/useCart";
import { applyPromo } from "@/cart/store";
import { claimScratchAction } from "@/app/[locale]/(store)/scratch-action";
import type { ScratchOffer } from "@/lib/scratch";
import { cn } from "@/lib/cn";
import { getConsent } from "@/lib/consent";

const KEY = "k0bra.scratch";
const VIEWS_KEY = "k0bra.views";
const DAY = 86_400_000;
type Step = "scratch" | "reveal" | "email" | "code";

function readState(): { claimed?: boolean; dismissedAt?: number } {
  try {
    return JSON.parse(localStorage.getItem(KEY) || "{}");
  } catch {
    return {};
  }
}
function writeState(v: { claimed?: boolean; dismissedAt?: number }) {
  try {
    localStorage.setItem(KEY, JSON.stringify(v));
  } catch {
    /* storage blocked */
  }
}

/**
 * Scratch-card welcome popup in three steps (owner, 18 Dec 2026), with a
 * "Step n of 3" bar: 1 scratch (finger / mouse, or a "reveal" button for
 * keyboard & screen-reader users) → 2 the offer, which stays on screen until
 * the visitor taps "Claim" (never an automatic jump) → 3 email (+ optional,
 * unticked marketing consent) → the code, with Copy and Apply-to-bag. Same offer for
 * everyone; never framed as luck. Shown once, from the 2nd page of a visit and
 * after the cookie choice (never over the cookie banner or a product page), never on
 * checkout / account / partner pages or when the bag already has a code;
 * closing it hides it for 7 days, claiming it hides it for good.
 */
export function ScratchPopup({ offer }: { offer: ScratchOffer }) {
  const t = useTranslations("scratch");
  const pathname = usePathname() || "/";
  const { promo } = useCart();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<Step>("scratch");
  const [revealed, setRevealed] = useState(false);
  const [email, setEmail] = useState("");
  const [optIn, setOptIn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<"email" | "unavailable" | null>(null);
  const [claim, setClaim] = useState<Extract<Awaited<ReturnType<typeof claimScratchAction>>, { ok: true }> | null>(null);
  const [copied, setCopied] = useState(false);
  const [appliedNow, setAppliedNow] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);

  const blockedPage = /\/(checkout|account|partner|admin|pay)(\/|$)/.test(pathname);

  // Count page views this visit, and wait for the cookie choice: the offer
  // never opens on top of the cookie banner or a product the visitor is reading.
  const [views, setViews] = useState(0);
  const [consentChosen, setConsentChosen] = useState(false);
  useEffect(() => {
    let n = 1;
    try {
      n = Number(sessionStorage.getItem(VIEWS_KEY) || 0) + 1;
      sessionStorage.setItem(VIEWS_KEY, String(n));
    } catch {
      /* private mode: stays 1 */
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setViews(n);
  }, [pathname]);
  useEffect(() => {
    const check = () => setConsentChosen(getConsent() !== null);
    check();
    window.addEventListener("k0bra:consent-changed", check);
    return () => window.removeEventListener("k0bra:consent-changed", check);
  }, []);
  const productPage = /\/product\//.test(pathname);

  useEffect(() => {
    if (blockedPage || productPage || promo || !consentChosen || views < 2) return;
    const s = readState();
    if (s.claimed || (s.dismissedAt && Date.now() - s.dismissedAt < 7 * DAY)) return;
    const id = setTimeout(() => setOpen(true), 6000);
    return () => clearTimeout(id);
  }, [blockedPage, productPage, promo, consentChosen, views]);

  const close = useCallback(() => {
    setOpen(false);
    const s = readState();
    if (!s.claimed) writeState({ ...s, dismissedAt: Date.now() });
  }, []);

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, close]);

  const reveal = useCallback(() => {
    setRevealed(true);
    setStep((s) => (s === "scratch" ? "reveal" : s));
  }, []);

  if (!open) return null;

  const headline =
    offer.kind === "percentage"
      ? t("percentOff", { value: offer.value })
      : offer.kind === "flat"
        ? t("flatOff", { value: offer.value })
        : t("freeShipping");
  const condition = offer.minItems
    ? t("minItems", { count: offer.minItems })
    : offer.minSubtotalEur
      ? t("minSubtotal", { amount: offer.minSubtotalEur })
      : null;
  const extraShipping = offer.kind !== "freeShipping" && offer.freeShipping ? t("plusFreeShipping") : null;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await claimScratchAction(email, optIn);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setClaim(res);
      setStep("code");
      writeState({ claimed: true });
    } catch {
      setError("unavailable");
    } finally {
      setBusy(false);
    }
  }

  async function copy() {
    if (!claim) return;
    try {
      await navigator.clipboard.writeText(claim.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard blocked — the code is selectable */
    }
  }

  function applyToBag() {
    if (!claim) return;
    applyPromo(claim.rule);
    setAppliedNow(true);
    setTimeout(() => setOpen(false), 900);
  }

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/70 p-3 backdrop-blur-sm sm:items-center sm:p-6" onClick={close}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="scratch-title"
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-[420px] overflow-hidden rounded-2xl border border-line bg-card text-ink shadow-[0_30px_80px_-20px_rgba(0,0,0,0.8)]"
      >
        <button
          ref={closeRef}
          type="button"
          onClick={close}
          aria-label={t("close")}
          className="absolute right-3 top-3 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-black/60 text-white transition-colors hover:bg-black/80 focus:outline-none focus-visible:outline-2 focus-visible:outline-white"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>

        {offer.imageUrl && step !== "code" && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={offer.imageUrl} alt="" className="h-36 w-full object-cover sm:h-44" />
        )}

        <div className="px-6 pb-7 pt-7 text-center sm:px-8">
          <Steps
            current={step === "scratch" ? 1 : step === "reveal" ? 2 : 3}
            labels={[t("stepScratch"), t("stepReveal"), t("stepEmail")]}
            of={(n) => t("stepOf", { n })}
            clearClose={!offer.imageUrl || step === "code"}
          />

          {(step === "scratch" || step === "reveal") && (
            <>
              <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-mute">
                {t("eyebrow")}
              </p>
              <h2 id="scratch-title" className="mt-2 text-[28px] font-extrabold uppercase leading-none tracking-tight">
                {step === "scratch" ? t("title") : t("revealTitle")}
              </h2>
              <p className="mt-3 text-sm text-mute">{step === "scratch" ? t("subtitle") : t("revealText")}</p>
              <ScratchCard
                label={t("scratchHere")}
                revealed={revealed}
                onReveal={reveal}
              >
                <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-mute">{t("unlocked")}</p>
                <p className="mt-1 text-[30px] font-extrabold uppercase leading-none tracking-tight">{headline}</p>
                {condition && <p className="mt-2 text-[13px] text-mute">{condition}</p>}
                {extraShipping && <p className="mt-1 text-[12px] text-mute">{extraShipping}</p>}
              </ScratchCard>
              {!revealed ? (
                <p className="mt-3 text-[12px] text-faint">
                  {t("hint")}{" "}
                  <button type="button" onClick={reveal} className="underline underline-offset-2 hover:text-ink">
                    {t("revealNoScratch")}
                  </button>
                </p>
              ) : (
                <button
                  type="button"
                  onClick={() => setStep("email")}
                  className="mt-4 h-12 w-full rounded-full bg-ink font-semibold text-on-ink transition-opacity hover:opacity-90"
                >
                  {t("claim")}
                </button>
              )}
            </>
          )}

          {step === "email" && (
            <form onSubmit={submit} noValidate>
              <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-mute">{t("congrats")}</p>
              <h2 id="scratch-title" className="mt-2 text-[24px] font-extrabold leading-tight tracking-tight">
                {t("emailTitle", { offer: headline.toLowerCase() })}
              </h2>
              {condition && <p className="mt-1 text-[13px] text-mute">{condition}</p>}
              <p className="mt-3 text-sm text-mute">{t("emailText")}</p>
              <input
                type="email"
                inputMode="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (error) setError(null);
                }}
                placeholder={t("emailPlaceholder")}
                aria-label={t("emailPlaceholder")}
                aria-invalid={error === "email"}
                className="mt-5 h-12 w-full rounded-xl border border-line-strong bg-paper px-4 text-[15px] text-ink placeholder:text-faint focus:border-ink focus:outline-none"
              />
              <label className="mt-4 flex items-start gap-3 text-left text-[13px] leading-snug text-mute">
                <input
                  type="checkbox"
                  checked={optIn}
                  onChange={(e) => setOptIn(e.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--color-ink)]"
                />
                <span>{t("consent")}</span>
              </label>
              <p className="mt-2 text-left text-[12px]">
                <Link href="/privacy" className="text-mute underline underline-offset-2 hover:text-ink">
                  {t("privacy")}
                </Link>
              </p>
              {error && (
                <p role="alert" className="mt-3 text-left text-[13px] text-[#ff8a80]">
                  {error === "email" ? t("errorEmail") : t("errorUnavailable")}
                </p>
              )}
              <button
                type="submit"
                disabled={busy}
                className="mt-5 h-12 w-full rounded-full bg-ink font-semibold text-on-ink transition-opacity hover:opacity-90 disabled:opacity-50"
              >
                {busy ? t("submitting") : t("submit")}
              </button>
            </form>
          )}

          {step === "code" && claim && (
            <>
              <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-mute">{t("codeEyebrow")}</p>
              <h2 id="scratch-title" className="mt-2 text-[24px] font-extrabold leading-tight tracking-tight">
                {headline}
              </h2>
              <div className="mt-5 flex items-center justify-between gap-3 rounded-xl border border-dashed border-line-strong bg-paper px-4 py-3">
                <span className="select-all font-mono text-xl font-bold tracking-[0.18em]">{claim.code}</span>
                <button
                  type="button"
                  onClick={copy}
                  className="shrink-0 rounded-full border border-line px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.12em] text-ink transition-colors hover:bg-cloud"
                >
                  {copied ? t("copied") : t("copy")}
                </button>
              </div>
              <p className="mt-3 text-[13px] leading-relaxed text-mute">
                {condition ? t("codeNoteWithCondition", { condition }) : t("codeNote")}
              </p>
              <button
                type="button"
                onClick={applyToBag}
                disabled={appliedNow}
                className="mt-5 h-12 w-full rounded-full bg-ink font-semibold text-on-ink transition-opacity hover:opacity-90 disabled:opacity-80"
              >
                {appliedNow ? t("applied") : t("apply")}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/** "Step n of 3": three segments, the current and done ones filled, with the current label. */
function Steps({
  current,
  labels,
  of,
  clearClose,
}: {
  current: number;
  labels: string[];
  of: (n: number) => string;
  /** No banner image above: keep clear of the close button in the corner. */
  clearClose?: boolean;
}) {
  return (
    <div className={cn("mb-5", clearClose && "-mt-2 mr-9")} aria-label={`${of(current)} · ${labels[current - 1]}`} role="group">
      <div className="flex gap-1.5" aria-hidden>
        {labels.map((l, i) => (
          <span
            key={l}
            className={cn("h-1 flex-1 rounded-full transition-colors duration-500", i < current ? "bg-ink" : "bg-line")}
          />
        ))}
      </div>
      <p className="mt-2 flex justify-between font-mono text-[10px] uppercase tracking-[0.14em]" aria-hidden>
        {labels.map((l, i) => (
          <span key={l} className={cn(i + 1 === current ? "text-ink" : "text-faint", i === 1 && "text-center", i === 2 && "text-right", "flex-1")}>
            {l}
          </span>
        ))}
      </p>
    </div>
  );
}

/**
 * The scratch surface: a silver canvas over the offer. Scratching clears the
 * canvas (destination-out); once ~55% is cleared the rest fades away.
 */
function ScratchCard({
  label,
  revealed,
  onReveal,
  children,
}: {
  label: string;
  revealed: boolean;
  onReveal: () => void;
  children: React.ReactNode;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const last = useRef<{ x: number; y: number } | null>(null);
  const moves = useRef(0);

  useEffect(() => {
    const c = canvasRef.current;
    const w = wrapRef.current;
    if (!c || !w) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const { width, height } = w.getBoundingClientRect();
    c.width = Math.round(width * dpr);
    c.height = Math.round(height * dpr);
    const ctx = c.getContext("2d");
    if (!ctx) return;
    const g = ctx.createLinearGradient(0, 0, c.width, c.height);
    g.addColorStop(0, "#9ea3ad");
    g.addColorStop(0.45, "#e6e8ec");
    g.addColorStop(0.55, "#d3d6dc");
    g.addColorStop(1, "#8f949e");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, c.width, c.height);
    for (let i = 0; i < 1400; i++) {
      ctx.fillStyle = `rgba(255,255,255,${(Math.random() * 0.35).toFixed(2)})`;
      ctx.fillRect(Math.random() * c.width, Math.random() * c.height, dpr, dpr);
    }
    ctx.fillStyle = "#2b2e34";
    ctx.font = `800 ${Math.round(17 * dpr)}px system-ui, -apple-system, "Segoe UI", sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, c.width / 2, c.height / 2);
  }, [label]);

  function point(e: React.PointerEvent<HTMLCanvasElement>) {
    const c = canvasRef.current!;
    const r = c.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * c.width, y: ((e.clientY - r.top) / r.height) * c.height };
  }

  function scratchTo(p: { x: number; y: number }) {
    const c = canvasRef.current;
    const ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    const dpr = c.width / (c.getBoundingClientRect().width || 1);
    ctx.globalCompositeOperation = "destination-out";
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = 46 * dpr;
    ctx.beginPath();
    const from = last.current ?? p;
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    last.current = p;
    if (++moves.current % 8 === 0) checkCleared();
  }

  function checkCleared() {
    const c = canvasRef.current;
    const ctx = c?.getContext("2d");
    if (!c || !ctx || revealed) return;
    const data = ctx.getImageData(0, 0, c.width, c.height).data;
    let clear = 0;
    let total = 0;
    for (let i = 3; i < data.length; i += 4 * 24) {
      total++;
      if (data[i] < 128) clear++;
    }
    if (total && clear / total >= 0.55) onReveal();
  }

  return (
    <div ref={wrapRef} className="relative mt-6 h-[168px] w-full overflow-hidden rounded-xl border border-line bg-paper">
      <div className="flex h-full flex-col items-center justify-center px-4" aria-live="polite">
        {children}
      </div>
      <canvas
        ref={canvasRef}
        aria-hidden
        onPointerDown={(e) => {
          drawing.current = true;
          last.current = null;
          e.currentTarget.setPointerCapture(e.pointerId);
          scratchTo(point(e));
        }}
        onPointerMove={(e) => drawing.current && scratchTo(point(e))}
        onPointerUp={() => {
          drawing.current = false;
          last.current = null;
          checkCleared();
        }}
        onPointerCancel={() => {
          drawing.current = false;
          last.current = null;
        }}
        style={{ touchAction: "none" }}
        className={cn(
          "absolute inset-0 h-full w-full cursor-grab transition-opacity duration-700",
          revealed && "pointer-events-none opacity-0",
        )}
      />
    </div>
  );
}
