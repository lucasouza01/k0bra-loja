import { Link } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { ProductImage } from "./ProductImage";
import { QuickAddButton } from "./QuickAddButton";
import { WishlistButton } from "./WishlistButton";
import { effectivePrice, formatPrice, isOnSale, salePercent, type Jersey } from "@/data/catalog";

/**
 * Product card (Noja-style): a rounded card with the photo on a soft panel, a
 * wishlist heart and status tag over it and the kit's colourway swatches, then
 * the name, price and an inline Add-to-cart pill below. No fabricated ratings —
 * only real data (sale/new, the shirt's own colours, wishlist, stock).
 */
export function JerseyCard({ jersey }: { jersey: Jersey }) {
  const t = useTranslations("product");
  const href = `/product/${jersey.slug}`;
  const onSale = isOnSale(jersey);
  const out = jersey.stock <= 0;
  const secondary =
    jersey.colorway.secondary && jersey.colorway.secondary !== jersey.colorway.primary ? jersey.colorway.secondary : null;

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-line bg-card">
      <div className="relative aspect-square overflow-hidden bg-cloud">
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

        {/* Status tag (real: sale % / new / out of stock) */}
        {out ? (
          <span className="absolute left-3 top-3 rounded-full bg-black/55 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.12em] text-white backdrop-blur-sm">
            {t("outOfStock")}
          </span>
        ) : onSale ? (
          <span className="absolute left-3 top-3 rounded-full bg-ink px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-on-ink">
            −{salePercent(jersey)}%
          </span>
        ) : jersey.isNew ? (
          <span className="absolute left-3 top-3 rounded-full bg-ink/90 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.12em] text-on-ink">
            {t("new")}
          </span>
        ) : null}

        <WishlistButton id={jersey.id} label={t("wishlist")} className="absolute right-3 top-3" />

        {/* Kit colourway swatches (this shirt's own colours). */}
        <span className="absolute bottom-3 left-3 flex items-center gap-1.5" aria-hidden>
          <span className="h-3.5 w-3.5 rounded-full border border-white/70 shadow" style={{ backgroundColor: jersey.colorway.primary }} />
          {secondary && (
            <span className="h-3.5 w-3.5 rounded-full border border-white/70 shadow" style={{ backgroundColor: secondary }} />
          )}
        </span>
      </div>

      <div className="flex flex-1 items-end justify-between gap-2 p-3.5">
        <div className="min-w-0">
          <h3 className="truncate text-[13px] font-bold text-ink">
            <Link href={href} className="transition-colors hover:text-mute">{jersey.team}</Link>
          </h3>
          <span className="mt-1 flex items-baseline gap-2 font-mono text-[13px]">
            {onSale && <span className="text-faint line-through">{formatPrice(jersey.priceEur)}</span>}
            <span className="text-ink">{formatPrice(effectivePrice(jersey))}</span>
          </span>
        </div>
        <QuickAddButton jersey={jersey} variant="pill" />
      </div>
    </article>
  );
}
