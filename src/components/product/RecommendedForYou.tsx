"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Container } from "@/components/ui/Container";
import { ProductImage } from "@/components/ui/ProductImage";
import { effectivePrice, formatPrice } from "@/data/catalog";
import { recommendAction } from "@/app/[locale]/(store)/product/recommend-action";
import type { RecommendResult } from "@/lib/recommend";

/**
 * "Recommended for You" — AI product recommendations shown at the base of every
 * product detail view. Fetches on mount (so we can show a loading state), then
 * renders the 2 picks. Powered by Claude Opus 4.8 when configured; otherwise it
 * falls back to a category match and labels itself accordingly (no fake AI claim).
 */
export function RecommendedForYou({ productId }: { productId: string }) {
  const t = useTranslations("recommend");
  const [data, setData] = useState<RecommendResult | null>(null);

  useEffect(() => {
    let alive = true;
    // Fetch-on-mount so we can show a loading state; setState here is intentional.
    /* eslint-disable react-hooks/set-state-in-effect */
    setData(null);
    (async () => {
      let res: RecommendResult;
      try {
        res = await recommendAction(productId);
      } catch {
        res = { source: "related", items: [] };
      }
      if (alive) setData(res);
    })();
    /* eslint-enable react-hooks/set-state-in-effect */
    return () => {
      alive = false;
    };
  }, [productId]);

  const loading = data === null;
  if (!loading && data.items.length === 0) return null;

  return (
    <section className="border-t border-line bg-cloud py-14">
      <Container>
        <div className="mb-8 flex items-end justify-between gap-4 border-b border-line pb-4">
          <div>
            <p className="eyebrow mb-2 text-mute">
              {loading ? t("eyebrowLoading") : data.source === "ai" ? t("eyebrowAi") : t("eyebrowRelated")}
            </p>
            <h2 className="display text-3xl text-ink sm:text-4xl">{t("title")}</h2>
          </div>
        </div>

        {loading ? (
          <div className="flex items-center gap-3 py-10 text-mute">
            {/* animated icon */}
            <svg className="h-5 w-5 animate-spin text-ink" viewBox="0 0 24 24" fill="none" aria-hidden>
              <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2" opacity="0.25" />
              <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
            <span className="font-mono text-xs uppercase tracking-[0.14em]">{t("loading")}</span>
          </div>
        ) : (
          <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            {data.items.map(({ product, reason }) => (
              <li key={product.id}>
                <Link href={`/product/${product.slug}`} className="group flex gap-4 border border-line bg-card p-4 transition-colors hover:border-line-strong">
                  <div className="h-28 w-24 shrink-0 overflow-hidden border border-line bg-cloud">
                    <ProductImage imageUrl={product.imageUrl} colorway={product.colorway} title={product.title} seed={`rec-${product.id}`} className="h-full w-full p-2" />
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col">
                    <p className="truncate text-sm font-semibold text-ink group-hover:text-mute">{product.team}</p>
                    <p className="mt-0.5 font-mono text-[11px] uppercase tracking-[0.1em] text-faint">{product.season}</p>
                    {reason && <p className="mt-2 text-[13px] leading-snug text-mute">“{reason}”</p>}
                    <span className="mt-auto pt-3 font-mono text-sm text-ink">{formatPrice(effectivePrice(product))}</span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}

        {!loading && (
          <p className="mt-5 font-mono text-[10px] uppercase tracking-[0.12em] text-faint">
            {data.source === "ai" ? t("poweredBy") : t("relatedNote")}
          </p>
        )}
      </Container>
    </section>
  );
}
