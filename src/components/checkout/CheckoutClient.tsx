"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import type { RevolutCheckoutCardField, RevolutCheckoutInstance, RevolutPaymentsModuleInstance } from "@revolut/checkout";
import { CardIcon, RevolutPayIcon, AppleIcon, GoogleIcon } from "@/components/ui/Icons";
import { Link, useRouter } from "@/i18n/navigation";
import { ProductImage } from "@/components/ui/ProductImage";
import { PromoForm } from "@/components/cart/PromoForm";
import { CheckIcon, TruckIcon, ChevronDownIcon } from "@/components/ui/Icons";
import { CardBrands } from "@/components/ui/CardBrands";
import { useCart } from "@/cart/useCart";
import { cartDeal, cartSubtotal, clearCart, lineUnitPrice, removeLine } from "@/cart/store";
import { shippingCentsFor, formatCents, promoFreeShipping } from "@/data/catalog";
import { placeOrder } from "@/app/[locale]/(store)/checkout/actions";
import { cn } from "@/lib/cn";
import { ApproxPrice, ChargedInEurNote, useDisplayCurrency } from "@/components/currency/CurrencyProvider";
import { FreeShipBar } from "@/components/cart/FreeShipBar";
import { CountrySelect } from "./CountrySelect";

// Minimum viable details to ship an order.
const FIELDS = ["name", "email", "phone", "address", "city", "postal", "country"] as const;
type Field = (typeof FIELDS)[number];
/** Phone is optional (only for the carrier). */
const REQUIRED = FIELDS.filter((f) => f !== "phone");
const emptyForm: Record<Field, string> = { name: "", email: "", phone: "", address: "", city: "", postal: "", country: "" };

const inputCls =
  "h-12 w-full rounded-xl border border-line bg-paper px-4 text-sm text-ink transition-colors placeholder:text-faint focus:border-ink focus:bg-card focus:outline-none";

// Primary buy button: black pill, prominent on mobile (bigger, shadowed, on top).
const primaryBtn =
  "order-first flex h-14 items-center justify-center gap-2 rounded-full bg-ink text-base font-semibold text-on-ink shadow-[0_14px_34px_-12px_rgba(0,0,0,0.6)] transition-colors hover:bg-ink-2 disabled:opacity-50 sm:order-none sm:text-sm sm:shadow-none";
// Secondary: a quiet ghost pill on mobile, a filled pill on desktop.
const secondaryBtn =
  "flex h-12 items-center justify-center rounded-full bg-transparent text-sm font-medium text-mute transition-colors hover:bg-cloud sm:h-14 sm:bg-cloud sm:text-ink sm:hover:bg-line";

/** Accepted card brands shown below the payment methods. */
function AcceptedCards({ label }: { label: string }) {
  return (
    <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-4">
      <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-faint">{label}</span>
      <CardBrands />
    </div>
  );
}

/** Decorative card graphic shown above the secure field (cosmetic — the real
 *  card number stays inside Revolut's secure field and is never exposed here). */
function CardVisual({ name }: { name: string }) {
  return (
    <div className="mx-auto mt-4 aspect-[1.586/1] w-full max-w-sm overflow-hidden rounded-2xl bg-gradient-to-br from-neutral-800 to-black p-5 text-white shadow-[0_18px_40px_-16px_rgba(0,0,0,0.6)]">
      <div className="flex items-center justify-between">
        <span className="h-7 w-10 rounded-md bg-white/20" aria-hidden />
        <span className="font-mono text-xs tracking-[0.2em] text-white/80">CARD</span>
      </div>
      <p className="mt-6 font-mono text-base tracking-[0.25em] text-white/90">•••• •••• •••• ••••</p>
      <div className="mt-4 flex items-end justify-between">
        <span className="max-w-[60%] truncate font-mono text-[11px] uppercase tracking-wider text-white/80">
          {name.trim() || "Cardholder"}
        </span>
        <span className="flex items-center" aria-hidden>
          <span className="h-5 w-5 rounded-full bg-[#eb001b]/90" />
          <span className="-ml-2 h-5 w-5 rounded-full bg-[#f79e1b]/90" />
        </span>
      </div>
    </div>
  );
}

/** Price with the euro amount prominent and the cents small/raised, mockup-style. */
function Money({ value, className }: { value: number; className?: string }) {
  const cents = Math.round(value * 100);
  const whole = Math.trunc(cents / 100);
  const dec = String(Math.abs(cents % 100)).padStart(2, "0");
  return (
    <span className={cn("font-semibold tracking-tight text-ink", className)}>
      €{whole}
      <span className="align-super text-[0.62em] font-medium text-faint">,{dec}</span>
    </span>
  );
}

export function CheckoutClient({
  paymentEnabled = false,
  bundle = false,
  revolutKey = "",
}: {
  paymentEnabled?: boolean;
  bundle?: boolean;
  /** Revolut public key from the server (request time); falls back to the build-time value. */
  revolutKey?: string;
}) {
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

  // Revolut payment (created once the order exists on step 2).
  type PayMethod = "card" | "revolutPay" | "applePay" | "googlePay";
  const [pay, setPay] = useState<{ token: string; mode: "prod" | "sandbox"; orderNo: string } | null>(null);
  const [method, setMethod] = useState<PayMethod>("card");
  const [walletAvailable, setWalletAvailable] = useState<"applePay" | "googlePay" | null>(null);
  // The wallet this DEVICE uses (iOS / Mac Safari → Apple Pay, Android → Google
  // Pay), so its button is always offered there — even before the payment
  // module confirms a card is set up. Read after mount (no SSR mismatch).
  const [deviceWallet, setDeviceWallet] = useState<"applePay" | "googlePay" | null>(null);
  // Set when the chosen wallet can't be used on this device right now.
  const [walletIssue, setWalletIssue] = useState<"applePay" | "googlePay" | null>(null);
  useEffect(() => {
    const ua = navigator.userAgent;
    const iOS = /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1);
    const macSafari = /Macintosh/i.test(ua) && /Safari/i.test(ua) && !/Chrome|Chromium|Edg|OPR|Firefox/i.test(ua);
    const android = /Android/i.test(ua);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDeviceWallet(iOS || macSafari ? "applePay" : android ? "googlePay" : null);
  }, []);
  const [rcReady, setRcReady] = useState(0);
  const [cardLoading, setCardLoading] = useState(false);
  // Storefront theme (<html data-theme>), so Revolut's card-field iframe — which
  // can't inherit our CSS — is drawn in matching colours (readable on dark).
  const [uiTheme, setUiTheme] = useState<"light" | "dark">("light");
  useEffect(() => {
    const el = document.documentElement;
    const read = () => setUiTheme(el.getAttribute("data-theme") === "dark" ? "dark" : "light");
    read();
    const obs = new MutationObserver(read);
    obs.observe(el, { attributes: true, attributeFilter: ["data-theme"] });
    return () => obs.disconnect();
  }, []);
  const mountRef = useRef<HTMLDivElement>(null);
  const fieldRef = useRef<RevolutCheckoutCardField | null>(null);
  const rcRef = useRef<RevolutCheckoutInstance | null>(null);
  const paymentsRef = useRef<RevolutPaymentsModuleInstance | null>(null);
  // Revolut Pay and Apple/Google Pay use the payments module, which needs the
  // public key. The card field only needs the order token.
  const publicToken = revolutKey || process.env.NEXT_PUBLIC_REVOLUT_PUBLIC_KEY || "";
  // Stable refs so the payment-mount effects don't re-run on every render
  // (useTranslations/useRouter return fresh identities each render). Synced in
  // an effect below — refs must not be written during render.
  const tRef = useRef(t);
  const routerRef = useRef(router);
  const emailRef = useRef(form.email);
  const totalRef = useRef(0);

  const subtotal = cartSubtotal(state);
  const deal = cartDeal(state, bundle); // code or 3-for-€120, the larger (never both)
  const discount = deal.discountEur;
  const itemsInBag = lines.reduce((n, l) => n + l.quantity, 0);
  const promoShipFree = deal.source !== "bundle" && promoFreeShipping(promo, subtotal, itemsInBag);
  const shipping = shippingCentsFor(delivery, subtotal, promoShipFree) / 100; // euros
  const total = subtotal - discount + shipping; // subtotal − discount + shipping
  const itemCount = lines.reduce((n, l) => n + l.quantity, 0);
  const missing = REQUIRED.filter((f) => !(form[f] ?? "").trim());
  // Pre-pick the visitor's country (from their IP) — they can change it.
  const visitorCountry = useDisplayCurrency().country;
  useEffect(() => {
    if (!visitorCountry) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setForm((s) => {
      if (s.country) return s;
      try {
        const name = new Intl.DisplayNames(["en"], { type: "region" }).of(visitorCountry);
        return name ? { ...s, country: name } : s;
      } catch {
        return s;
      }
    });
  }, [visitorCountry]);

  // Keep the stable refs in sync (updated after render, not during).
  useEffect(() => {
    tRef.current = t;
    routerRef.current = router;
    emailRef.current = form.email;
    totalRef.current = total;
  });

  function splitName() {
    const parts = form.name.trim().split(/\s+/);
    return { firstName: parts[0] ?? "", lastName: parts.slice(1).join(" ") };
  }

  function orderInput() {
    const { firstName, lastName } = splitName();
    return {
      firstName,
      lastName,
      email: form.email,
      address: form.address,
      city: form.city,
      postal: form.postal,
      country: form.country,
      phone: form.phone,
      deliveryMethod: delivery,
      promoCode: promo?.code,
      items: lines.map((l) => ({
        productId: l.productId,
        slug: l.slug,
        size: l.size,
        patch: l.patch,
        quantity: l.quantity,
        name: l.name,
        number: l.number,
        kitChoice: l.kitChoice,
      })),
    };
  }

  function mapError(code: string) {
    const known: Record<string, string> = {
      MISSING_FIELDS: t("errorRequired"),
      EMPTY: t("empty"),
      UNKNOWN_PRODUCT: t("errorUnavailable"),
    };
    return known[code] ?? code;
  }

  /** Handle a failed placeOrder result. Items that no longer exist in the
   *  catalogue are dropped from the bag so the customer can simply retry. */
  function handleOrderError(res: { error?: string; unknownItems?: string[] }) {
    if (res.error === "UNKNOWN_PRODUCT" && res.unknownItems?.length) {
      const gone = new Set(res.unknownItems);
      for (const l of lines) if (gone.has(l.slug) || gone.has(l.productId)) removeLine(l.lineId);
    }
    setError(mapError(res.error ?? ""));
  }

  /** A thrown server-action call. After a new deploy, a page opened earlier
   *  calls an action id the server no longer has — reload to pick up the new
   *  version (the bag is kept in localStorage). Anything else: generic error. */
  function handleThrown(e: unknown) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error("checkout:", msg);
    if (/server action|failed to find|older or newer deployment/i.test(msg) && typeof window !== "undefined") {
      setError(t("errorReloading"));
      window.location.reload();
      return;
    }
    setError(t("errorGeneric"));
  }

  /** Step 1 → 2. With payments on, create the order now so the inline card
   *  field can mount against its token. Without payments, just advance. */
  async function toPayment() {
    if (missing.length > 0) {
      setError(t("errorRequired"));
      return;
    }
    setError(null);
    if (!paymentEnabled) {
      setStep(2);
      if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    setSubmitting(true);
    try {
      const res = await placeOrder(orderInput());
      if (res.error) {
        handleOrderError(res);
        return;
      }
      if (res.payToken) {
        setPay({ token: res.payToken, mode: res.payMode ?? "sandbox", orderNo: res.orderNumber ?? "" });
        setStep(2);
        if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
      } else if (res.paymentUrl) {
        clearCart();
        window.location.href = res.paymentUrl;
      } else if (res.orderNumber) {
        clearCart();
        setOrderNumber(res.orderNumber);
      }
    } catch (e) {
      handleThrown(e);
    } finally {
      setSubmitting(false);
    }
  }

  /** Create the Revolut instance once we have an order token, and detect
   *  whether this device supports Apple Pay / Google Pay. */
  useEffect(() => {
    if (step !== 2 || !pay) return;
    let cancelled = false;
    (async () => {
      try {
        const RevolutCheckout = (await import("@revolut/checkout")).default;
        const rc = await RevolutCheckout(pay.token, pay.mode);
        if (cancelled) { rc.destroy(); return; }
        rcRef.current = rc;
        // Payments module (Revolut Pay + wallets) — needs the public key.
        if (publicToken) {
          try {
            const payments = await RevolutCheckout.payments({ locale: "auto", mode: pay.mode, publicToken });
            if (!cancelled) paymentsRef.current = payments;
            else payments.destroy();
            // Detect which wallet this browser/device can actually use.
            try {
              const probe = payments.paymentRequest(document.createElement("div"), {
                amount: Math.round(totalRef.current * 100),
                currency: "EUR",
                createOrder: () => Promise.resolve({ publicId: pay.token }),
                onSuccess() {},
                onError() {},
              });
              const m = await probe.canMakePayment();
              if (!cancelled) setWalletAvailable(m ?? null);
              probe.destroy();
            } catch { /* wallet detection best-effort */ }
          } catch { /* payments module optional */ }
        }
        if (!cancelled) setRcReady((n) => n + 1);
      } catch (e) {
        console.error("revolut init:", e);
        if (!cancelled) setError(tRef.current("errorGeneric"));
      }
    })();
    return () => {
      cancelled = true;
      try { fieldRef.current?.destroy(); } catch { /* noop */ }
      try { paymentsRef.current?.destroy(); } catch { /* noop */ }
      try { rcRef.current?.destroy(); } catch { /* noop */ }
      fieldRef.current = null;
      paymentsRef.current = null;
      rcRef.current = null;
    };
  }, [step, pay, publicToken]);

  /** Mount the selected payment method's widget into the form. */
  useEffect(() => {
    if (step !== 2 || !pay || !rcRef.current || !mountRef.current || rcReady === 0) return;
    const rc = rcRef.current;
    const target = mountRef.current;
    target.innerHTML = "";
    try { fieldRef.current?.destroy(); } catch { /* noop */ }
    fieldRef.current = null;
    /* eslint-disable react-hooks/set-state-in-effect */
    setCardLoading(method === "card");
    const complete = () => {
      clearCart();
      routerRef.current.push(`/checkout/complete?order=${encodeURIComponent(pay.orderNo)}`);
    };
    const fail = (e?: { message?: string }) => {
      setError((e && e.message) || tRef.current("errorGeneric"));
      setSubmitting(false);
    };
    try {
      if (method === "card") {
        // Text colour from our own tokens (light text on dark, charcoal on light).
        const css = getComputedStyle(target);
        const fg = css.color || (uiTheme === "dark" ? "#f6f5f1" : "#141414");
        fieldRef.current = rc.createCardField({
          target,
          theme: uiTheme,
          styles: {
            default: { color: fg, caretColor: fg },
            focused: { color: fg },
            autofilled: { color: fg },
            completed: { color: fg },
            invalid: { color: uiTheme === "dark" ? "#ff8a80" : "#b4231f" },
          },
          onSuccess: complete,
          onError: fail,
        });
        setCardLoading(false);
      } else if (method === "revolutPay") {
        const payments = paymentsRef.current;
        if (!payments) { setError(tRef.current("errorGeneric")); }
        else {
          const rpay = payments.revolutPay;
          // createOrder returns OUR server-created order token, so Revolut Pay
          // pays that order and the webhook matches it.
          rpay.mount(target, {
            currency: "EUR",
            totalAmount: Math.round(totalRef.current * 100),
            createOrder: () => Promise.resolve({ publicId: pay.token }),
          });
          rpay.on("payment", (p) => {
            if (p.type === "success") complete();
            else if (p.type === "error") fail(p.error as { message?: string });
          });
        }
      } else {
        // Apple Pay / Google Pay via the payments module. If this device can't
        // pay with it right now (no card in the wallet, unsupported browser…),
        // say so and point to card payment instead of showing an empty box.
        const wallet = method;
        setWalletIssue(null);
        const payments = paymentsRef.current;
        if (!payments) {
          setWalletIssue(wallet);
        } else {
          const pr = payments.paymentRequest(target, {
            amount: Math.round(totalRef.current * 100),
            currency: "EUR",
            createOrder: () => Promise.resolve({ publicId: pay.token }),
            onSuccess: complete,
            onError: fail,
          });
          pr.canMakePayment()
            .then((m) => {
              if (m) pr.render();
              else setWalletIssue(wallet);
            })
            .catch(() => setWalletIssue(wallet));
        }
      }
    } catch {
      setError(tRef.current("errorGeneric"));
      setCardLoading(false);
    }
    /* eslint-enable react-hooks/set-state-in-effect */
    return () => {
      try { fieldRef.current?.destroy(); } catch { /* noop */ }
      fieldRef.current = null;
      try { target.innerHTML = ""; } catch { /* noop */ }
    };
  }, [step, pay, method, rcReady, uiTheme]);

  /** Submit the inline card field (Revolut validates + charges the order). */
  function onPayCard() {
    if (!fieldRef.current) return;
    setError(null);
    setSubmitting(true);
    fieldRef.current.submit({ name: form.name.trim() || undefined, email: form.email.trim() || undefined });
  }

  /** No-payment flow: just record the PENDING order. */
  async function onPlaceUnpaid() {
    setError(null);
    setSubmitting(true);
    try {
      const res = await placeOrder(orderInput());
      if (res.error) {
        handleOrderError(res);
        return;
      }
      clearCart();
      if (res.orderNumber) setOrderNumber(res.orderNumber);
    } catch (e) {
      handleThrown(e);
    } finally {
      setSubmitting(false);
    }
  }

  function backToDetails() {
    setPay(null); // drop the widget / token; a fresh order is made on re-entry
    setMethod("card");
    setError(null);
    setStep(1);
  }

  const METHODS: { id: PayMethod; label: string; icon: typeof CardIcon }[] = [
    { id: "card", label: t("payCard"), icon: CardIcon },
    { id: "revolutPay", label: "Revolut Pay", icon: RevolutPayIcon },
    { id: "applePay", label: "Apple Pay", icon: AppleIcon },
    { id: "googlePay", label: "Google Pay", icon: GoogleIcon },
  ];
  // Card always available; Revolut Pay + wallets need the payments module
  // (public key). Wallets shown only where the browser can actually pay with
  // them (Apple Pay in Safari/Apple, Google Pay in Chrome/Android).
  const visibleMethods = METHODS.filter((m) => {
    if (m.id === "card") return true;
    if (!publicToken) return false;
    if (m.id === "applePay") return deviceWallet === "applePay" || walletAvailable === "applePay";
    if (m.id === "googlePay") return deviceWallet === "googlePay" || walletAvailable === "googlePay";
    return true; // revolutPay
  });

  const card = "rounded-3xl border border-black/5 bg-card p-6 shadow-[0_24px_60px_-28px_rgba(20,20,20,0.3)] sm:p-8";

  if (lines.length === 0 && !orderNumber) {
    return (
      <div className={cn(card, "flex flex-col items-center gap-5 py-16 text-center")}>
        {error && (
          <p role="alert" className="max-w-sm text-sm text-ink">
            {error}
          </p>
        )}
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
        {/* Header */}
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

        {/* Items */}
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
                <p className="line-clamp-2 text-[15px] font-semibold leading-snug text-ink">{line.team}</p>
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
                  <label key={f} className={cn("flex flex-col gap-1.5", (f === "name" || f === "address") && "sm:col-span-2")}>
                    <span className="text-[12px] font-medium text-mute">{t(`fields.${f}`)}</span>
                    {f === "country" ? (
                      <CountrySelect
                        value={form.country}
                        onChange={(v) => setForm((s) => ({ ...s, country: v }))}
                        firstCode={visitorCountry}
                        placeholder={t("fields.countryPick")}
                        className={inputCls}
                      />
                    ) : (
                      <input
                        type={f === "email" ? "email" : f === "phone" ? "tel" : "text"}
                        inputMode={f === "phone" ? "tel" : undefined}
                        value={form[f] ?? ""}
                        onChange={(e) => setForm((s) => ({ ...s, [f]: e.target.value }))}
                        autoComplete={f === "email" ? "email" : f === "phone" ? "tel" : f === "name" ? "name" : f === "postal" ? "postal-code" : f === "city" ? "address-level2" : "street-address"}
                        className={inputCls}
                      />
                    )}
                  </label>
                ))}
              </div>
            </section>

            <DeliverySection delivery={delivery} setDelivery={setDelivery} t={t} subtotal={subtotal} freeShipping={promoShipFree} />

            <div className="border-t border-line pt-6">
              <PromoForm compact />
            </div>
          </div>
        )}

        {/* STEP 2 — review + payment details inline */}
        {step === 2 && (
          <div className="mt-8 space-y-6">
            {/* Ship-to recap */}
            <div className="flex items-start justify-between gap-4 rounded-2xl bg-cloud/60 p-4">
              <div className="min-w-0 text-[13px]">
                <p className="font-semibold text-ink">{form.name}</p>
                <p className="text-mute">{form.address}</p>
                <p className="text-mute">{form.postal} {form.city}, {form.country}</p>
                <p className="text-mute">{form.email}</p>
                {form.phone?.trim() && <p className="text-mute">{form.phone}</p>}
                <p className="mt-1 text-faint">{t(`deliveryOptions.${delivery}.name`)}</p>
              </div>
              <button type="button" onClick={backToDetails} className="shrink-0 text-[12px] font-medium text-mute underline underline-offset-4 hover:text-ink">
                {t("editShipping")}
              </button>
            </div>

            {/* Payment details inline */}
            <section>
              <h2 className="text-sm font-semibold text-ink">{t("payment")}</h2>
              {paymentEnabled ? (
                <div className="mt-4">
                  {/* Method icon row */}
                  <div className="flex gap-3">
                    {visibleMethods.map((m) => {
                      const active = method === m.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => { setError(null); setMethod(m.id); }}
                          aria-label={m.label}
                          aria-pressed={active}
                          title={m.label}
                          className={cn(
                            "flex h-14 flex-1 items-center justify-center rounded-2xl border transition-colors",
                            active ? "border-ink bg-ink text-on-ink" : "border-line bg-card text-ink hover:border-line-strong",
                          )}
                        >
                          <m.icon width={22} height={22} />
                        </button>
                      );
                    })}
                  </div>
                  <p className="mt-2 text-[12px] font-medium text-mute">
                    {visibleMethods.find((m) => m.id === method)?.label}
                  </p>

                  {/* Decorative card (cosmetic) for the card method */}
                  {method === "card" && <CardVisual name={form.name} />}

                  {/* Label + hint so it's clear the line below takes number, expiry AND CVV */}
                  {method === "card" && (
                    <div className="mt-5">
                      <p id="card-details-label" className="text-sm font-semibold text-ink">{t("cardDetails")}</p>
                      <p className="mt-0.5 text-[12px] text-mute">{t("cardDetailsHint")}</p>
                    </div>
                  )}

                  {/* Revolut secure widget mounts here */}
                  <div
                    ref={mountRef}
                    aria-labelledby={method === "card" ? "card-details-label" : undefined}
                    className="mt-3 min-h-[48px] rounded-2xl border border-line bg-paper px-3 py-3 text-ink"
                  />
                  {cardLoading && <p className="mt-2 text-[11px] text-faint">{t("loadingCard")}</p>}
                  {method !== "card" && walletIssue !== method && (
                    <p className="mt-2 text-[11px] text-faint">{t("useMethodButton")}</p>
                  )}
                  {(method === "applePay" || method === "googlePay") && walletIssue === method && (
                    <div role="status" className="mt-2 rounded-xl border border-line bg-cloud p-4 text-[13px] leading-relaxed text-ink">
                      <p>{method === "applePay" ? t("walletUnavailableApple") : t("walletUnavailableGoogle")}</p>
                      <button
                        type="button"
                        onClick={() => { setError(null); setMethod("card"); }}
                        className="mt-3 font-mono text-[11px] uppercase tracking-[0.12em] text-ink underline underline-offset-4"
                      >
                        {t("payByCardInstead")}
                      </button>
                    </div>
                  )}

                  <div className="mt-3 flex items-center gap-2">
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
              <AcceptedCards label={t("acceptedCards")} />
            </section>
          </div>
        )}

        <FreeShipBar subtotal={subtotal} free={promoShipFree} className="mt-7" />

        {/* Totals */}
        <dl className="mt-5 space-y-2.5 border-t border-line pt-6 text-sm">
          <div className="flex items-center justify-between"><dt className="text-mute">{t("quantityLine")}</dt><dd className="font-mono text-ink">{String(itemCount).padStart(2, "0")}</dd></div>
          <div className="flex items-center justify-between"><dt className="text-mute">{t("subtotal")}</dt><dd><Money value={subtotal} className="text-[15px]" /></dd></div>
          {discount > 0 && (deal.source === "bundle" || promo) && (
            <div className="flex items-center justify-between">
              <dt className="text-ink">{deal.source === "bundle" ? tpromo("bundle") : `${tpromo("discount")} (${promo?.code})`}</dt>
              <dd className="font-semibold text-ink">−<Money value={discount} /></dd>
            </div>
          )}
          <div className="flex items-center justify-between">
            <dt className="text-mute">{t("shippingLine")}</dt>
            <dd>{shipping === 0 ? <span className="text-sm font-semibold text-ink">{t("free")}</span> : <Money value={shipping} className="text-[15px]" />}</dd>
          </div>
        </dl>

        {/* Total */}
        <div className="mt-5 flex items-end justify-between border-t border-line pt-5">
          <div>
            <p className="text-lg font-semibold tracking-tight text-ink">{t("total")}</p>
            <p className="mt-1 flex items-center gap-1.5 text-[12px] text-faint">
              <TruckIcon width={14} height={14} /> {t("freeReturns")}
            </p>
          </div>
          <span className="flex flex-col items-end">
            <Money value={total} className="text-2xl" />
            <ApproxPrice eur={total} />
          </span>
        </div>
        <ChargedInEurNote className="mt-2 text-right" />

        {error && (
          <p className="mt-5 break-words rounded-xl border border-[#f3c6c3] bg-[#fdeceb] px-3 py-2 text-[12px] leading-relaxed text-[#b4231f]">
            {error}
          </p>
        )}

        {/* Actions — sticky bottom bar on mobile so the buy button always stands out */}
        <div className="sticky bottom-0 z-20 -mx-6 mt-6 border-t border-line bg-card/95 px-6 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-[0_-10px_30px_-18px_rgba(20,20,20,0.35)] backdrop-blur sm:static sm:-mx-0 sm:mt-6 sm:border-0 sm:bg-transparent sm:px-0 sm:py-0 sm:pb-0 sm:shadow-none sm:backdrop-blur-none">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3">
            {step === 1 ? (
              <>
                <Link href="/jerseys" className={secondaryBtn}>
                  {t("successContinue")}
                </Link>
                <button type="button" onClick={toPayment} disabled={submitting} className={primaryBtn}>
                  {submitting ? t("placing") : <>{t("continuePayment")} <span aria-hidden>→</span></>}
                </button>
              </>
            ) : (
              <>
                <button type="button" onClick={backToDetails} className={secondaryBtn}>
                  ← {t("stepBack")}
                </button>
                {!paymentEnabled || method === "card" ? (
                  <button
                    type="button"
                    onClick={paymentEnabled ? onPayCard : onPlaceUnpaid}
                    disabled={submitting || (paymentEnabled && (cardLoading || !pay))}
                    className={primaryBtn}
                  >
                    {submitting
                      ? t("placing")
                      : <>{paymentEnabled ? t("payNow", { total: formatCents(Math.round(total * 100)) }) : t("placeOrder")} <span aria-hidden>→</span></>}
                  </button>
                ) : (
                  <div className="flex h-14 items-center justify-center rounded-xl bg-cloud px-3 text-center text-[11px] leading-snug text-faint">
                    {t("useMethodButton")}
                  </div>
                )}
              </>
            )}
          </div>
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
  subtotal,
  freeShipping,
}: {
  delivery: "standard" | "express";
  setDelivery: (d: "standard" | "express") => void;
  t: ReturnType<typeof useTranslations>;
  subtotal: number;
  freeShipping: boolean;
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
        {(["standard", "express"] as const).map((d) => {
          const price = shippingCentsFor(d, subtotal, freeShipping);
          return (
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
            <span className="shrink-0 rounded-full bg-cloud px-3 py-1 text-[11px] font-semibold text-ink">{price === 0 ? t("free") : formatCents(price)}</span>
            <ChevronDownIcon width={16} height={16} className="shrink-0 -rotate-90 text-faint" />
          </button>
          );
        })}
      </div>
    </section>
  );
}
