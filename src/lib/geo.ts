/**
 * Visitor country (ISO-2) from the edge in front of the app: Vercel
 * (`x-vercel-ip-country`) or Cloudflare (`cf-ipcountry`, when the store runs
 * on its own server behind Cloudflare — see deploy/). Never trusted from the
 * client body. Cloudflare's "XX" (unknown) and "T1" (Tor) count as unknown.
 */
export function ipCountry(h: Headers): string | null {
  const c = (h.get("x-vercel-ip-country") || h.get("cf-ipcountry") || "").toUpperCase();
  return /^[A-Z]{2}$/.test(c) && c !== "XX" && c !== "T1" ? c : null;
}
