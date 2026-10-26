import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { ProductImage } from "@/components/ui/ProductImage";
import { StarIcon } from "@/components/ui/Icons";
import { averageRating, type ReviewView } from "@/lib/reviews";
import { cn } from "@/lib/cn";

/** Five stars, filled up to `rating`. Decorative — the numeric score is adjacent. */
function Stars({ rating }: { rating: number }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-hidden>
      {[1, 2, 3, 4, 5].map((n) => (
        <StarIcon key={n} width={14} height={14} className={cn(n <= rating ? "text-ink" : "text-line")} />
      ))}
    </span>
  );
}

/**
 * Media gallery of customer reviews: each card is photo-on-top (the reviewed
 * product's own image or generated graphic), with the review text, star rating,
 * numeric score and the product reviewed below. The content is labelled as
 * example/placeholder — never presented as genuine testimonials.
 */
export async function ReviewGallery({
  reviews,
  showPhoto = true,
}: {
  reviews: ReviewView[];
  /** Show each reviewed product's photo on top of the card (default). Set false
   * on the product page, where every review is for the same product. */
  showPhoto?: boolean;
}) {
  if (reviews.length === 0) return null;
  const t = await getTranslations("reviews");
  const avg = averageRating(reviews);

  return (
    <section aria-labelledby="reviews-heading">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-line pb-4">
        <div>
          <p className="eyebrow mb-2 text-mute">{t("eyebrow")}</p>
          <h2 id="reviews-heading" className="display text-3xl text-ink sm:text-4xl">
            {t("title")}
          </h2>
        </div>
        <div className="flex items-center gap-2.5">
          <Stars rating={Math.round(avg)} />
          <span className="font-mono text-sm text-ink">{avg.toFixed(1)}</span>
          <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-faint">
            {t("count", { count: reviews.length })}
          </span>
        </div>
      </div>

      <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {reviews.map((r) => (
          <li key={r.id} className="flex flex-col border border-line bg-card">
            {/* Photo on top */}
            {showPhoto && (
              <Link
                href={`/product/${r.product.slug}`}
                className="block aspect-square overflow-hidden border-b border-line bg-cloud"
              >
                <ProductImage
                  imageUrl={r.product.imageUrl}
                  colorway={r.product.colorway}
                  title={r.product.title}
                  seed={`review-${r.id}`}
                  className="h-full w-full p-5"
                />
              </Link>
            )}

            {/* Text, rating + score, product reviewed */}
            <div className="flex flex-1 flex-col gap-3 p-5">
              <div className="flex items-center justify-between gap-2">
                <Stars rating={r.rating} />
                <span className="font-mono text-xs text-ink">
                  {r.rating.toFixed(1)}
                  <span className="text-faint">/5</span>
                </span>
              </div>

              {r.title && <p className="text-sm font-semibold text-ink">{r.title}</p>}
              <p className="flex-1 text-sm leading-relaxed text-mute">“{r.text}”</p>

              <div className="mt-1 flex items-center justify-between gap-2 border-t border-line pt-3">
                <span className="font-mono text-[11px] uppercase tracking-[0.1em] text-faint">{r.author}</span>
                <Link
                  href={`/product/${r.product.slug}`}
                  className="truncate font-mono text-[11px] uppercase tracking-[0.1em] text-ink underline underline-offset-4 hover:text-mute"
                >
                  {r.product.team}
                </Link>
              </div>
            </div>
          </li>
        ))}
      </ul>

      <p className="mt-5 font-mono text-[10px] uppercase tracking-[0.12em] text-faint">{t("note")}</p>
    </section>
  );
}
