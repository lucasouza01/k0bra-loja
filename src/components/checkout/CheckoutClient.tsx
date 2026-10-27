"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { ProductImage } from "@/components/ui/ProductImage";
import { PromoForm } from "@/components/cart/PromoForm";
import { ShieldIcon, CheckIcon } from "@/components/ui/Icons";
import { useCart } from "@/cart/useCart";
import { cartDiscount, cartSubtotal, cartTotal, clearCart, lineUnitPrice } from "@/cart/store";
import { formatPrice, type PromoRule } from "@/data/catalog";
import { placeOrder } from "@/app/[locale]/(store)/checkout/actions";
import { cn } from "@/lib/cn";

const FIELDS = ["firstName", "lastName", "email", "address", "city", "postal", "country"] as const;
type Field = (typeof FIELDS)[number];
const emptyForm: Record<Field, string> = {
  firstName: "", lastName: "", email: "", address: "", city: "", postal: "", country: "",
};

export function CheckoutClient({ paymentEnabled = false }: { paymentEnabled?: boolean }) {
  const t = useTranslations("checkout");
  const tkit = useTranslations("kit");
  const tpatch = useTranslations("patch");
  const state = useCart();
  const { lines, promo } = state;

  const [step, setStep] = useState<1 | 2>(1);
  const [form, setForm] = useState<Record<Field, string>>(emptyForm);
  const [delivery, setDelivery] = useState<"standard" | "express">("standard");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [orderNumber, setOrderNumber] = useState<string | null>(null);

  const subtotal = cartSubtotal(state);
  const discount = cartDiscount(state);
  const total = cartTotal(state);
  const missing = FIELDS.filter((f) => !form[f].trim());

  /** Step 1 → 2: validate shipping fields before advancing to review. */
  function toReview() {
    if (missing.length > 0) {
      setError(t("errorRequired"));
      return;
    }
    setError(null);
    setStep(2);
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function onPlace() {
    setError(null);
    setSubmitting(true);
    try {
      const res = await placeOrder({
        ...form,
        deliveryMethod: delivery,
        promoCode: promo?.code,
        items: lines.map((l) => ({
          productId: l.productId,
          size: l.size,
          patch: l.patch,
          quantity: l.quantity,
          name: l.name,
          number: l.number,
          kitChoice: l.kitChoice,
        })),
      });
      // Payment setup failed → keep the cart and show the real reason.
      if (res.error) {
        setError(res.error);
        return;
      }
      clearCart();
      // Revolut configured → redirect to the hosted checkout to pay.
      if (res.paymentUrl) {
        window.location.href = res.paymentUrl;
        return;
      }
      setOrderNumber(res.orderNumber);
    } catch (e) {
      setError(e instanceof Error && e.message === "MISSING_FIELDS" ? t("errorRequired") : t("errorGeneric"));
    } finally {
      setSubmitting(false);
    }
  }

  // Empty bag (and no order just placed) → prompt to shop.
  if (lines.length === 0 && !orderNumber) {
    return (
      <div className="flex flex-col items-center gap-5 border border-line bg-cloud px-6 py-20 text-center">
        <p className="text-mute">{t("empty")}</p>
        <Link href="/jerseys" className="inline-flex h-12 items-center justify-center bg-ink px-8 font-mono text-xs uppercase tracking-[0.16em] text-on-ink transition-colors hover:bg-ink-2">
          {t("browse")}
        </Link>
      </div>
    );
  }

  const steps = [t("steps.shipping"), t("steps.review")];

  return (
    <>
      {/* Step indicator */}
      <ol className="mb-10 flex items-center gap-4">
        {steps.map((label, i) => {
          const n = (i + 1) as 1 | 2;
          const state = n < step ? "done" : n === step ? "active" : "todo";
          return (
            <li key={label} className="flex items-center gap-4">
              <span className="flex items-center gap-2.5">
                <span
                  className={cn(
                    "flex h-7 w-7 items-center justify-center rounded-full font-mono text-[12px]",
                    state === "todo" ? "border border-line-strong text-faint" : "bg-ink text-on-ink",
                  )}
                >
                  {n}
                </span>
                <span
                  className={cn(
                    "font-mono text-[11px] uppercase tracking-[0.14em]",
                    state === "active" ? "text-ink" : "text-faint",
                  )}
                >
                  {label}
                </span>
              </span>
              {i < steps.length - 1 && <span className="h-px w-8 bg-line-strong/30 sm:w-16" aria-hidden />}
            </li>
          );
        })}
      </ol>

      {/* STEP 1 — shipping + delivery */}
      {step === 1 && (
        <div className="grid gap-12 lg:grid-cols-[1.2fr_0.8fr]">
          <div>
            <section>
              <h2 className="font-mono text-xs uppercase tracking-[0.16em] text-ink">{t("shipping")}</h2>
              <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                {FIELDS.map((f) => (
                  <label key={f} className={cn("flex flex-col gap-1.5", (f === "address" || f === "email") && "sm:col-span-2")}>
                    <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-mute">{t(`fields.${f}`)}</span>
                    <input
                      type={f === "email" ? "email" : "text"}
                      value={form[f]}
                      onChange={(e) => setForm((s) => ({ ...s, [f]: e.target.value }))}
                      autoComplete={f === "email" ? "email" : f === "firstName" ? "given-name" : f === "lastName" ? "family-name" : f === "postal" ? "postal-code" : f === "country" ? "country-name" : f === "city" ? "address-level2" : "street-address"}
                      className="h-12 border border-line-strong bg-card px-3 text-sm text-ink focus:outline-none focus-visible:outline-2 focus-visible:outline-ink"
                    />
                  </label>
                ))}
              </div>
            </section>

            <section className="mt-10">
              <h2 className="font-mono text-xs uppercase tracking-[0.16em] text-ink">{t("delivery")}</h2>
              <div className="mt-5 flex flex-col gap-3">
                {(["standard", "express"] as const).map((d) => (
                  <label key={d} className={cn("flex cursor-pointer items-center justify-between border p-4 transition-colors", delivery === d ? "border-ink" : "border-line hover:border-line-strong")}>
                    <span className="flex items-center gap-3">
                      <input type="radio" name="delivery" checked={delivery === d} onChange={() => setDelivery(d)} className="accent-ink" />
                      <span>
                        <span className="block text-sm font-semibold text-ink">{t(`deliveryOptions.${d}.name`)}</span>
                        <span className="block font-mono text-[11px] uppercase tracking-[0.1em] text-faint">{t(`deliveryOptions.${d}.note`)}</span>
                      </span>
                    </span>
                    <span className="font-mono text-xs uppercase tracking-[0.1em] text-mute">{t("rateTbd")}</span>
                  </label>
                ))}
              </div>
            </section>

            {error && <p className="mt-6 font-mono text-[11px] uppercase tracking-[0.1em] text-[#b4231f]">{error}</p>}

            <button
              type="button"
              onClick={toReview}
              className="mt-8 flex h-14 w-full items-center justify-center bg-ink font-mono text-xs uppercase tracking-[0.16em] text-on-ink transition-colors hover:bg-ink-2 sm:w-auto sm:px-10"
            >
              {t("continueReview")} →
            </button>
          </div>

          <OrderSummary lines={lines} subtotal={subtotal} discount={discount} total={total} promo={promo} t={t} tkit={tkit} tpatch={tpatch} />
        </div>
      )}

      {/* STEP 2 — review & confirm */}
      {step === 2 && (
        <div className="grid gap-12 lg:grid-cols-[1.2fr_0.8fr]">
          <div>
            <div className="flex items-center justify-between">
              <h2 className="font-mono text-xs uppercase tracking-[0.16em] text-ink">{t("reviewHeading")}</h2>
              <button
                type="button"
                onClick={() => setStep(1)}
                className="font-mono text-[11px] uppercase tracking-[0.12em] text-mute underline underline-offset-4 hover:text-ink"
              >
                {t("editShipping")}
              </button>
            </div>

            {/* Shipping recap */}
            <div className="mt-5 border border-line bg-card p-5">
              <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-faint">{t("shipping")}</p>
              <p className="mt-2 text-sm text-ink">{form.firstName} {form.lastName}</p>
              <p className="text-sm text-mute">{form.address}</p>
              <p className="text-sm text-mute">{form.postal} {form.city}, {form.country}</p>
              <p className="mt-1 text-sm text-mute">{form.email}</p>
              <p className="mt-3 font-mono text-[11px] uppercase tracking-[0.1em] text-faint">
                {t("delivery")}: <span className="text-ink">{t(`deliveryOptions.${delivery}.name`)}</span>
              </p>
            </div>

            {/* Payment */}
            <section className="mt-8">
              <h3 className="font-mono text-xs uppercase tracking-[0.16em] text-ink">{t("payment")}</h3>
              {paymentEnabled ? (
                <div className="mt-4 overflow-hidden border border-line bg-card">
                  <div className="flex items-start gap-4 p-5">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center bg-ink text-on-ink">
                      <ShieldIcon width={20} height={20} />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-ink">{t("payRevolutTitle")}</p>
                      <p className="mt-1 text-xs leading-relaxed text-mute">{t("payRevolutNote")}</p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <span className="border border-line px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.1em] text-ink">
                          {t("payCard")}
                        </span>
                        <span className="border border-line px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.1em] text-ink">
                          Revolut Pay
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 border-t border-line bg-cloud px-5 py-3">
                    <CheckIcon width={14} height={14} className="shrink-0 text-ink" />
                    <span className="text-[11px] leading-relaxed text-faint">{t("securePayNote")}</span>
                  </div>
                </div>
              ) : (
                <div className="mt-4 border border-line bg-cloud p-5">
                  <p className="text-sm text-ink">{t("paymentNotConfigured")}</p>
                  <p className="mt-2 text-xs leading-relaxed text-faint">{t("paymentNote")}</p>
                </div>
              )}
            </section>

            {error && <p className="mt-6 font-mono text-[11px] uppercase tracking-[0.1em] text-[#b4231f]">{error}</p>}

            <div className="mt-8 flex flex-col gap-3 sm:flex-row-reverse sm:items-center">
              <button
                type="button"
                onClick={onPlace}
                disabled={submitting}
                className="flex h-14 items-center justify-center bg-ink px-10 font-mono text-xs uppercase tracking-[0.16em] text-on-ink transition-colors hover:bg-ink-2 disabled:opacity-50"
              >
                {submitting
                  ? paymentEnabled
                    ? t("redirecting")
                    : t("placing")
                  : paymentEnabled
                    ? t("payNow", { total: formatPrice(total) })
                    : t("placeOrder")}
              </button>
              <button
                type="button"
                onClick={() => setStep(1)}
                className="flex h-14 items-center justify-center border border-line-strong px-8 font-mono text-xs uppercase tracking-[0.16em] text-ink transition-colors hover:bg-ink hover:text-on-ink"
              >
                ← {t("stepBack")}
              </button>
            </div>
            {!paymentEnabled && <p className="mt-3 text-xs leading-relaxed text-faint">{t("unpaidNote")}</p>}
          </div>

          <OrderSummary lines={lines} subtotal={subtotal} discount={discount} total={total} promo={promo} t={t} tkit={tkit} tpatch={tpatch} />
        </div>
      )}

      {/* Success modal */}
      {orderNumber && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true" aria-label={t("successTitle")}>
          <div className="w-full max-w-md border border-line bg-paper px-6 py-12 text-center shadow-2xl">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-ink text-on-ink">✓</span>
            <p className="eyebrow mt-5 text-mute">{t("successStatus")}</p>
            <h2 className="display mt-2 text-3xl text-ink">{t("successTitle")}</h2>
            <p className="mt-4 font-mono text-sm text-ink">
              {t("successOrder")}: <span className="font-semibold">{orderNumber}</span>
            </p>
            <p className="mx-auto mt-4 max-w-sm text-sm leading-relaxed text-mute">{t("successBody")}</p>
            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
              <Link href="/jerseys" className="inline-flex h-12 items-center justify-center bg-ink px-6 font-mono text-xs uppercase tracking-[0.14em] text-on-ink hover:bg-ink-2">
                {t("successContinue")}
              </Link>
              <Link href="/track-order" className="inline-flex h-12 items-center justify-center border border-line-strong px-6 font-mono text-xs uppercase tracking-[0.14em] text-ink hover:bg-ink hover:text-on-ink">
                {t("successTrack")}
              </Link>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

/** Order summary aside, shared by both steps. */
function OrderSummary({
  lines,
  subtotal,
  discount,
  total,
  promo,
  t,
  tkit,
  tpatch,
}: {
  lines: ReturnType<typeof useCart>["lines"];
  subtotal: number;
  discount: number;
  total: number;
  promo: PromoRule | null;
  t: ReturnType<typeof useTranslations>;
  tkit: ReturnType<typeof useTranslations>;
  tpatch: ReturnType<typeof useTranslations>;
}) {
  const tpromo = useTranslations("promo");
  return (
    <aside className="lg:sticky lg:top-24 lg:self-start">
      <div className="border border-line bg-card p-6">
        <h2 className="font-mono text-xs uppercase tracking-[0.16em] text-ink">{t("summary")}</h2>
        <ul className="mt-5 divide-y divide-line">
          {lines.map((line) => (
            <li key={line.lineId} className="flex gap-3 py-4">
              <div className="h-16 w-14 shrink-0 overflow-hidden border border-line bg-cloud">
                <ProductImage
                  imageUrl={line.imageUrl}
                  colorway={line.number ? { ...line.colorway, number: line.number } : line.colorway}
                  title={line.team}
                  seed={`co-${line.lineId}`}
                  className="h-full w-full p-1.5"
                />
              </div>
              <div className="flex flex-1 flex-col">
                <p className="text-sm font-semibold text-ink">{line.team}</p>
                <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-faint">
                  {tkit(line.kitChoice ?? line.kit)} · {line.size} · {tpatch(line.patch)} · ×{line.quantity}
                </p>
                {(line.name || line.number) && (
                  <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-ink">
                    {[line.name, line.number].filter(Boolean).join(" ")}
                  </p>
                )}
              </div>
              <span className="font-mono text-sm text-ink">{formatPrice(lineUnitPrice(line) * line.quantity)}</span>
            </li>
          ))}
        </ul>

        <div className="mt-5 border-t border-line pt-5">
          <PromoForm compact />
        </div>

        <dl className="mt-5 space-y-2 border-t border-line pt-5 text-sm">
          <div className="flex justify-between"><dt className="text-mute">{t("subtotal")}</dt><dd className="font-mono text-ink">{formatPrice(subtotal)}</dd></div>
          {discount > 0 && promo && (
            <div className="flex justify-between">
              <dt className="text-ink">{tpromo("discount")} ({promo.code})</dt>
              <dd className="font-mono text-ink">−{formatPrice(discount)}</dd>
            </div>
          )}
          <div className="flex justify-between"><dt className="text-mute">{t("shippingLine")}</dt><dd className="font-mono text-faint">{t("rateTbd")}</dd></div>
          <div className="flex justify-between border-t border-line pt-3 text-base"><dt className="font-semibold text-ink">{t("total")}</dt><dd className="font-mono text-ink">{formatPrice(total)}</dd></div>
        </dl>
      </div>
    </aside>
  );
}
