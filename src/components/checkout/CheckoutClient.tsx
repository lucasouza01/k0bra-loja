"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { ProductImage } from "@/components/ui/ProductImage";
import { PromoForm } from "@/components/cart/PromoForm";
import { ShieldIcon, CheckIcon, TruckIcon, ChevronDownIcon } from "@/components/ui/Icons";
import { useCart } from "@/cart/useCart";
import { cartDiscount, cartSubtotal, cartTotal, clearCart, lineUnitPrice } from "@/cart/store";
import { placeOrder } from "@/app/[locale]/(store)/checkout/actions";
import { cn } from "@/lib/cn";

// Minimum viable details to ship an order.
const FIELDS = ["name", "email", "address", "city", "postal", "country"] as const;
type Field = (typeof FIELDS)[number];
const emptyForm: Record<Field, string> = { name: "", email: "", address: "", city: "", postal: "", country: "" };

const inputCls =
  "h-12 w-full rounded-xl border border-line bg-paper px-4 text-sm text-ink transition-colors placeholder:text-faint focus:border-ink focus:bg-card focus:outline-none";

/** Price with the euro amount prominent and the cents small/raised, mockup-style. */
function Money({ value, className }: { value: number; className?: string }) {
  return (
    <span className={cn("font-semibold tracking-tight text-ink", className)}>
      €{value}
      <span className="align-super text-[0.62em] font-medium text-faint">,00</span>
    </span>
  );
}

export function CheckoutClient({ paymentEnabled = false }: { paymentEnabled?: boolean }) {
  const t = useTranslations("checkout");
  const tkit = useTranslations("kit");
  const tpromo = useTranslations("promo");
  const router = useRouter();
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
  const itemCount = lines.reduce((n, l) => n + l.quantity, 0);
  const missing = FIELDS.filter((f) => !form[f].trim());

  function splitName() {
    const parts = form.name.trim().split(/\s+/);
    return { firstName: parts[0] ?? "", lastName: parts.slice(1).join(" ") };
  }

  function toPayment() {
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
      const { firstName, lastName } = splitName();
      const res = await placeOrder({
        firstName,
        lastName,
        email: form.email,
        address: form.address,
        city: form.city,
        postal: form.postal,
        country: form.country,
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
      if (res.error) {
        const known: Record<string, string> = {
          MISSING_FIELDS: t("errorRequired"),
          EMPTY: t("empty"),
          UNKNOWN_PRODUCT: t("errorGeneric"),
        };
        setError(known[res.error] ?? res.error);
        return;
      }
      if (res.payToken) {
        const orderNo = res.orderNumber ?? "";
        const RevolutCheckout = (await import("@revolut/checkout")).default;
        const instance = await RevolutCheckout(res.payToken, res.payMode ?? "sandbox");
        instance.payWithPopup({
          name: form.name.trim() || undefined,
          email: form.email.trim() || undefined,
          locale: "auto",
          onSuccess() {
            clearCart();
            router.push(`/checkout/complete?order=${encodeURIComponent(orderNo)}`);
          },
          onError(e) {
            setError((e && e.message) || t("errorGeneric"));
            setSubmitting(false);
          },
          onCancel() {
            setSubmitting(false);
          },
        });
        return;
      }
      clearCart();
      if (res.paymentUrl) {
        window.location.href = res.paymentUrl;
        return;
      }
      if (res.orderNumber) setOrderNumber(res.orderNumber);
    } catch (e) {
      setError(e instanceof Error && e.message === "MISSING_FIELDS" ? t("errorRequired") : t("errorGeneric"));
    } finally {
      setSubmitting(false);
    }
  }

  const card = "rounded-3xl border border-black/5 bg-card p-6 shadow-[0_24px_60px_-28px_rgba(20,20,20,0.3)] sm:p-8";

  // Empty bag (and no order just placed) → prompt to shop.
  if (lines.length === 0 && !orderNumber) {
    return (
      <div className={cn(card, "flex flex-col items-center gap-5 py-16 text-center")}>
        <p className="text-mute">{t("empty")}</p>
        <Link href="/jerseys" className="inline-flex h-12 items-center justify-center rounded-xl bg-ink px-8 text-sm font-medium text-on-ink transition-colors hover:bg-ink-2">
          {t("browse")}
        </Link>
      </div>
    );
  }

  return (
    <>
      <div className={card}>
        {/* Header: step counter + friendly title */}
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="font-mono text-xs tracking-[0.1em] text-faint">
              {String(step).padStart(2, "0")} <span className="text-line-strong/40">/</span> 02
            </p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
              {step === 1 ? t("steps.details") : t("steps.payment")}
            </h1>
          </div>
          <Link
            href="/jerseys"
            aria-label={t("successContinue")}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-cloud text-ink transition-colors hover:bg-line"
          >
            ✕
          </Link>
        </div>

        {/* Items (always visible, read-only) */}
        <ul className="mt-7 space-y-5">
          {lines.map((line) => (
            <li key={line.lineId} className="flex items-center gap-4">
              <div className="h-16 w-16 shrink-0 overflow-hidden rounded-2xl bg-cloud">
                <ProductImage
                  imageUrl={line.imageUrl}
                  colorway={line.number ? { ...line.colorway, number: line.number } : line.colorway}
                  title={line.team}
                  seed={`co-${line.lineId}`}
                  className="h-full w-full p-2"
                />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-semibold text-ink">{line.team}</p>
                <p className="mt-0.5 text-[13px] text-mute">
                  {line.size} · {tkit(line.kitChoice ?? line.kit)}
                  {(line.name || line.number) && ` · ${[line.name, line.number].filter(Boolean).join(" ")}`}
                </p>
              </div>
              <span className="shrink-0 rounded-full bg-cloud px-3 py-1 font-mono text-xs text-ink">×{String(line.quantity).padStart(2, "0")}</span>
              <Money value={lineUnitPrice(line) * line.quantity} className="w-20 shrink-0 text-right text-[15px]" />
            </li>
          ))}
        </ul>

        {/* STEP 1 — details */}
        {step === 1 && (
          <div className="mt-8 space-y-7">
            <section>
              <h2 className="text-sm font-semibold text-ink">{t("steps.details")}</h2>
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {FIELDS.map((f) => (
                  <label key={f} className={cn("flex flex-col gap-1.5", (f === "name" || f === "address" || f === "email") && "sm:col-span-2")}>
                    <span className="text-[12px] font-medium text-mute">{t(`fields.${f}`)}</span>
                    <input
                      type={f === "email" ? "email" : "text"}
                      value={form[f]}
                      onChange={(e) => setForm((s) => ({ ...s, [f]: e.target.value }))}
                      autoComplete={f === "email" ? "email" : f === "name" ? "name" : f === "postal" ? "postal-code" : f === "country" ? "country-name" : f === "city" ? "address-level2" : "street-address"}
                      className={inputCls}
                    />
                  </label>
                ))}
              </div>
            </section>

            <DeliverySection delivery={delivery} setDelivery={setDelivery} t={t} />
          </div>
        )}

        {/* STEP 2 — payment */}
        {step === 2 && (
          <div className="mt-8 space-y-6">
            {/* Ship-to recap */}
            <div className="flex items-start justify-between gap-4 rounded-2xl bg-cloud/60 p-4">
              <div className="min-w-0 text-[13px]">
                <p className="font-semibold text-ink">{form.name}</p>
                <p className="text-mute">{form.address}</p>
                <p className="text-mute">{form.postal} {form.city}, {form.country}</p>
                <p className="text-mute">{form.email}</p>
                <p className="mt-1 text-faint">{t(`deliveryOptions.${delivery}.name`)}</p>
              </div>
              <button type="button" onClick={() => setStep(1)} className="shrink-0 text-[12px] font-medium text-mute underline underline-offset-4 hover:text-ink">
                {t("editShipping")}
              </button>
            </div>

            {/* Payment method */}
            <section>
              <h2 className="text-sm font-semibold text-ink">{t("payment")}</h2>
              {paymentEnabled ? (
                <div className="mt-4 overflow-hidden rounded-2xl border border-line">
                  <div className="flex items-start gap-4 p-4">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-ink text-on-ink">
                      <ShieldIcon width={20} height={20} />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-ink">{t("payRevolutTitle")}</p>
                      <p className="mt-1 text-xs leading-relaxed text-mute">{t("payRevolutNote")}</p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <span className="rounded-full bg-cloud px-3 py-1 text-[11px] font-medium text-ink">{t("payCard")}</span>
                        <span className="rounded-full bg-cloud px-3 py-1 text-[11px] font-medium text-ink">Revolut Pay</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 border-t border-line bg-cloud/50 px-4 py-3">
                    <CheckIcon width={14} height={14} className="shrink-0 text-ink" />
                    <span className="text-[11px] leading-relaxed text-faint">{t("securePayNote")}</span>
                  </div>
                </div>
              ) : (
                <div className="mt-4 rounded-2xl bg-cloud/60 p-4">
                  <p className="text-sm text-ink">{t("paymentNotConfigured")}</p>
                  <p className="mt-2 text-xs leading-relaxed text-faint">{t("paymentNote")}</p>
                </div>
              )}
            </section>
          </div>
        )}

        {/* Promo + totals */}
        <div className="mt-7 border-t border-line pt-6">
          <PromoForm compact />
        </div>

        <dl className="mt-5 space-y-2.5 text-sm">
          <div className="flex items-center justify-between"><dt className="text-mute">{t("quantityLine")}</dt><dd className="font-mono text-ink">{String(itemCount).padStart(2, "0")}</dd></div>
          <div className="flex items-center justify-between"><dt className="text-mute">{t("subtotal")}</dt><dd><Money value={subtotal} className="text-[15px]" /></dd></div>
          {discount > 0 && promo && (
            <div className="flex items-center justify-between">
              <dt className="text-ink">{tpromo("discount")} ({promo.code})</dt>
              <dd className="font-semibold text-ink">−<Money value={discount} /></dd>
            </div>
          )}
          <div className="flex items-center justify-between"><dt className="text-mute">{t("shippingLine")}</dt><dd className="text-sm text-faint">{t("rateTbd")}</dd></div>
        </dl>

        {/* Total */}
        <div className="mt-5 flex items-end justify-between border-t border-line pt-5">
          <div>
            <p className="text-lg font-semibold tracking-tight text-ink">{t("total")}</p>
            <p className="mt-1 flex items-center gap-1.5 text-[12px] text-faint">
              <TruckIcon width={14} height={14} /> {t("freeReturns")}
            </p>
          </div>
          <Money value={total} className="text-2xl" />
        </div>

        {error && (
          <p className="mt-5 break-words rounded-xl border border-[#f3c6c3] bg-[#fdeceb] px-3 py-2 text-[12px] leading-relaxed text-[#b4231f]">
            {error}
          </p>
        )}

        {/* Actions */}
        <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {step === 1 ? (
            <>
              <Link href="/jerseys" className="flex h-14 items-center justify-center rounded-xl bg-cloud text-sm font-medium text-ink transition-colors hover:bg-line">
                {t("successContinue")}
              </Link>
              <button
                type="button"
                onClick={toPayment}
                className="flex h-14 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-neutral-900 to-black text-sm font-medium text-white transition-opacity hover:opacity-95"
              >
                {t("continuePayment")} <span aria-hidden>→</span>
              </button>
            </>
          ) : (
            <>
              <button type="button" onClick={() => setStep(1)} className="flex h-14 items-center justify-center rounded-xl bg-cloud text-sm font-medium text-ink transition-colors hover:bg-line">
                ← {t("stepBack")}
              </button>
              <button
                type="button"
                onClick={onPlace}
                disabled={submitting}
                className="flex h-14 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-neutral-900 to-black text-sm font-medium text-white transition-opacity hover:opacity-95 disabled:opacity-50"
              >
                {submitting
                  ? paymentEnabled ? t("redirecting") : t("placing")
                  : <>{paymentEnabled ? t("payNow", { total: `€${total}` }) : t("placeOrder")} <span aria-hidden>→</span></>}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Success modal (no-payment flow) */}
      {orderNumber && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true" aria-label={t("successTitle")}>
          <div className="w-full max-w-md rounded-3xl bg-paper px-6 py-12 text-center shadow-2xl">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-ink text-on-ink">✓</span>
            <p className="mt-5 text-xs uppercase tracking-[0.14em] text-mute">{t("successStatus")}</p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-ink">{t("successTitle")}</h2>
            <p className="mt-4 font-mono text-sm text-ink">
              {t("successOrder")}: <span className="font-semibold">{orderNumber}</span>
            </p>
            <p className="mx-auto mt-4 max-w-sm text-sm leading-relaxed text-mute">{t("successBody")}</p>
            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
              <Link href="/jerseys" className="inline-flex h-12 items-center justify-center rounded-xl bg-ink px-6 text-sm font-medium text-on-ink hover:bg-ink-2">
                {t("successContinue")}
              </Link>
              <Link href="/track-order" className="inline-flex h-12 items-center justify-center rounded-xl bg-cloud px-6 text-sm font-medium text-ink hover:bg-line">
                {t("successTrack")}
              </Link>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

/** Delivery options, mockup-style rounded cards with an icon. */
function DeliverySection({
  delivery,
  setDelivery,
  t,
}: {
  delivery: "standard" | "express";
  setDelivery: (d: "standard" | "express") => void;
  t: ReturnType<typeof useTranslations>;
}) {
  return (
    <section>
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-ink">{t("delivery")}</h2>
        <Link href="/shipping" className="text-[12px] font-medium text-mute hover:text-ink">
          {t("learnMore")} <span aria-hidden>›</span>
        </Link>
      </div>
      <div className="mt-4 space-y-3">
        {(["standard", "express"] as const).map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => setDelivery(d)}
            className={cn(
              "flex w-full items-center gap-4 rounded-2xl border p-3.5 text-left transition-colors",
              delivery === d ? "border-ink bg-cloud/40" : "border-line hover:border-line-strong",
            )}
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-cloud text-ink">
              <TruckIcon width={20} height={20} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-ink">{t(`deliveryOptions.${d}.name`)}</span>
              <span className="block text-[12px] text-mute">{t(`deliveryOptions.${d}.note`)}</span>
            </span>
            <span className="shrink-0 rounded-full bg-cloud px-3 py-1 text-[11px] font-medium text-mute">{t("rateTbd")}</span>
            <ChevronDownIcon width={16} height={16} className="shrink-0 -rotate-90 text-faint" />
          </button>
        ))}
      </div>
    </section>
  );
}
