import { Link } from "@/i18n/navigation";
import { Container } from "@/components/ui/Container";
import { imgProps } from "@/lib/img";

/**
 * Brand story section. When story images are set in the admin it shows an
 * overlapping two-image collage (the second photo sits over the top-right
 * corner of the first) beside the copy; otherwise it falls back to a centred
 * text-only block. Images are admin-driven, so nothing fabricated is shown.
 */
export function OurStory({
  eyebrow,
  title,
  body,
  ctaHref,
  ctaLabel,
  imageUrl,
  image2Url,
}: {
  eyebrow: string;
  title: string;
  body: string;
  ctaHref: string;
  ctaLabel: string;
  imageUrl?: string | null;
  image2Url?: string | null;
}) {
  const hasCollage = Boolean(imageUrl);

  if (!hasCollage) {
    return (
      <section className="border-t border-line bg-paper py-24">
        <Container className="max-w-3xl text-center">
          <p className="eyebrow mb-4 text-mute">{eyebrow}</p>
          <h2 className="display text-3xl text-ink sm:text-4xl">{title}</h2>
          <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-mute">{body}</p>
          <Link
            href={ctaHref}
            className="mt-8 inline-flex h-12 items-center border border-line-strong px-6 font-mono text-xs uppercase tracking-[0.16em] text-ink transition-colors hover:bg-ink hover:text-on-ink"
          >
            {ctaLabel}
          </Link>
        </Container>
      </section>
    );
  }

  return (
    <section className="border-t border-line bg-paper py-24">
      <Container>
        <div className="grid items-center gap-16 lg:grid-cols-2">
          {/* Overlapping two-image collage. */}
          <div className="relative mx-auto w-full max-w-sm pr-10 pt-10 lg:mx-0">
            <div className="overflow-hidden rounded-2xl border border-line bg-cloud">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img {...imgProps(imageUrl ?? "", "(min-width: 1024px) 30vw, 50vw")} alt="" loading="lazy" decoding="async" className="aspect-[4/5] w-full object-cover" />
            </div>
            {image2Url && (
              <div className="absolute right-0 top-0 w-1/2 overflow-hidden rounded-2xl border border-line bg-cloud shadow-2xl">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img {...imgProps(image2Url, "(min-width: 1024px) 30vw, 50vw")} alt="" loading="lazy" decoding="async" className="aspect-[4/5] w-full object-cover" />
              </div>
            )}
          </div>

          <div className="text-center lg:text-left">
            <p className="eyebrow mb-4 text-mute">{eyebrow}</p>
            <h2 className="display text-3xl text-ink sm:text-4xl">{title}</h2>
            <p className="mt-6 max-w-xl text-base leading-relaxed text-mute lg:mx-0">{body}</p>
            <Link
              href={ctaHref}
              className="mt-8 inline-flex h-12 items-center border border-line-strong px-6 font-mono text-xs uppercase tracking-[0.16em] text-ink transition-colors hover:bg-ink hover:text-on-ink"
            >
              {ctaLabel}
            </Link>
          </div>
        </div>
      </Container>
    </section>
  );
}
