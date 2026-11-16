import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Container } from "@/components/ui/Container";
import { ArrowRightIcon } from "@/components/ui/Icons";
import { getActiveProducts } from "@/lib/products";
import { getSettings } from "@/lib/settings";

type Cat = { href: string; key: string; setting: string; category?: string; fallback?: string };

const CATS: Cat[] = [
  { href: "/jerseys", key: "jerseys", setting: "catImgJerseys" },
  { href: "/windbreakers", key: "windbreakers", setting: "catImgWindbreakers", category: "windbreakers" },
  { href: "/clubs", key: "clubs", setting: "catImgClubs", category: "club", fallback: "/browse/clubs.webp" },
  { href: "/national-teams", key: "national", setting: "catImgNational", category: "national", fallback: "/browse/nations.webp" },
  { href: "/retro", key: "retro", setting: "catImgRetro", category: "retro" },
];

/**
 * Category cards under the hero: a horizontal-scroll row of photo cards, each
 * with the label and an arrow. The cover photo is admin-set per category, else
 * a sample product photo from that category, else a neutral card.
 */
export async function CategoryPills() {
  const t = await getTranslations("nav.links");
  const [settings, products] = await Promise.all([getSettings(), getActiveProducts()]);
  const withImg = products.filter((p) => p.imageUrl);
  const sampleFor = (category?: string) =>
    (category ? withImg.find((p) => p.category === category) : withImg[0])?.imageUrl ?? withImg[0]?.imageUrl ?? null;

  const cards = CATS.map((c) => ({
    href: c.href,
    label: t(c.key),
    image: settings[c.setting] || sampleFor(c.category) || c.fallback || null,
  }));

  return (
    <section className="border-b border-line bg-paper">
      <Container>
        <div className="no-scrollbar flex gap-3 overflow-x-auto py-5">
          {cards.map((c) => (
            <Link
              key={c.href}
              href={c.href}
              className="group relative flex aspect-[3/4] w-36 shrink-0 items-end overflow-hidden rounded-2xl border border-line bg-cloud sm:w-44"
            >
              {c.image && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={c.image}
                  alt=""
                  className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.05]"
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" aria-hidden />
              <div className="relative z-10 flex w-full items-center justify-between gap-2 p-3">
                <span className="font-semibold uppercase tracking-[0.04em] text-white drop-shadow-[0_1px_5px_rgba(0,0,0,0.6)]">
                  {c.label}
                </span>
                <ArrowRightIcon width={16} height={16} className="text-white transition-transform group-hover:translate-x-1" />
              </div>
            </Link>
          ))}
        </div>
      </Container>
    </section>
  );
}
