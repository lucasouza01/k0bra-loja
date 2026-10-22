import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { Container } from "@/components/ui/Container";
import { Button } from "@/components/ui/Button";

/** Keys match entries under the `pages` namespace in the message catalogues. */
export type PageKey =
  | "terms"
  | "privacy"
  | "cookies"
  | "shipping"
  | "returns"
  | "faq"
  | "contact";

export type PageGroup = "legal" | "help";

/**
 * Shared Phase 1 placeholder page. Every legal/help route renders this with its
 * own key, so all pages exist in all four locales with translated titles and a
 * clearly-marked placeholder note.
 */
export function PlaceholderBody({
  pageKey,
  group,
}: {
  pageKey: PageKey;
  group: PageGroup;
}) {
  const t = useTranslations("pages");

  return (
    <section className="py-20">
      <Container className="max-w-3xl">
        <p className="mb-4 font-mono text-xs uppercase tracking-[0.2em] text-bone-dim">
          {t(`groups.${group}`)}
        </p>
        <h1 className="display text-4xl text-bone sm:text-5xl">
          {t(`${pageKey}.title`)}
        </h1>
        <p className="mt-6 text-base leading-relaxed text-bone-dim">
          {t(`${pageKey}.lead`)}
        </p>

        <div className="mt-10 border border-line bg-ink-800 p-6">
          <p className="font-mono text-xs uppercase tracking-[0.14em] text-bone-faint">
            {t("placeholderNote")}
          </p>
        </div>

        <div className="mt-10">
          <Button href="/" variant="secondary">
            {t("backHome")}
          </Button>
        </div>
      </Container>
    </section>
  );
}

/** Builds localized metadata for a placeholder route. */
export async function placeholderMetadata(
  locale: string,
  pageKey: PageKey,
): Promise<Metadata> {
  const t = await getTranslations({ locale, namespace: "pages" });
  return { title: t(`${pageKey}.title`) };
}
