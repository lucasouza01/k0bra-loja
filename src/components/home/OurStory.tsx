import { Link } from "@/i18n/navigation";
import { Container } from "@/components/ui/Container";

export function OurStory({
  eyebrow,
  title,
  body,
  ctaHref,
  ctaLabel,
}: {
  eyebrow: string;
  title: string;
  body: string;
  ctaHref: string;
  ctaLabel: string;
}) {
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
