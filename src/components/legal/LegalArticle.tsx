import { Container } from "@/components/ui/Container";

export type LegalBlock = { h?: string; p?: string[]; ul?: string[] };
export type LegalDoc = { title: string; updated: string; blocks: LegalBlock[] };
/** A legal document translated per locale (en/pt/es/fr). */
export type LegalDocByLocale = Record<string, LegalDoc>;

/** Pick the doc for the active locale, falling back to English then any. */
export function pickLegalDoc(docs: LegalDocByLocale, locale: string): LegalDoc {
  return docs[locale] ?? docs.en ?? Object.values(docs)[0];
}

/** Turns bare https:// links in a policy paragraph into real links. */
function linkify(text: string) {
  return text.split(/(https:\/\/[^\s)]+[^\s).,])/g).map((part, i) =>
    i % 2 === 1 ? (
      <a key={i} href={part} target="_blank" rel="noreferrer" className="break-all text-ink underline underline-offset-2">
        {part}
      </a>
    ) : (
      part
    ),
  );
}

/**
 * Renders a legal/policy document (privacy, terms, returns…) in the storefront
 * chrome: a heading, a last-updated line and a sequence of sections with
 * paragraphs and bullet lists. Content lives in `src/data/legal`.
 */
export function LegalArticle({ doc, groupLabel }: { doc: LegalDoc; groupLabel?: string }) {
  return (
    <section className="py-16">
      <Container className="max-w-3xl">
        {groupLabel && <p className="eyebrow mb-4 text-mute">{groupLabel}</p>}
        <h1 className="display text-4xl text-ink sm:text-5xl">{doc.title}</h1>
        <p className="mt-4 font-mono text-[12px] uppercase tracking-[0.12em] text-faint">{doc.updated}</p>

        <div className="mt-10 space-y-8">
          {doc.blocks.map((b, i) => (
            <div key={i} className="space-y-3">
              {b.h && <h2 className="text-lg font-semibold text-ink">{b.h}</h2>}
              {b.p?.map((para, j) => (
                <p key={j} className="text-[15px] leading-relaxed text-mute">
                  {linkify(para)}
                </p>
              ))}
              {b.ul && (
                <ul className="list-disc space-y-1.5 pl-5 text-[15px] leading-relaxed text-mute">
                  {b.ul.map((li, j) => (
                    <li key={j}>{linkify(li)}</li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>
      </Container>
    </section>
  );
}
