import { Link } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { ProductImage } from "./ProductImage";
import { Badge } from "./Badge";
import { effectivePrice, formatPrice, isOnSale, salePercent, type Jersey } from "@/data/catalog";

/**
 * Jersey product card: product photo (or original jersey graphic), team,
 * category / kit / season and price. The whole card links to the product page.
 * Subtle hover zoom.
 */
export function JerseyCard({ jersey }: { jersey: Jersey }) {
  const t = useTranslations("product");
  const tcat = useTranslations("categories.items");
  const href = `/product/${jersey.slug}`;
  const onSale = isOnSale(jersey);

  return (
    <article className="group flex flex-col">
      <Link href={href} className="block focus-visible:outline-none" aria-label={jersey.title}>
        <div className="relative aspect-[4/5] overflow-hidden border border-line bg-cloud">
          <ProductImage
            imageUrl={jersey.imageUrl}
            colorway={jersey.colorway}
            title={jersey.title}
            seed={jersey.id}
            className="h-full w-full p-6 transition-transform duration-500 ease-out group-hover:scale-[1.05]"
            imgClassName="transition-transform duration-500 ease-out group-hover:scale-[1.05]"
          />
          <div className="absolute left-3 top-3 flex flex-col gap-2">
            {jersey.stock <= 0 && <Badge tone="solid">{t("outOfStock")}</Badge>}
            {onSale && <Badge tone="solid">{t("sale")} −{salePercent(jersey)}%</Badge>}
            {jersey.isNew && <Badge tone="solid">{t("new")}</Badge>}
          </div>
        </div>
      </Link>

      <div className="flex flex-1 flex-col pt-4">
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-sm font-semibold leading-snug text-ink">
            <Link href={href} className="transition-colors hover:text-mute">{jersey.team}</Link>
          </h3>
          <span className="flex shrink-0 items-baseline gap-2 font-mono text-sm">
            {onSale && <span className="text-faint line-through">{formatPrice(jersey.priceEur)}</span>}
            <span className={onSale ? "text-ink" : "text-ink"}>{formatPrice(effectivePrice(jersey))}</span>
          </span>
        </div>
        <p className="mt-1 font-mono text-[11px] uppercase tracking-[0.1em] text-faint">
          {tcat(jersey.category)} · {jersey.season}
        </p>
      </div>
    </article>
  );
}
