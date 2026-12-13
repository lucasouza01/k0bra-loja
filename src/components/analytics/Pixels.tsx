"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "@/i18n/navigation";
import { loadPixels, pixelPageView, setPixelConfig, type PixelConfig } from "@/lib/pixels";

/**
 * Loads the configured advertising pixels (Meta / Google / TikTok) once the
 * visitor has accepted analytics cookies, and sends a page view on each route
 * change. No pixels load until consent is given and at least one ID is set.
 */
export function Pixels({ config }: { config?: PixelConfig }) {
  const pathname = usePathname();
  if (config) setPixelConfig(config); // idempotent; before any pixel call below
  const first = useRef(true);

  useEffect(() => {
    loadPixels(); // no-op without consent or without configured IDs
    const onConsent = () => loadPixels();
    window.addEventListener("k0bra:consent-changed", onConsent);
    return () => window.removeEventListener("k0bra:consent-changed", onConsent);
  }, []);

  useEffect(() => {
    // The base load already sends the first page view; only track later changes.
    if (first.current) {
      first.current = false;
      return;
    }
    pixelPageView();
  }, [pathname]);

  return null;
}
