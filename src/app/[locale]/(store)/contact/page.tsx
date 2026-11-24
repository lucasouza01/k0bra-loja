import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { Container } from "@/components/ui/Container";
import { ContactForm } from "@/components/contact/ContactForm";

export const metadata: Metadata = { title: "Contacto" };

export default async function ContactPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return (
    <section className="py-16">
      <Container className="max-w-xl">
        <p className="eyebrow mb-4 text-mute">Ajuda</p>
        <h1 className="display text-4xl text-ink sm:text-5xl">Contacto</h1>
        <p className="mt-5 text-base leading-relaxed text-mute">
          Tens alguma dúvida sobre uma encomenda, tamanhos ou devoluções? Escreve-nos e respondemos o mais depressa
          possível. Também podes falar connosco por WhatsApp: <span className="whitespace-nowrap text-ink">+351 923 539 458</span>.
        </p>
        <div className="mt-9">
          <ContactForm />
        </div>
      </Container>
    </section>
  );
}
