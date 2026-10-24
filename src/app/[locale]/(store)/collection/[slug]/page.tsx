import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Container } from "@/components/ui/Container";
import { JerseyCard } from "@/components/ui/JerseyCard";
import { productsInCollection } from "@/lib/collections";

export const dynamic = "force-dynamic";

export default async function CollectionPage({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "collections" });
  const { name, items } = await productsInCollection(slug);
  if (items.length === 0) notFound();

  return (
    <section className="py-16">
      <Container>
        <Link href="/collections" className="font-mono text-[11px] uppercase tracking-[0.12em] text-mute hover:text-ink">
          ← {t("title")}
        </Link>
        <h1 className="display mt-4 text-5xl text-ink sm:text-6xl">{name}</h1>
        <p className="mt-4 font-mono text-[11px] uppercase tracking-[0.12em] text-faint">{t("count", { count: items.length })}</p>

        <div className="mt-10 grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 lg:grid-cols-4">
          {items.map((jersey) => (
            <JerseyCard key={jersey.id} jersey={jersey} />
          ))}
        </div>
      </Container>
    </section>
  );
}
