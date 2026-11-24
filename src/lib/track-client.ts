// First-party, client-side analytics sender. No PII: a random per-browser id
// plus first-touch attribution (source/medium/campaign/referrer). Every call is
// best-effort and never throws. Server records the event via /api/track.

const SID_KEY = "k0bra.sid";
const ATTR_KEY = "k0bra.attr";

type Attr = { source: string; medium: string; campaign: string; referrer: string };

/** Stable random id for this browser (created once, kept in localStorage). */
function getSessionId(): string {
  try {
    let s = localStorage.getItem(SID_KEY);
    if (!s) {
      s =
        (typeof crypto !== "undefined" && crypto.randomUUID && crypto.randomUUID()) ||
        `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      localStorage.setItem(SID_KEY, s);
    }
    return s;
  } catch {
    return "anon";
  }
}

/** First-touch attribution: captured once, then reused for the whole browser. */
function getAttribution(): Attr {
  const empty: Attr = { source: "", medium: "", campaign: "", referrer: "" };
  try {
    const existing = localStorage.getItem(ATTR_KEY);
    if (existing) return JSON.parse(existing) as Attr;
    const u = new URL(location.href);
    const p = u.searchParams;
    const referrer = (document.referrer || "").slice(0, 200);
    let source = (p.get("utm_source") || "").slice(0, 80);
    const medium = (p.get("utm_medium") || "").slice(0, 80);
    const campaign = (p.get("utm_campaign") || "").slice(0, 120);
    // No UTM? derive the source from the referring domain (ignore our own host).
    if (!source && referrer) {
      try {
        const host = new URL(referrer).hostname.replace(/^www\./, "");
        if (host && !host.includes(location.hostname)) source = host.slice(0, 80);
      } catch {
        /* ignore */
      }
    }
    const attr: Attr = { source, medium, campaign, referrer };
    localStorage.setItem(ATTR_KEY, JSON.stringify(attr));
    return attr;
  } catch {
    return empty;
  }
}

import { hasAnalyticsConsent } from "./consent";

export type TrackType = "page_view" | "add_to_cart" | "purchase" | "heartbeat";

/** Send one analytics event (fire-and-forget; survives page navigation).
 *  No-op until the visitor has accepted analytics cookies. */
export function track(type: TrackType, extra?: { path?: string; value?: number; ref?: string }): void {
  try {
    if (typeof window === "undefined") return;
    if (!hasAnalyticsConsent()) return;
    const attr = getAttribution();
    const payload = JSON.stringify({ sessionId: getSessionId(), type, ...attr, ...extra });
    if (typeof navigator !== "undefined" && navigator.sendBeacon) {
      navigator.sendBeacon("/api/track", new Blob([payload], { type: "application/json" }));
    } else {
      fetch("/api/track", {
        method: "POST",
        body: payload,
        keepalive: true,
        headers: { "content-type": "application/json" },
      }).catch(() => {});
    }
  } catch {
    /* analytics must never break the store */
  }
}
