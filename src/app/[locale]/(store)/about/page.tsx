import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { Container } from "@/components/ui/Container";

export const metadata: Metadata = { title: "About" };

const SECTIONS: { h: string; p: string[] }[] = [
  {
    h: "The idea behind K0bra",
    p: [
      "K0bra was created with a clear purpose: bringing football culture closer to everyone.",
      "We want to make discovering and owning great football shirts easier, offering styles that combine quality, identity and affordability.",
      "Whether you're a dedicated football fan, a jersey collector or someone who simply appreciates the style of the game, K0bra is here to help you find something that represents you.",
      "Because wearing your passion shouldn't cost a fortune.",
    ],
  },
  {
    h: "It's a culture, not just a jersey",
    p: [
      "For us, football shirts tell stories.",
      "Every club, every player and every era has something unique behind it. From iconic designs to unforgettable football moments, there's always a story worth remembering.",
      "K0bra is about celebrating that culture and bringing people together through a shared passion for the game.",
      "We don't just want to sell jerseys. We want to create a space where football fans can express themselves, discover new styles and feel part of something bigger.",
    ],
  },
  {
    h: "Discover limited jerseys",
    p: [
      "We believe some shirts deserve to stand out.",
      "That's why we created Limited Jerseys — a collection inspired by football heritage, creativity and distinctive designs.",
      "Each piece is selected to offer something different from the ordinary. Jerseys that catch attention, reflect individuality and bring a fresh perspective to football fashion.",
      "Unique styles. Limited availability. One shared passion.",
    ],
  },
  {
    h: "What comes next",
    p: [
      "K0bra is built around a simple belief: football culture belongs to everyone.",
      "Our ambition is to keep expanding our collection, introduce exciting new designs and build a community that shares our appreciation for the game and everything surrounding it.",
      "This is just the beginning of our journey.",
    ],
  },
];

export default async function AboutPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);

  return (
    <article>
      {/* Intro */}
      <section className="py-20">
        <Container className="max-w-3xl">
          <p className="eyebrow mb-5 text-mute">Our story</p>
          <h1 className="display text-4xl leading-[1.05] text-ink sm:text-5xl">
            Football is more than a game. It&apos;s a culture.
          </h1>
          <div className="mt-8 space-y-4 text-lg leading-relaxed text-mute">
            <p>
              At K0bra, we believe football is for everyone. The passion for the game shouldn&apos;t depend on how much
              you&apos;re willing to spend.
            </p>
            <p>
              A football jersey is more than just something you wear. It represents loyalty, memories, unforgettable
              moments and the teams that bring us together. We believe everyone deserves the chance to express that
              passion through the shirts they love.
            </p>
            <p className="text-ink">That&apos;s why K0bra exists.</p>
          </div>
        </Container>
      </section>

      {/* Sections */}
      <section className="border-t border-line py-16">
        <Container className="max-w-3xl">
          <div className="space-y-14">
            {SECTIONS.map((s) => (
              <div key={s.h}>
                <h2 className="display text-2xl text-ink sm:text-3xl">{s.h}</h2>
                <div className="mt-5 space-y-4 text-base leading-relaxed text-mute">
                  {s.p.map((para, i) => (
                    <p key={i}>{para}</p>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </Container>
      </section>

      {/* Closing band */}
      <section className="band py-20">
        <Container className="max-w-3xl text-center">
          <h2 className="display text-3xl text-on-ink sm:text-4xl">Welcome to K0bra.</h2>
          <p className="mx-auto mt-5 max-w-xl font-mono text-sm uppercase tracking-[0.2em] text-on-ink-mute">
            Wear your passion. Define your style. Join the culture.
          </p>
        </Container>
      </section>
    </article>
  );
}
