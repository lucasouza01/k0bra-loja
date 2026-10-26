import { getTranslations } from "next-intl/server";
import { StarIcon } from "@/components/ui/Icons";
import { ReviewsCarousel, type ReviewCardData } from "./ReviewsCarousel";
import { averageRating, type ReviewView } from "@/lib/reviews";
import { cn } from "@/lib/cn";

/**
 * Media gallery of customer reviews: three cards on screen at a time, with
 * carousel arrows to page through up to 12 reviews. Each card is photo-on-top
 * (the review's managed photo, falling back to the product image / graphic),
 * with the text, star rating, numeric score, the product reviewed, and an
 * Add-to-bag button. Content is admin-managed; nothing is fabricated here.
 */
export async function ReviewGallery({ reviews }: { reviews: ReviewView[] }) {
  if (reviews.length === 0) return null;
  const t = await getTranslations("reviews");
  const avg = averageRating(reviews);

  const cards: ReviewCardData[] = reviews.map((r) => ({
    id: r.id,
    author: r.author,
    rating: r.rating,
    title: r.title,
    text: r.text,
    imageUrl: r.imageUrl,
    product: r.product,
  }));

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
          <span className="inline-flex items-center gap-0.5" aria-hidden>
            {[1, 2, 3, 4, 5].map((n) => (
              <StarIcon key={n} width={14} height={14} className={cn(n <= Math.round(avg) ? "text-ink" : "text-line")} />
            ))}
          </span>
          <span className="font-mono text-sm text-ink">{avg.toFixed(1)}</span>
          <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-faint">
            {t("count", { count: reviews.length })}
          </span>
        </div>
      </div>

      <ReviewsCarousel reviews={cards} />

      <p className="mt-5 font-mono text-[10px] uppercase tracking-[0.12em] text-faint">{t("note")}</p>
    </section>
  );
}
