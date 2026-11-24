// Cookie-consent helper (client-side). "all" = essential + analytics/marketing;
// "essential" = essential only. Null = not decided yet. Wrapped in try/catch so
// a private window or blocked storage never breaks the page.
const KEY = "k0bra.consent";
export type Consent = "all" | "essential";

export function getConsent(): Consent | null {
  try {
    const v = localStorage.getItem(KEY);
    return v === "all" || v === "essential" ? v : null;
  } catch {
    return null;
  }
}

export function setConsent(v: Consent): void {
  try {
    localStorage.setItem(KEY, v);
  } catch {
    /* ignore */
  }
}

/** True only when the visitor accepted analytics/marketing cookies. */
export function hasAnalyticsConsent(): boolean {
  return getConsent() === "all";
}
