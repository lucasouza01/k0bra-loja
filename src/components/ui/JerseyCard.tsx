import { Link } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { ProductImage } from "./ProductImage";
import { effectivePrice, formatPrice, isOnSale, type Jersey } from "@/data/catalog";

/**
 * Minimalist boxed product card: a framed image with generous whitespace, then
 * the team name, price and a quiet "VIEW PRODUCT" button — all inside a thin
 * bordered box. Only a SALE / out-of-stock tag overlays the image; nothing else,
 * to keep it clean (reference style).
 */
export function JerseyCard({ jersey }: { jersey: Jersey }) {
  const t = useTranslations("product");
  const href = `/product/${jersey.slug}`;
  const onSale = isOnSale(jersey);
  const out = jersey.stock <= 0;

  return (
    <article className="group flex flex-col border border-line bg-card p-3 transition-colors hover:border-line-strong sm:p-4">
      <div className="relative aspect-[4/5] overflow-hidden bg-cloud">
        <Link href={href} aria-label={jersey.title} className="block h-full w-full focus-visible:outline-none">
          <ProductImage
            imageUrl={jersey.imageUrl}
            colorway={jersey.colorway}
            title={jersey.title}
            seed={jersey.id}
            className="h-full w-full p-6 transition-transform duration-500 ease-out group-hover:scale-[1.04]"
            imgClassName="transition-transform duration-500 ease-out group-hover:scale-[1.04]"
          />
        </Link>

        {/* Minimal status tag */}
        {out ? (
          <span className="absolute left-2 top-2 font-mono text-[10px] uppercase tracking-[0.16em] text-faint">
            {t("outOfStock")}
          </span>
        ) : onSale ? (
          <span className="absolute left-2 top-2 font-mono text-[10px] uppercase tracking-[0.16em] text-ink">
            {t("sale")}
          </span>
        ) : null}
      </div>

      {/* Centred caption + quiet VIEW PRODUCT button. */}
      <div className="flex flex-1 flex-col items-center gap-2 px-1 pb-1 pt-5 text-center">
        <h3 className="font-mono text-[11px] uppercase tracking-[0.14em] text-ink">
          <Link href={href} className="transition-colors hover:text-mute">{jersey.team}</Link>
        </h3>
        <span className="flex items-baseline justify-center gap-2 font-mono text-[12px]">
          {onSale && <span className="text-faint line-through">{formatPrice(jersey.priceEur)}</span>}
          <span className="text-ink">{formatPrice(effectivePrice(jersey))}</span>
        </span>
        <Link
          href={href}
          className="mt-2 inline-flex items-center gap-1.5 border border-line px-5 py-2 font-mono text-[9px] uppercase tracking-[0.18em] text-ink transition-colors hover:border-ink"
        >
          {t("viewProduct")}
          <span aria-hidden>→</span>
        </Link>
      </div>
    </article>
  );
}
