"use client";

import { useState } from "react";
import { registerRevolutWebhookAction, type RegisterWebhookResult } from "./actions";

/**
 * One-click Revolut webhook registration. Revolut has no dashboard toggle for
 * webhooks, so the admin clicks here; we register the ORDER_COMPLETED webhook
 * via the API and show the signing secret to paste into REVOLUT_WEBHOOK_SECRET.
 */
export function RegisterWebhook({ alreadyConfigured }: { alreadyConfigured: boolean }) {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<RegisterWebhookResult | null>(null);

  async function run() {
    setBusy(true);
    try {
      setResult(await registerRevolutWebhookAction());
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-xl border border-line bg-card p-5 admin-shadow">
      <h2 className="text-sm font-semibold text-ink">Webhook</h2>
      <p className="mt-2 max-w-2xl text-[13px] leading-relaxed text-mute">
        Revolut confirms payments by calling this site. There is no webhook button in the Revolut
        dashboard — click below to register it, then copy the signing secret into the{" "}
        <span className="font-mono text-ink">REVOLUT_WEBHOOK_SECRET</span> environment variable and
        redeploy.
      </p>

      {alreadyConfigured && (
        <p className="mt-3 inline-flex items-center rounded-full bg-[color:var(--success-bg)] px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.08em] text-[color:var(--success-fg)]">
          Signing secret is set
        </p>
      )}

      <button
        type="button"
        onClick={run}
        disabled={busy}
        className="mt-4 h-10 rounded-md bg-ink px-4 font-mono text-[11px] uppercase tracking-[0.1em] text-on-ink transition-colors hover:bg-ink-2 disabled:opacity-50"
      >
        {busy ? "Registering…" : "Register webhook with Revolut"}
      </button>

      {result && result.ok && (
        <div className="mt-4 rounded-lg border border-line bg-paper p-4">
          <p className="text-[13px] text-ink">
            Webhook registered for <span className="font-mono">{result.webhookUrl}</span>.
          </p>
          {result.signingSecret ? (
            <>
              <p className="mt-3 font-mono text-[10px] uppercase tracking-[0.12em] text-faint">
                Signing secret — copy into REVOLUT_WEBHOOK_SECRET
              </p>
              <code className="mt-1 block overflow-x-auto rounded-md border border-line bg-cloud px-3 py-2 font-mono text-[13px] text-ink">
                {result.signingSecret}
              </code>
              <p className="mt-2 text-[12px] leading-relaxed text-faint">
                Paste this into your host&rsquo;s environment variables as{" "}
                <span className="font-mono text-ink">REVOLUT_WEBHOOK_SECRET</span>, then redeploy.
                It is shown once — save it now.
              </p>
            </>
          ) : (
            <p className="mt-2 text-[12px] text-faint">
              Registered, but no signing secret was returned — check the Revolut dashboard.
            </p>
          )}
        </div>
      )}

      {result && !result.ok && (
        <p className="mt-4 rounded-md border border-[color:var(--danger-border)] bg-[color:var(--danger-bg)] px-3 py-2 font-mono text-[11px] text-[color:var(--danger-fg)]">
          {result.error}
        </p>
      )}
    </div>
  );
}
