import { JerseyGraphic } from "./JerseyGraphic";
import type { Colorway } from "@/data/catalog";
import { cn } from "@/lib/cn";
import { imgProps } from "@/lib/img";

/**
 * Renders a real product photo when `imageUrl` is set, otherwise falls back to
 * the generated jersey graphic. A plain <img> is used (not next/image) so any
 * host / uploaded URL works without configuring remote image domains. Photos from
 * the old shop's CDN get a srcset of right-sized WebP versions (`src/lib/img.ts`).
 */
export function ProductImage({
  imageUrl,
  colorway,
  title,
  seed,
  className,
  imgClassName,
  sizes = "(min-width: 1024px) 22vw, (min-width: 640px) 33vw, 50vw",
  eager,
}: {
  imageUrl?: string | null;
  colorway: Colorway;
  title: string;
  seed: string;
  className?: string; // applied to the SVG fallback (usually has padding)
  imgClassName?: string; // applied to the <img>
  /** How wide the image is shown (for the srcset); defaults to a grid card. */
  sizes?: string;
  /** Above the fold: load at once, high priority. */
  eager?: boolean;
}) {
  if (imageUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        {...imgProps(imageUrl, sizes)}
        alt={title}
        loading={eager ? "eager" : "lazy"}
        fetchPriority={eager ? "high" : undefined}
        decoding="async"
        className={cn("h-full w-full object-cover", imgClassName)}
      />
    );
  }
  return <JerseyGraphic colorway={colorway} seed={seed} className={className} />;
}
