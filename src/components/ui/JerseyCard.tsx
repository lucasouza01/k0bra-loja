import { Link } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { ProductImage } from "./ProductImage";
import { QuickAddButton } from "./QuickAddButton";
import { effectivePrice, formatPrice, isOnSale, salePercent, type Jersey } from "@/data/catalog";

/**
 * Jersey product card (cinematic / dark). The photo sits on a dark panel inside
 * a hairline-bordered card; the team name and price are centred below with an
 * outlined "VIEW PRODUCT →" pill — OFFCULTURE-style. SALE / out-of-stock tags
 * and a quick-add "+" overlay the image.
 */
export function JerseyCard({ jersey }: { jersey: Jersey }) {
  const t = useTranslations("product");
  const tcat = useTranslations("categories.items");
  const href = `/product/${jersey.slug}`;
  const onSale = isOnSale(jersey);
  const out = jersey.stock <= 0;

  return (
    <article className="group flex flex-col border border-line bg-card transition-colors hover:border-line-strong">
      <div className="relative aspect-[4/5] overflow-hidden bg-cloud">
        <Link href={href} aria-label={jersey.title} className="block h-full w-full focus-visible:outline-none">
          <ProductImage
            imageUrl={jersey.imageUrl}
            colorway={jersey.colorway}
            title={jersey.title}
            seed={jersey.id}
            className="h-full w-full p-5 transition-transform duration-500 ease-out group-hover:scale-[1.05]"
            imgClassName="transition-transform duration-500 ease-out group-hover:scale-[1.05]"
          />
        </Link>

        {/* Top-right tag */}
        {out ? (
          <span className="absolute right-3 top-3 font-mono text-[10px] uppercase tracking-[0.16em] text-faint">
            {t("outOfStock")}
          </span>
        ) : onSale ? (
          <span className="absolute right-3 top-3 font-mono text-[10px] uppercase tracking-[0.16em] text-ink">
            {t("sale")}
          </span>
        ) : jersey.isNew ? (
          <span className="absolute right-3 top-3 font-mono text-[10px] uppercase tracking-[0.16em] text-ink">
            {t("new")}
          </span>
        ) : null}

        {/* Bottom-left discount */}
        {onSale && (
          <span className="absolute bottom-3 left-3 font-mono text-[11px] font-semibold uppercase tracking-[0.1em] text-ink">
            −{salePercent(jersey)}%
          </span>
        )}

        {/* Quick add */}
        <QuickAddButton jersey={jersey} className="absolute bottom-3 right-3 opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 lg:opacity-0 max-lg:opacity-100" />
      </div>

      {/* Centred caption + VIEW PRODUCT pill (reference detail). */}
      <div className="flex flex-1 flex-col items-center gap-1.5 border-t border-line px-3 py-4 text-center">
        <h3 className="font-mono text-[11px] uppercase tracking-[0.14em] text-ink">
          <Link href={href} className="transition-colors hover:text-mute">{jersey.team}</Link>
        </h3>
        <span className="flex items-baseline justify-center gap-2 font-mono text-[12px]">
          {onSale && <span className="text-faint line-through">{formatPrice(jersey.priceEur)}</span>}
          <span className="text-ink">{formatPrice(effectivePrice(jersey))}</span>
        </span>
        <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-faint">
          {tcat(jersey.category)} · {jersey.season}
        </p>
        <Link
          href={href}
          className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-line-strong px-4 py-1.5 font-mono text-[9px] uppercase tracking-[0.16em] text-ink transition-colors hover:bg-ink hover:text-on-ink"
        >
          {t("viewProduct")}
          <span aria-hidden>→</span>
        </Link>
      </div>
    </article>
  );
}
