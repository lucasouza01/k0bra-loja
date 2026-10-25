import { Link } from "@/i18n/navigation";
import { Container } from "@/components/ui/Container";

/** A charcoal full-bleed editorial band (a second hero mid-page). */
export function EditorialBand({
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
    <section className="band bg-ink text-on-ink">
      <Container>
        <div className="grid items-center gap-8 py-20 lg:grid-cols-[1fr_0.8fr]">
          <div>
            <p className="eyebrow mb-5 text-on-ink-mute">{eyebrow}</p>
            <h2 className="display text-[clamp(2rem,5vw,4rem)] text-on-ink">{title}</h2>
          </div>
          <div>
            <p className="max-w-md text-base leading-relaxed text-on-ink-mute">{body}</p>
            <Link
              href={ctaHref}
              className="mt-7 inline-flex h-12 items-center border border-on-ink/40 px-6 font-mono text-xs uppercase tracking-[0.16em] text-on-ink transition-colors hover:bg-on-ink hover:text-ink"
            >
              {ctaLabel}
            </Link>
          </div>
        </div>
      </Container>
    </section>
  );
}
