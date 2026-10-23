import { useTranslations } from "next-intl";
import { Container } from "@/components/ui/Container";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { JerseyCard } from "@/components/ui/JerseyCard";
import type { Jersey } from "@/data/catalog";

/** "You May Also Like" — related jerseys (provided by the server from the DB). */
export function RelatedJerseys({ items }: { items: Jersey[] }) {
  const t = useTranslations("related");
  if (items.length === 0) return null;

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
