import { getTranslations } from "next-intl/server";
import { StarIcon } from "@/components/ui/Icons";
import { type ReviewCardData } from "./ReviewsCarousel";
import { ReviewsAvatarCarousel } from "./ReviewsAvatarCarousel";
import { averageRating, type ReviewView } from "@/lib/reviews";
import { cn } from "@/lib/cn";

/**
 * Customer reviews, shown as a centred avatar carousel (OFFCULTURE-style): a
 * centred "Reviews" heading with the average rating, then one enlarged avatar
 * with its quote and author and a strip of selectable avatars. Content is
 * admin-managed; nothing is fabricated here.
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
    <section aria-labelledby="reviews-heading" className="text-center">
      <h2 id="reviews-heading" className="display text-3xl text-ink sm:text-4xl">
        {t("title")}
      </h2>
      <div className="mt-3 flex items-center justify-center gap-2.5">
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

      <div className="mt-10">
        <ReviewsAvatarCarousel reviews={cards} />
      </div>

      <p className="mt-8 font-mono text-[10px] uppercase tracking-[0.12em] text-faint">{t("note")}</p>
    </section>
  );
}
