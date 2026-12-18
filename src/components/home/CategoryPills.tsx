import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Container } from "@/components/ui/Container";
import { getCollectionCovers } from "@/lib/collection-covers";
import { imgProps } from "@/lib/img";

/**
 * "Shop by collection": a grid of large image cards (Retro, National,
 * Special, Windbreakers) with a title, a short description and a Shop-now link.
 * Cover = the collection's most famous shirt, or the owner's pick
 * (Admin → Storefront → "Capas das coleções"; `src/lib/collection-covers.ts`).
 */
export async function CategoryPills() {
  const t = await getTranslations("shopCollections");
  const covers = await getCollectionCovers();

  const cards = covers.map((c) => ({
    href: c.href,
    title: t(`${c.key}.title`),
    desc: t(`${c.key}.desc`),
    image: c.image,
  }));

  return (
    <section className="bg-paper py-12 sm:py-16">
      <Container>
        <h2 className="text-2xl font-bold text-ink sm:text-3xl">{t("heading")}</h2>
        <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
          {cards.map((c) => (
            <Link
              key={c.href + c.title}
              href={c.href}
              className="group relative flex aspect-[4/5] items-end overflow-hidden rounded-xl border border-line bg-cloud"
            >
              {c.image && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  {...imgProps(c.image, "(min-width: 1024px) 25vw, 50vw")}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent" aria-hidden />
              <div className="relative z-10 p-4 sm:p-5">
                <h3 className="text-xl font-bold leading-tight text-white drop-shadow-[0_2px_8px_rgba(0,0,0,0.6)] sm:text-2xl">
                  {c.title}
                </h3>
                <p className="mt-1 max-w-[18ch] text-[12px] leading-snug text-white/85 drop-shadow-[0_1px_6px_rgba(0,0,0,0.6)] sm:text-[13px]">
                  {c.desc}
                </p>
                <span className="mt-3 inline-block border-b border-white pb-0.5 font-mono text-[11px] uppercase tracking-[0.14em] text-white">
                  {t("shopNow")}
                </span>
              </div>
            </Link>
          ))}
        </div>
      </Container>
    </section>
  );
}
