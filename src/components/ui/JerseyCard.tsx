import { Link } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { ProductImage } from "./ProductImage";
import { effectivePrice, formatPrice, isOnSale, salePercent, type Jersey } from "@/data/catalog";
import { ApproxPrice } from "@/components/currency/CurrencyProvider";

/**
 * Product card, "THE GRID" style: a full-bleed portrait product photo inside a
 * thin-bordered frame, with the name and price overlaid at the bottom over a
 * soft gradient. The whole card links to the product; only a SALE / out-of-stock
 * tag overlays the top. Clean and minimal.
 */
export function JerseyCard({ jersey }: { jersey: Jersey }) {
  const t = useTranslations("product");
  const href = `/product/${jersey.slug}`;
  const onSale = isOnSale(jersey);
  const out = jersey.stock <= 0;

  return (
    <article className="group bg-cloud">
      <Link href={href} aria-label={jersey.title} className="relative block aspect-[3/4] overflow-hidden focus-visible:outline-none">
        <ProductImage
          imageUrl={jersey.imageUrl}
          colorway={jersey.colorway}
          title={jersey.title}
          seed={jersey.id}
          className="h-full w-full p-5 transition-transform duration-500 ease-out group-hover:scale-[1.04]"
          imgClassName="transition-transform duration-500 ease-out group-hover:scale-[1.04]"
        />

        {/* Status tag */}
        {out ? (
          <span className="absolute left-3 top-3 bg-black/55 px-2 py-1 font-mono text-[10px] uppercase tracking-[0.16em] text-white backdrop-blur-sm">
            {t("outOfStock")}
          </span>
        ) : onSale ? (
          <span className="sale-ui absolute left-3 top-3 bg-black/55 px-2 py-1 font-mono text-[10px] uppercase tracking-[0.16em] text-white backdrop-blur-sm">
            −{salePercent(jersey)}%
          </span>
        ) : null}

        {/* Name + price overlaid at the bottom over a gradient. */}
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent px-3 pb-4 pt-16 text-center">
          <h3 className="text-[13px] font-bold uppercase leading-tight tracking-[0.06em] text-white drop-shadow-[0_1px_6px_rgba(0,0,0,0.5)]">
            {jersey.team}
          </h3>
          <span className="mt-1 flex items-baseline justify-center gap-2 font-mono text-[12px] text-white/90">
            {onSale && <span className="sale-ui text-white/55 line-through">{formatPrice(jersey.priceEur)}</span>}
            <span>{formatPrice(effectivePrice(jersey))}</span>
            <ApproxPrice eur={effectivePrice(jersey)} className="text-white/60" />
          </span>
        </div>
      </Link>
    </article>
  );
}
