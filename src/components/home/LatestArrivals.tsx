import { useTranslations } from "next-intl";
import { Container } from "@/components/ui/Container";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { JerseyCard } from "@/components/ui/JerseyCard";
import { jerseys } from "@/data/catalog";

const LATEST = jerseys.filter((j) => j.isNew).slice(0, 4);

/** Latest Arrivals — clean product collection area. */
export function LatestArrivals() {
  const t = useTranslations("latest");

  return (
    <section className="py-20">
      <Container>
        <SectionHeader
          eyebrow={t("eyebrow")}
          title={t("title")}
          link={{ href: "/new-arrivals", label: t("viewAll") }}
        />
        <div className="mt-10 grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 lg:grid-cols-4">
          {LATEST.map((jersey) => (
            <JerseyCard key={jersey.id} jersey={jersey} />
          ))}
        </div>
      </Container>
    </section>
  );
}
