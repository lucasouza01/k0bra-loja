import { getLocale, getTranslations } from "next-intl/server";
import { averageRating, type ReviewView } from "@/lib/reviews";
import { ReviewRail, Stars, type ReviewCard } from "./ReviewRail";

function toCard(r: ReviewView): ReviewCard {
  return {
    id: r.id,
    author: r.author,
    rating: r.rating,
    title: r.title,
    text: r.text,
    photo: r.imageUrl || null,
    productName: r.productName,
    product: r.product,
    verified: !!r.orderNumber,
    date: r.createdAt.toISOString(),
  };
}

/**
 * Customer reviews: heading + average rating, then a swipeable rail of review
 * cards (own photo, stars, words, author, the shirt they reviewed with a quick
 * add). Only published reviews from Admin → Reviews; nothing is made up, and
 * the section is not rendered when there are none.
 *
 * On the product page `own` holds this product's reviews: they come first and
 * the summary counts only them; `reviews` is the rest of the store's.
 */
export async function ReviewSection({
  reviews,
  own = [],
  id = "reviews",
}: {
  reviews: ReviewView[];
  own?: ReviewView[];
  id?: string;
}) {
  const all = [...own, ...reviews];
  if (all.length === 0) return null;
  const [t, locale] = await Promise.all([getTranslations("reviews"), getLocale()]);
  const basis = own.length > 0 ? own : all;
  const avg = averageRating(basis);

  return (
    <section id={id} aria-labelledby={`${id}-heading`}>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
        <div>
          <p className="eyebrow mb-3 text-mute">{t("eyebrow")}</p>
          <h2 id={`${id}-heading`} className="display text-3xl text-ink sm:text-4xl">
            {own.length > 0 ? t("titleProduct") : t("title")}
          </h2>
        </div>
        <div className="flex items-center gap-4">
          <span className="display text-5xl leading-none text-ink">{avg.toFixed(1)}</span>
          <span className="flex flex-col gap-1.5">
            <Stars rating={avg} size={15} />
            <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-faint">
              {t("count", { count: basis.length })}
            </span>
          </span>
        </div>
      </div>

      <ReviewRail reviews={all.map(toCard)} locale={locale} />
    </section>
  );
}
