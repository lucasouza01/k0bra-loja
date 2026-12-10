import { Container } from "@/components/ui/Container";
import { imgProps } from "@/lib/img";

/**
 * A single portrait image (rounded corners) with a title and a short line of
 * text below it. Fully admin-driven: renders only when an image is set in the
 * Storefront module, so it never shows an empty placeholder.
 */
export function FeatureBlock({
  imageUrl,
  title,
  text,
}: {
  imageUrl?: string | null;
  title?: string | null;
  text?: string | null;
}) {
  if (!imageUrl) return null;
  return (
    <section className="bg-paper py-16">
      <Container className="max-w-md text-center">
        <div className="overflow-hidden rounded-3xl border border-line bg-cloud">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img {...imgProps(imageUrl, "(min-width: 1024px) 45vw, 100vw")} alt={title ?? ""} loading="lazy" decoding="async" className="aspect-[3/4] w-full object-cover" />
        </div>
        {title && <h2 className="display mt-7 text-2xl text-ink sm:text-3xl">{title}</h2>}
        {text && <p className="mx-auto mt-3 max-w-sm text-sm leading-relaxed text-mute">{text}</p>}
      </Container>
    </section>
  );
}
