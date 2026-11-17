"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Container } from "@/components/ui/Container";
import { JerseyCard } from "@/components/ui/JerseyCard";
import { cn } from "@/lib/cn";
import type { Jersey } from "@/data/catalog";

export type FeaturedTab = { key: string; href: string; items: Jersey[] };

/**
 * "Featured now" — tabbed product grid. Tabs filter by collection; each shows up
 * to 8 products with a See-all link to that collection. Tabs with no products
 * are hidden so nothing empty is shown.
 */
export function FeaturedTabs({ tabs }: { tabs: FeaturedTab[] }) {
  const t = useTranslations("featured");
  const shown = tabs.filter((tab) => tab.items.length > 0);
  const [active, setActive] = useState(0);
  if (shown.length === 0) return null;
  const cur = shown[Math.min(active, shown.length - 1)];

  return (
    <section className="bg-paper py-12 sm:py-16">
      <Container>
        <h2 className="text-2xl font-bold text-ink sm:text-3xl">{t("heading")}</h2>

        <div className="no-scrollbar mt-5 flex gap-2.5 overflow-x-auto pb-1">
          {shown.map((tab, i) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActive(i)}
              aria-pressed={i === active}
              className={cn(
                "shrink-0 rounded-full border px-5 py-2.5 text-sm font-semibold transition-colors",
                i === active
                  ? "border-ink bg-ink text-on-ink"
                  : "border-line-strong bg-card text-ink hover:bg-cloud",
              )}
            >
              {t(tab.key)}
            </button>
          ))}
        </div>

        <div className="mt-8 grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 lg:grid-cols-4">
          {cur.items.map((jersey) => (
            <JerseyCard key={jersey.id} jersey={jersey} />
          ))}
        </div>

        <div className="mt-10 flex justify-center">
          <Link
            href={cur.href}
            className="inline-flex h-12 items-center justify-center border border-line-strong px-8 font-mono text-xs uppercase tracking-[0.16em] text-ink transition-colors hover:bg-ink hover:text-on-ink"
          >
            {t("seeAll")}
          </Link>
        </div>
      </Container>
    </section>
  );
}
