import { Link } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { ProductImage } from "./ProductImage";
import { QuickAddButton } from "./QuickAddButton";
import { effectivePrice, formatPrice, isOnSale, salePercent, type Jersey } from "@/data/catalog";

/**
 * Jersey product card (editorial style): product photo on a light panel with a
 * SALE tag, discount badge and a quick-add "+" button, then team + price below.
 */
export function JerseyCard({ jersey }: { jersey: Jersey }) {
  const t = useTranslations("product");
  const tcat = useTranslations("categories.items");
  const href = `/product/${jersey.slug}`;
  const onSale = isOnSale(jersey);
  const out = jersey.stock <= 0;

  return (
    <article className="group flex flex-col">
      <div className="relative aspect-[4/5] overflow-hidden bg-cloud">
        <Link href={href} aria-label={jersey.title} className="block h-full w-full focus-visible:outline-none">
          <ProductImage
            imageUrl={jersey.imageUrl}
            colorway={jersey.colorway}
            title={jersey.title}
            seed={jersey.id}
            className="h-full w-full p-6 transition-transform duration-500 ease-out group-hover:scale-[1.05]"
            imgClassName="transition-transform duration-500 ease-out group-hover:scale-[1.05]"
          />
        </Link>

        {/* Top-right tag */}
        {out ? (
          <span className="absolute right-3 top-3 font-mono text-[10px] uppercase tracking-[0.16em] text-mute">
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
          <span className="absolute bottom-3 left-3 font-mono text-[11px] uppercase tracking-[0.1em] text-ink">
            −{salePercent(jersey)}%
          </span>
        )}

        {/* Quick add */}
        <QuickAddButton jersey={jersey} className="absolute bottom-3 right-3 opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 lg:opacity-0 max-lg:opacity-100" />
      </div>

      <div className="flex flex-1 flex-col pt-3">
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-[13px] font-semibold leading-snug text-ink">
            <Link href={href} className="transition-colors hover:text-mute">{jersey.team}</Link>
          </h3>
          <span className="flex shrink-0 items-baseline gap-2 font-mono text-[13px]">
            {onSale && <span className="text-faint line-through">{formatPrice(jersey.priceEur)}</span>}
            <span className="text-ink">{formatPrice(effectivePrice(jersey))}</span>
          </span>
        </div>
        <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.1em] text-faint">
          {tcat(jersey.category)} · {jersey.season}
        </p>
      </div>
    </article>
  );
}
