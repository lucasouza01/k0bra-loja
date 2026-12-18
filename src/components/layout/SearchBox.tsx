"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { SearchIcon } from "@/components/ui/Icons";
import { ProductImage } from "@/components/ui/ProductImage";
import { formatPrice, type Colorway } from "@/data/catalog";

type Suggestion = {
  slug: string;
  team: string;
  title: string;
  imageUrl: string | null;
  colorway: Colorway;
  id: string;
  price: number;
  out: boolean;
};

/**
 * Search input that navigates to /search?q=… on submit. Used on the search page
 * and inside the navbar's search overlay / mobile menu. While typing (2+
 * characters) it shows up to 6 instant matches with photo and price
 * (`/api/search`, debounced), plus a "see all results" link.
 */
export function SearchBox({
  initialQuery = "",
  autoFocus = false,
  onNavigate,
  suggest = true,
}: {
  initialQuery?: string;
  autoFocus?: boolean;
  /** Called after a successful submit (e.g. to close the navbar overlay). */
  onNavigate?: () => void;
  /** Show instant suggestions under the field (off on the results page). */
  suggest?: boolean;
}) {
  const t = useTranslations("search");
  const router = useRouter();
  const listId = useId();
  const [value, setValue] = useState(initialQuery);
  const [items, setItems] = useState<Suggestion[] | null>(null);
  const [loading, setLoading] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const q = value.trim();

  useEffect(() => {
    if (!suggest) return;
    abortRef.current?.abort();
    if (q.length < 2) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setItems(null);
      setLoading(false);
      return;
    }
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`, { signal: ctrl.signal });
        const data = (await res.json()) as { items: Suggestion[] };
        if (!ctrl.signal.aborted) setItems(data.items);
      } catch {
        /* aborted or offline — keep the plain search */
      } finally {
        if (!ctrl.signal.aborted) setLoading(false);
      }
    }, 220);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [q, suggest]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!q) return;
    router.push(`/search?q=${encodeURIComponent(q)}`);
    onNavigate?.();
  }

  const showList = suggest && q.length >= 2 && items !== null;

  return (
    <div>
      <form onSubmit={submit} role="search" className="flex items-center gap-2">
        <div className="relative flex-1">
          <SearchIcon
            width={16}
            height={16}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint"
          />
          <input
            type="search"
            autoFocus={autoFocus}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder={t("placeholder")}
            aria-label={t("title")}
            aria-controls={showList ? listId : undefined}
            autoComplete="off"
            enterKeyHint="search"
            className="h-12 w-full border border-line-strong bg-card pl-9 pr-3 text-base text-ink focus:outline-none focus-visible:outline-2 focus-visible:outline-ink sm:text-sm"
          />
          {loading && (
            <span
              aria-hidden
              className="absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 animate-spin rounded-full border-2 border-line border-t-ink motion-reduce:animate-none"
            />
          )}
        </div>
        <button
          type="submit"
          className="h-12 shrink-0 bg-ink px-5 font-mono text-[11px] uppercase tracking-[0.14em] text-on-ink transition-colors hover:bg-ink-2"
        >
          {t("submit")}
        </button>
      </form>

      {showList && (
        <div id={listId} className="fade-in mt-2 border border-line bg-card" aria-live="polite">
          {items.length === 0 ? (
            <p className="px-4 py-4 text-sm text-mute">{t("noResults", { query: q })}</p>
          ) : (
            <>
              <p className="px-4 pt-3 font-mono text-[10px] uppercase tracking-[0.16em] text-faint">{t("suggestions")}</p>
              <ul className="divide-y divide-line">
                {items.map((p) => (
                  <li key={p.slug}>
                    <Link
                      href={`/product/${p.slug}`}
                      onClick={onNavigate}
                      className="flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-cloud focus-visible:bg-cloud focus-visible:outline-none"
                    >
                      <span className="h-14 w-12 shrink-0 overflow-hidden bg-cloud">
                        <ProductImage
                          imageUrl={p.imageUrl}
                          colorway={p.colorway}
                          title={p.title}
                          seed={p.id}
                          sizes="48px"
                          className="h-full w-full p-1"
                        />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-ink">{p.team}</span>
                        {p.title !== p.team && <span className="block truncate text-xs text-faint">{p.title}</span>}
                      </span>
                      <span className="shrink-0 text-right font-mono text-xs text-ink">
                        {p.out ? <span className="text-faint">{t("soldOut")}</span> : formatPrice(p.price)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
              <Link
                href={`/search?q=${encodeURIComponent(q)}`}
                onClick={onNavigate}
                className="flex items-center justify-between border-t border-line px-4 py-3 font-mono text-[11px] uppercase tracking-[0.14em] text-ink transition-colors hover:bg-cloud"
              >
                {t("seeAll", { query: q })}
                <span aria-hidden>→</span>
              </Link>
            </>
          )}
        </div>
      )}
    </div>
  );
}
