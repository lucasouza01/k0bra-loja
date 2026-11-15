import { Link } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { ProductImage } from "./ProductImage";
import { QuickAddButton } from "./QuickAddButton";
import { WishlistButton } from "./WishlistButton";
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
    <article className="group flex flex-col border border-line bg-card p-2.5 transition-colors hover:border-line-strong sm:p-3">
      <div className="relative aspect-[4/5] overflow-hidden border border-line bg-cloud">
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

        {/* Top-left status tag (SALE / NEW / out of stock) */}
        {out ? (
          <span className="absolute left-3 top-3 font-mono text-[10px] uppercase tracking-[0.16em] text-faint">
            {t("outOfStock")}
          </span>
        ) : onSale ? (
          <span className="absolute left-3 top-3 font-mono text-[10px] uppercase tracking-[0.16em] text-ink">
            {t("sale")}
          </span>
        ) : jersey.isNew ? (
          <span className="absolute left-3 top-3 font-mono text-[10px] uppercase tracking-[0.16em] text-ink">
            {t("new")}
          </span>
        ) : null}

        {/* Top-right wishlist heart (SOUL detail). */}
        <WishlistButton id={jersey.id} label={t("wishlist")} className="absolute right-3 top-3" />

        {/* Bottom-left discount */}
        {onSale && (
          <span className="absolute bottom-3 left-3 font-mono text-[11px] font-semibold uppercase tracking-[0.1em] text-ink">
            −{salePercent(jersey)}%
          </span>
        )}

        {/* Quick add */}
        <QuickAddButton jersey={jersey} className="absolute bottom-3 right-3 opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 lg:opacity-0 max-lg:opacity-100" />
      </div>

      {/* Centred caption + VIEW PRODUCT pill, inside the product box. */}
      <div className="flex flex-1 flex-col items-center gap-1.5 px-1 pb-1 pt-4 text-center">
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

        {/* Kit colourway swatches — this jersey's own palette (SOUL detail).
            Decorative: the store sells one colourway per product, so these are
            not selectable options. */}
        <span className="mt-0.5 flex items-center gap-1.5" aria-hidden>
          <span
            className="h-3 w-3 rounded-full border border-line"
            style={{ backgroundColor: jersey.colorway.primary }}
          />
          {jersey.colorway.secondary && jersey.colorway.secondary !== jersey.colorway.primary && (
            <span
              className="h-3 w-3 rounded-full border border-line"
              style={{ backgroundColor: jersey.colorway.secondary }}
            />
          )}
        </span>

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
