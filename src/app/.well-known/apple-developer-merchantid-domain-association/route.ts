import { APPLE_PAY_DOMAIN_FILE_URL } from "@/lib/revolut";

/**
 * Apple Pay domain validation file. Apple fetches it from this exact path when
 * the domain is registered for Apple Pay (Admin → Payments → "Register Apple Pay
 * domain"). The content is Revolut's published file, proxied as-is and cached
 * for a day, so it always matches what Revolut registers with Apple.
 */
export const revalidate = 86400;

export async function GET() {
  try {
    const res = await fetch(APPLE_PAY_DOMAIN_FILE_URL, { next: { revalidate: 86400 } });
    if (!res.ok) return new Response(`Upstream ${res.status}`, { status: 502 });
    const body = await res.text();
    return new Response(body, {
      headers: {
        "content-type": "text/plain; charset=utf-8",
        "cache-control": "public, max-age=3600, s-maxage=86400",
      },
    });
  } catch {
    return new Response("Validation file unavailable", { status: 502 });
  }
}
