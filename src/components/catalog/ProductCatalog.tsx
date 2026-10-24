"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Container } from "@/components/ui/Container";
import { JerseyCard } from "@/components/ui/JerseyCard";
import { FILTERS, type CategoryId, type Jersey } from "@/data/catalog";
import { cn } from "@/lib/cn";

type Filter = "all" | CategoryId;

/**
 * Product catalogue with instant, client-side category filtering (no reload).
 * Products are loaded from the database by the server and passed in. Sits
 * directly beneath the hero.
 */
export function ProductCatalog({ products }: { products: Jersey[] }) {
  const t = useTranslations("catalog");
  const tf = useTranslations("filters");
  const [active, setActive] = useState<Filter>("all");

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: products.length, club: 0, national: 0, retro: 0 };
    for (const j of products) c[j.category] = (c[j.category] ?? 0) + 1;
    return c;
  }, [products]);

  const shown = active === "all" ? products : products.filter((j) => j.category === active);

  return (
    <section id="catalog" className="scroll-mt-24 py-20">
      <Container>
        <div className="border-b border-line pb-5">
          <p className="eyebrow mb-3 text-mute">{t("eyebrow")}</p>
          <h2 className="display text-3xl text-ink sm:text-4xl md:text-[2.75rem]">{t("title")}</h2>
        </div>

        <div className="mt-6 flex flex-wrap gap-2" role="group" aria-label={t("filterLabel")}>
          {FILTERS.map((f) => {
            const isActive = active === f;
            return (
              <button
                key={f}
                type="button"
                aria-pressed={isActive}
                onClick={() => setActive(f)}
                className={cn(
                  "inline-flex items-center gap-2 border px-4 py-2 font-mono text-[11px] uppercase tracking-[0.14em] transition-colors",
                  isActive
                    ? "border-ink bg-ink text-on-ink"
                    : "border-line-strong text-ink hover:bg-cloud",
                )}
              >
                {tf(f)}
                <span className={cn("font-normal", isActive ? "text-on-ink/70" : "text-faint")}>
                  {counts[f]}
                </span>
              </button>
            );
          })}
        </div>

        <div className="mt-10 grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 lg:grid-cols-4">
          {shown.map((jersey) => (
            <JerseyCard key={jersey.id} jersey={jersey} />
          ))}
        </div>
      </Container>
    </section>
  );
}
