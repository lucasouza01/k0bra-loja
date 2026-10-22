import { useTranslations } from "next-intl";
import { Container } from "@/components/ui/Container";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { StarIcon } from "@/components/ui/Icons";
import { reviews } from "@/data/placeholder";

function Stars({ rating }: { rating: number }) {
  return (
    <div className="flex gap-0.5" aria-hidden="true">
      {Array.from({ length: 5 }).map((_, i) => (
        <StarIcon
          key={i}
          width={14}
          height={14}
          className={i < rating ? "text-accent" : "text-line-bright"}
        />
      ))}
    </div>
  );
}

/** Three placeholder customer reviews. */
export function Reviews() {
  const t = useTranslations("reviews");

  return (
    <section className="py-20">
      <Container>
        <SectionHeader eyebrow={t("eyebrow")} title={t("title")} />
        <ul className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-3">
          {reviews.map((review) => (
            <li key={review.id}>
              <figure className="flex h-full flex-col border border-line bg-ink-800 p-6">
                <Stars rating={review.rating} />
                <span className="sr-only">
                  {t("ratingLabel", { rating: review.rating })}
                </span>
                <blockquote className="mt-4 flex-1 text-base leading-relaxed text-bone">
                  “{t(`items.${review.key}.quote`)}”
                </blockquote>
                <figcaption className="mt-6 flex items-center justify-between font-mono text-xs uppercase tracking-[0.12em]">
                  <span className="text-bone">{review.author}</span>
                  <span className="text-bone-faint">
                    {t(`items.${review.key}.location`)}
                  </span>
                </figcaption>
              </figure>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}
