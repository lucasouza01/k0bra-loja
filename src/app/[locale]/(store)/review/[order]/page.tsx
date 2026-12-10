import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Container } from "@/components/ui/Container";
import { prisma } from "@/lib/prisma";
import { reviewableNames, verifyReviewLink } from "@/lib/review-link";
import { ReviewForm } from "./ReviewForm";

export const dynamic = "force-dynamic";

export const metadata = { robots: { index: false, follow: false } };

/** Review form reached from the signed link in the review-request email. */
export default async function ReviewPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; order: string }>;
  searchParams: Promise<{ t?: string }>;
}) {
  const { locale, order: raw } = await params;
  const { t: token = "" } = await searchParams;
  setRequestLocale(locale);
  const order = decodeURIComponent(raw);
  if (!verifyReviewLink(order, token)) notFound();
  const names = await reviewableNames(order);
  if (!names?.length) notFound();

  const [o, done] = await Promise.all([
    prisma.order.findUnique({ where: { orderNumber: order }, select: { firstName: true, lastName: true } }),
    prisma.review.findMany({ where: { orderNumber: order }, select: { productName: true } }),
  ]);
  const t = await getTranslations({ locale, namespace: "reviewForm" });
  const left = names.filter((n) => !done.some((d) => d.productName === n));
  const author = [o?.firstName?.trim(), o?.lastName?.trim() ? `${o.lastName.trim()[0]}.` : ""].filter(Boolean).join(" ");

  return (
    <section className="py-12 sm:py-16">
      <Container className="max-w-xl">
        <p className="eyebrow text-mute">{order}</p>
        <h1 className="display mt-3 text-4xl text-ink sm:text-5xl">{t("title")}</h1>
        {left.length === 0 ? (
          <p className="mt-6 text-mute">{t("already")}</p>
        ) : (
          <>
            <p className="mt-4 text-mute">{t("lead")}</p>
            <ReviewForm order={order} token={token} names={left} author={author} />
          </>
        )}
      </Container>
    </section>
  );
}
