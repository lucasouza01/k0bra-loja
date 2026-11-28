"use client";

import { useState } from "react";
import { registerApplePayDomainsAction, type ApplePayDomainResult } from "./actions";

/**
 * One-click Apple Pay domain registration. Apple Pay only appears at checkout
 * once this site's domain is registered with Revolut (which verifies it with
 * Apple through the /.well-known validation file served by the store).
 */
export function RegisterApplePay() {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ApplePayDomainResult | null>(null);

  async function run() {
    setBusy(true);
    try {
      setResult(await registerApplePayDomainsAction());
    } finally {
      setBusy(false);
    }
  }

  const ok = "bg-[color:var(--success-bg)] text-[color:var(--success-fg)]";
  const bad = "bg-[color:var(--danger-bg)] text-[color:var(--danger-fg)]";

  return (
    <div className="rounded-xl border border-line bg-card p-5 admin-shadow">
      <h2 className="text-sm font-semibold text-ink">Apple Pay</h2>
      <p className="mt-2 max-w-2xl text-[13px] leading-relaxed text-mute">
        Apple Pay only shows at checkout after this domain is registered with Revolut (Revolut then verifies it
        with Apple). Click once — it registers the domain the store runs on (www). It is safe to click again. After
        that, Apple Pay appears in Safari on iPhone / Mac for customers with a card in Apple Wallet.
      </p>

      <button
        type="button"
        onClick={run}
        disabled={busy}
        className="mt-4 h-10 rounded-md bg-ink px-4 font-mono text-[11px] uppercase tracking-[0.1em] text-on-ink transition-colors hover:bg-ink-2 disabled:opacity-50"
      >
        {busy ? "Registering…" : "Register Apple Pay domain"}
      </button>

      {result && (
        <ul className="mt-4 space-y-2 text-[13px]">
          <li className="flex flex-wrap items-center gap-2">
            <span className={`rounded-full px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.08em] ${result.file.ok ? ok : bad}`}>
              {result.file.ok ? "OK" : "Problem"}
            </span>
            <span className="text-ink">Validation file</span>
            <span className="text-faint">{result.file.detail}</span>
          </li>
          {result.domains.map((d) => (
            <li key={d.domain} className="flex flex-wrap items-center gap-2">
              <span className={`rounded-full px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.08em] ${d.ok ? ok : bad}`}>
                {d.ok ? "Registered" : "Failed"}
              </span>
              <span className="font-mono text-ink">{d.domain}</span>
              {d.error && <span className="break-all font-mono text-[11px] text-faint">{d.error}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
