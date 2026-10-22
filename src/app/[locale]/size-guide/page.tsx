import { getTranslations, setRequestLocale } from "next-intl/server";
import { Container } from "@/components/ui/Container";
import { SIZE_GUIDE } from "@/lib/faq";
import { routing } from "@/i18n/routing";

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "sizeGuide" });
  return { title: t("title") };
}

export default async function SizeGuidePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "sizeGuide" });

  return (
    <section className="py-16">
      <Container className="max-w-2xl">
        <p className="eyebrow mb-3 text-mute">{t("eyebrow")}</p>
        <h1 className="display text-4xl text-ink sm:text-5xl">{t("title")}</h1>
        <p className="mt-5 text-base leading-relaxed text-mute">{t("intro")}</p>

        <table className="mt-10 w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-line-strong text-left font-mono text-[11px] uppercase tracking-[0.12em] text-mute">
              <th className="py-3 pr-4 font-medium">{t("size")}</th>
              <th className="py-3 pr-4 font-medium">{t("chest")}</th>
              <th className="py-3 font-medium">{t("length")}</th>
            </tr>
          </thead>
          <tbody>
            {SIZE_GUIDE.map((row) => (
              <tr key={row.size} className="border-b border-line">
                <td className="py-3 pr-4 font-mono font-semibold text-ink">{row.size}</td>
                <td className="py-3 pr-4 text-mute">{row.chest} cm</td>
                <td className="py-3 text-mute">{row.length} cm</td>
              </tr>
            ))}
          </tbody>
        </table>

        <p className="mt-6 text-xs leading-relaxed text-faint">{t("note")}</p>
      </Container>
    </section>
  );
}
