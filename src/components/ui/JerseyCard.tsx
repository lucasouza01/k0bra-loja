import { Link } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { ProductImage } from "./ProductImage";
import { effectivePrice, formatPrice, isOnSale, salePercent, type Jersey } from "@/data/catalog";
import { ApproxPrice } from "@/components/currency/CurrencyProvider";

/**
 * Product card: the product photo on its own panel (nothing printed over the
 * shirt), then the name and price underneath. The whole card links to the
 * product; only a SALE / out-of-stock tag sits on the photo. The name area keeps
 * two lines' height so prices line up across a row.
 */
export function JerseyCard({ jersey }: { jersey: Jersey }) {
  const t = useTranslations("product");
  const href = `/product/${jersey.slug}`;
  const onSale = isOnSale(jersey);
  const out = jersey.stock <= 0;

  return (
    <article className="group bg-cloud">
      <Link href={href} aria-label={jersey.title} className="block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink">
        <div className="relative aspect-[4/5] overflow-hidden">
          <ProductImage
            imageUrl={jersey.imageUrl}
            colorway={jersey.colorway}
            title={jersey.title}
            seed={jersey.id}
            className={`h-full w-full p-4 transition-transform duration-500 ease-out group-hover:scale-[1.04] ${out ? "opacity-50" : ""}`}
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
        </div>

        {/* Name + price under the photo. */}
        <div className="px-3 pb-4 pt-1 text-center">
          <h3 className="flex min-h-[2.5em] items-end justify-center text-[13px] font-bold uppercase leading-tight tracking-[0.06em] text-ink">
            <span className="line-clamp-2">{jersey.team}</span>
          </h3>
          <span className="mt-1.5 flex flex-wrap items-baseline justify-center gap-x-2 font-mono text-[12px] text-ink">
            {onSale && <span className="sale-ui text-faint line-through">{formatPrice(jersey.priceEur)}</span>}
            <span>{formatPrice(effectivePrice(jersey))}</span>
            <ApproxPrice eur={effectivePrice(jersey)} className="text-faint" />
          </span>
        </div>
      </Link>
    </article>
  );
}
