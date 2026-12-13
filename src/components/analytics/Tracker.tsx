"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "@/i18n/navigation";
import { track } from "@/lib/track-client";

/**
 * Mounted once in the storefront layout. Sends a `page_view` on every route
 * change (funnel stages are derived from the path server-side) and a periodic
 * `heartbeat` so the admin can show who is on the site right now. Admin pages
 * live in a separate layout and are never tracked.
 */
export function Tracker() {
  const pathname = usePathname();
  const pathRef = useRef(pathname);

  useEffect(() => {
    pathRef.current = pathname;
    track("page_view", { path: pathname });
  }, [pathname]);

  // Every 60 s while the tab is visible, and only for the first 10 min on the
  // same page (each beat is a server call — Vercel free plan, Dec 2026).
  useEffect(() => {
    let beats = 0;
    const beat = () => {
      if (beats >= 10) return;
      if (typeof document !== "undefined" && document.visibilityState === "visible") {
        beats++;
        track("heartbeat", { path: pathRef.current });
      }
    };
    const id = setInterval(beat, 60000);
    return () => clearInterval(id);
  }, [pathname]);

  // When the visitor accepts analytics cookies, count the page they're on now.
  useEffect(() => {
    const onConsent = () => track("page_view", { path: pathRef.current });
    window.addEventListener("k0bra:consent-changed", onConsent);
    return () => window.removeEventListener("k0bra:consent-changed", onConsent);
  }, []);

  return null;
}
