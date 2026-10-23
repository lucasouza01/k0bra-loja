import { JerseyGraphic } from "./JerseyGraphic";
import type { Colorway } from "@/data/catalog";
import { cn } from "@/lib/cn";

/**
 * Renders a real product photo when `imageUrl` is set, otherwise falls back to
 * the generated jersey graphic. A plain <img> is used (not next/image) so any
 * host / uploaded URL works without configuring remote image domains.
 */
export function ProductImage({
  imageUrl,
  colorway,
  title,
  seed,
  className,
  imgClassName,
}: {
  imageUrl?: string | null;
  colorway: Colorway;
  title: string;
  seed: string;
  className?: string; // applied to the SVG fallback (usually has padding)
  imgClassName?: string; // applied to the <img>
}) {
  if (imageUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={imageUrl}
        alt={title}
        loading="lazy"
        className={cn("h-full w-full object-cover", imgClassName)}
      />
    );
  }
  return <JerseyGraphic colorway={colorway} seed={seed} className={className} />;
}
