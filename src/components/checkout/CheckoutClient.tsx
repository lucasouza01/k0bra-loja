"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { JerseyGraphic } from "@/components/ui/JerseyGraphic";
import { useCart } from "@/cart/useCart";
import { cartSubtotal } from "@/cart/store";
import { formatPrice } from "@/data/catalog";
import { cn } from "@/lib/cn";

const FIELDS = ["firstName", "lastName", "email", "address", "city", "postal", "country"] as const;

/** Checkout preview. UI only — no payment integration, so no order is ever placed. */
export function CheckoutClient() {
  const t = useTranslations("checkout");
  const tkit = useTranslations("kit");
  const tpatch = useTranslations("patch");
  const { lines, open } = useCart();
  const [delivery, setDelivery] = useState<"standard" | "express">("standard");

  const subtotal = cartSubtotal({ lines, open });

  if (lines.length === 0) {
    return (
      <div className="flex flex-col items-center gap-5 border border-line bg-cloud px-6 py-20 text-center">
        <p className="text-mute">{t("empty")}</p>
        <Link
          href="/jerseys"
          className="inline-flex h-12 items-center justify-center bg-ink px-8 font-mono text-xs uppercase tracking-[0.16em] text-on-ink transition-colors hover:bg-ink-2"
        >
          {t("browse")}
        </Link>
      </div>
    );
  }

  return (
    <div className="grid gap-12 lg:grid-cols-[1.2fr_0.8fr]">
      {/* Left: forms */}
      <div>
        <section>
          <h2 className="font-mono text-xs uppercase tracking-[0.16em] text-ink">{t("shipping")}</h2>
          <form className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2" onSubmit={(e) => e.preventDefault()} noValidate>
            {FIELDS.map((f) => (
              <label key={f} className={cn("flex flex-col gap-1.5", (f === "address" || f === "email") && "sm:col-span-2")}>
                <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-mute">{t(`fields.${f}`)}</span>
                <input
                  type={f === "email" ? "email" : "text"}
                  autoComplete={
                    f === "email" ? "email" : f === "firstName" ? "given-name" : f === "lastName" ? "family-name" : f === "postal" ? "postal-code" : f === "country" ? "country-name" : f === "city" ? "address-level2" : "street-address"
                  }
                  className="h-12 border border-line-strong bg-card px-3 text-sm text-ink focus:outline-none focus-visible:outline-2 focus-visible:outline-ink"
                />
              </label>
            ))}
          </form>
        </section>

        <section className="mt-10">
          <h2 className="font-mono text-xs uppercase tracking-[0.16em] text-ink">{t("delivery")}</h2>
          <div className="mt-5 flex flex-col gap-3">
            {(["standard", "express"] as const).map((d) => (
              <label
                key={d}
                className={cn(
                  "flex cursor-pointer items-center justify-between border p-4 transition-colors",
                  delivery === d ? "border-ink" : "border-line hover:border-line-strong",
                )}
              >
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

        <section className="mt-10">
          <h2 className="font-mono text-xs uppercase tracking-[0.16em] text-ink">{t("payment")}</h2>
          <div className="mt-5 border border-line bg-cloud p-5">
            <p className="text-sm text-ink">{t("paymentNotConfigured")}</p>
            <p className="mt-2 text-xs leading-relaxed text-faint">{t("paymentNote")}</p>
            <ul className="mt-4 flex flex-wrap gap-2" aria-hidden="true">
              {[0, 1, 2, 3].map((i) => (
                <li key={i} className="flex h-7 w-11 items-center justify-center border border-line opacity-40">
                  <span className="h-3 w-7 bg-faint/40" />
                </li>
              ))}
            </ul>
          </div>
        </section>
      </div>

      {/* Right: summary */}
      <aside className="lg:sticky lg:top-24 lg:self-start">
        <div className="border border-line bg-card p-6">
          <h2 className="font-mono text-xs uppercase tracking-[0.16em] text-ink">{t("summary")}</h2>
          <ul className="mt-5 divide-y divide-line">
            {lines.map((line) => (
              <li key={line.lineId} className="flex gap-3 py-4">
                <div className="h-16 w-14 shrink-0 border border-line bg-cloud">
                  <JerseyGraphic colorway={line.colorway} seed={`co-${line.lineId}`} className="h-full w-full p-1.5" />
                </div>
                <div className="flex flex-1 flex-col">
                  <p className="text-sm font-semibold text-ink">{line.team}</p>
                  <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-faint">
                    {tkit(line.kit)} · {line.size} · {tpatch(line.patch)} · ×{line.quantity}
                  </p>
                </div>
                <span className="font-mono text-sm text-ink">{formatPrice(line.priceEur * line.quantity)}</span>
              </li>
            ))}
          </ul>

          <dl className="mt-5 space-y-2 border-t border-line pt-5 text-sm">
            <div className="flex justify-between">
              <dt className="text-mute">{t("subtotal")}</dt>
              <dd className="font-mono text-ink">{formatPrice(subtotal)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-mute">{t("shippingLine")}</dt>
              <dd className="font-mono text-faint">{t("rateTbd")}</dd>
            </div>
            <div className="flex justify-between border-t border-line pt-3 text-base">
              <dt className="font-semibold text-ink">{t("total")}</dt>
              <dd className="font-mono text-ink">{formatPrice(subtotal)}</dd>
            </div>
          </dl>

          <button
            type="button"
            disabled
            className="mt-6 flex h-14 w-full cursor-not-allowed items-center justify-center bg-ink/40 font-mono text-xs uppercase tracking-[0.16em] text-on-ink"
          >
            {t("placeOrderDisabled")}
          </button>
          <p className="mt-3 text-center text-xs leading-relaxed text-faint">{t("previewNote")}</p>
        </div>
      </aside>
    </div>
  );
}
