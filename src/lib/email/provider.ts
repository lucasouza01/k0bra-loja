import "server-only";

/**
 * Email delivery via Resend's HTTP API (plain fetch — no SDK dependency).
 * Configured with RESEND_API_KEY + EMAIL_FROM. When either is missing nothing
 * is sent and callers record the attempt as "skipped" — the store never
 * pretends an email went out.
 */
export function emailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
}

/** Where admin-facing notifications go (falls back to the admin login email). */
export function adminNotifyEmail(): string | null {
  return process.env.ADMIN_NOTIFY_EMAIL || process.env.ADMIN_EMAIL || null;
}

/** Public origin for links inside emails (no trailing slash), or "" if unknown. */
export function siteUrl(): string {
  const explicit = process.env.SITE_URL || process.env.NEXT_PUBLIC_SITE_URL;
  if (explicit) return explicit.replace(/\/+$/, "");
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  return vercel ? `https://${vercel}` : "";
}

export type SendResult = { ok: true } | { ok: false; error: string };

export async function sendEmail(msg: { to: string; subject: string; html: string; text: string }): Promise<SendResult> {
  if (!emailConfigured()) return { ok: false, error: "NOT_CONFIGURED" };
  try {
    const res = await fetch(`${process.env.RESEND_API_URL || "https://api.resend.com"}/emails`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM,
        to: [msg.to],
        subject: msg.subject,
        html: msg.html,
        text: msg.text,
        ...(process.env.EMAIL_REPLY_TO ? { reply_to: process.env.EMAIL_REPLY_TO } : {}),
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (res.ok) return { ok: true };
    const body = await res.text().catch(() => "");
    return { ok: false, error: `HTTP ${res.status} ${body.slice(0, 300)}` };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}
