"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Container } from "@/components/ui/Container";
import { JerseyCard } from "@/components/ui/JerseyCard";
import { recommendAction } from "@/app/[locale]/(store)/product/recommend-action";
import type { RecommendResult } from "@/lib/recommend";

/**
 * "Recommended for You" — AI product recommendations shown at the base of every
 * product detail view. Fetches on mount (so we can show a loading state), then
 * renders the picks (up to 5) — a 5-up row on desktop, a swipeable carousel on
 * mobile. Picks come from the smart engine (src/lib/similarity.ts), re-ranked
 * by Claude when configured; the label says which one chose (no fake AI claim).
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
          /* Card grid — carousel on mobile, a 5-up row on desktop. */
          <ul className="no-scrollbar flex snap-x gap-4 overflow-x-auto pb-2 lg:grid lg:grid-cols-5 lg:gap-x-4 lg:gap-y-10 lg:overflow-visible lg:pb-0">
            {data.items.map(({ product }) => (
              <li key={product.id} className="w-[62%] shrink-0 snap-start sm:w-[40%] md:w-[30%] lg:w-auto">
                <JerseyCard jersey={product} />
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
