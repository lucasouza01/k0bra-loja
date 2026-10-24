import { Link } from "@/i18n/navigation";
import { ProductImage } from "@/components/ui/ProductImage";
import type { GroupCard as GroupCardData } from "@/lib/collections";

/** A collection / league tile: cover image + name + item count. */
export function GroupCard({ href, card, countLabel }: { href: string; card: GroupCardData; countLabel: string }) {
  return (
    <Link href={href} className="group flex flex-col focus-visible:outline-none">
      <div className="relative aspect-[4/5] overflow-hidden border border-line bg-cloud">
        <ProductImage
          imageUrl={card.sample.imageUrl}
          colorway={card.sample.colorway}
          title={card.name}
          seed={card.slug}
          className="h-full w-full p-6 transition-transform duration-500 ease-out group-hover:scale-[1.05]"
          imgClassName="transition-transform duration-500 ease-out group-hover:scale-[1.05]"
        />
      </div>
      <div className="pt-3">
        <h3 className="text-sm font-semibold leading-snug text-ink transition-colors group-hover:text-mute">
          {card.name}
        </h3>
        <p className="mt-1 font-mono text-[11px] uppercase tracking-[0.1em] text-faint">{countLabel}</p>
      </div>
    </Link>
  );
}
