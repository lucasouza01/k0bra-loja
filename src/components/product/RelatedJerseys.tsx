import { useTranslations } from "next-intl";
import { Container } from "@/components/ui/Container";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { JerseyCard } from "@/components/ui/JerseyCard";
import { relatedJerseys, type Jersey } from "@/data/catalog";

/** "You May Also Like" — related jerseys by category / kit. */
export function RelatedJerseys({ jersey }: { jersey: Jersey }) {
  const t = useTranslations("related");
  const items = relatedJerseys(jersey, 4);

  return (
    <section className="border-t border-line py-20">
      <Container>
        <SectionHeader eyebrow={t("eyebrow")} title={t("title")} />
        <div className="mt-10 grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-4">
          {items.map((j) => (
            <JerseyCard key={j.id} jersey={j} />
          ))}
        </div>
      </Container>
    </section>
  );
}
