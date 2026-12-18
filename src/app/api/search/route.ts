import { NextResponse, type NextRequest } from "next/server";
import { suggestProducts } from "@/lib/products";
import { effectivePrice } from "@/data/catalog";

export const dynamic = "force-dynamic";

/**
 * Instant search suggestions for the search box: up to 6 active products
 * matching ?q= (served from the cached catalogue). Public, read-only, no
 * personal data. Short CDN cache so repeated queries cost nothing.
 */
export async function GET(req: NextRequest) {
  const q = (req.nextUrl.searchParams.get("q") ?? "").slice(0, 60);
  if (q.trim().length < 2) return NextResponse.json({ items: [] });
  const items = (await suggestProducts(q, 6)).map((p) => ({
    slug: p.slug,
    team: p.team,
    title: p.title,
    imageUrl: p.imageUrl ?? null,
    colorway: p.colorway,
    id: p.id,
    price: effectivePrice(p),
    out: p.stock <= 0,
  }));
  return NextResponse.json(
    { items },
    { headers: { "cache-control": "public, max-age=60, s-maxage=300" } },
  );
}
