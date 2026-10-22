import { Link } from "@/i18n/navigation";
import { Badge } from "./Badge";
import { formatPrice, type Product } from "@/data/placeholder";
import { cn } from "@/lib/cn";

/**
 * Deterministic gradient for the generic image placeholder, derived from the
 * product id so each card looks distinct but stable. No real imagery or brands.
 */
function placeholderGradient(id: string): string {
  let hash = 0;
  for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) % 360;
  const a = hash;
  const b = (hash + 40) % 360;
  return `linear-gradient(145deg, hsl(${a} 30% 12%), hsl(${b} 35% 6%))`;
}

type ProductCardProps = {
  product: Product;
  /** Locale-aware destination. In Phase 1 this is the product's collection. */
  href: string;
  /** Pre-translated badge label (parent owns translations). */
  badgeLabel?: string;
  /** Pre-translated "view <collection>" accessible hint. */
  ctaLabel?: string;
};

export function ProductCard({ product, href, badgeLabel, ctaLabel }: ProductCardProps) {
  const badgeTone = product.badge === "sale" ? "accent-muted" : "accent";

  return (
    <article className="group relative border border-line bg-ink-800 transition-colors hover:border-line-bright">
      <Link href={href} className="block focus-visible:outline-none">
        {/* Generic image placeholder (decorative). */}
        <div
          className="relative aspect-[3/4] w-full overflow-hidden"
          style={{ background: placeholderGradient(product.id) }}
          aria-hidden="true"
        >
          <span className="display pointer-events-none absolute -bottom-3 left-2 select-none text-[6rem] leading-none text-bone/[0.05]">
            K0
          </span>
          {product.badge && badgeLabel && (
            <div className="absolute left-3 top-3">
              <Badge tone={badgeTone}>{badgeLabel}</Badge>
            </div>
          )}
        </div>

        <div className="flex items-start justify-between gap-3 border-t border-line p-4">
          <div>
            <h3 className="text-sm font-medium leading-snug text-bone transition-colors group-hover:text-accent">
              {product.name}
            </h3>
            {ctaLabel && (
              <p className="mt-1 font-mono text-[11px] uppercase tracking-[0.12em] text-bone-faint">
                {ctaLabel}
              </p>
            )}
          </div>
          <span className={cn("shrink-0 font-mono text-sm text-bone")}>
            {formatPrice(product.priceEur)}
          </span>
        </div>
      </Link>
    </article>
  );
}
