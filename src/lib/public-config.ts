import "server-only";
import type { PixelConfig } from "./pixels";

/**
 * Public (non-secret) client config read on the SERVER at request time, so it
 * works on hosts that build the app without env vars (Google Cloud Run). On
 * Vercel the same NEXT_PUBLIC_* values are also inlined at build — same result.
 */
const v = (k: string) => process.env[k]?.trim() || undefined;

export function publicPixelConfig(): PixelConfig {
  return {
    meta: v("NEXT_PUBLIC_META_PIXEL_ID"),
    ga: v("NEXT_PUBLIC_GA_ID"),
    ads: v("NEXT_PUBLIC_GOOGLE_ADS_ID"),
    tiktok: v("NEXT_PUBLIC_TIKTOK_PIXEL_ID"),
    metricool: v("NEXT_PUBLIC_METRICOOL_HASH"),
  };
}

export function revolutPublicKey(): string {
  return v("NEXT_PUBLIC_REVOLUT_PUBLIC_KEY") ?? "";
}
