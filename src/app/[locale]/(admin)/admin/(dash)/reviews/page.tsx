import { moduleBySlug } from "@/lib/admin-nav";
import { listReviews, matcher, reviewNames } from "@/lib/reviews";
import { ProductNamesField } from "@/components/admin/ProductNamesField";
import { getActiveProducts } from "@/lib/products";
import { cn } from "@/lib/cn";
import { ImageField } from "@/components/admin/ImageField";
import { PageHeader, Panel, StatTile } from "../_components/ui";
import { createReviewAction, deleteReviewAction, toggleReviewAction, updateReviewAction } from "./actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin — Reviews" };

const input =
  "h-9 w-full rounded-md border border-line bg-paper px-2 text-sm text-ink focus:border-[var(--accent)] focus:bg-card focus:outline-none";

export default async function ReviewsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; edit?: string }>;
}) {
  const { error, edit } = await searchParams;
  const mod = moduleBySlug("reviews")!;
  const [reviews, products] = await Promise.all([listReviews(), getActiveProducts()]);

  // Same matching as the store: a found product gets a link + quick add.
  const find = matcher(products);
  const isMatched = (productName: string) => !!find(productName);

  const active = reviews.filter((r) => r.active).length;

  return (
    <>
      <PageHeader module={mod} />
      <datalist id="review-products">
        {[...new Set(products.map((p) => p.title))].map((t) => (
          <option key={t} value={t} />
        ))}
      </datalist>

      <div className="mb-8 grid gap-4 sm:grid-cols-3">
        <StatTile label="Reviews" value={reviews.length} />
        <StatTile label="Published" value={active} />
        <StatTile label="Com produto" value={reviews.filter((r) => r.active && reviewNames(r).some(isMatched)).length} sub="publicadas com link do produto" />
      </div>

      <p className="mb-5 max-w-2xl text-[12px] leading-relaxed text-faint">
        As publicadas aparecem na home, na página do produto e em Recentes. Sem produto encontrado
        aparecem na mesma, sem link.
      </p>

      <div className="grid gap-5 lg:grid-cols-[360px_1fr]">
        {/* Create */}
        <Panel title="New review">
          <form action={createReviewAction} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-faint">Produtos</span>
              <ProductNamesField listId="review-products" className={input} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="flex flex-col gap-1.5">
                <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-faint">Author</span>
                <input name="author" placeholder="M. R." className={input} />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-faint">Rating</span>
                <select name="rating" className={input} defaultValue="5">
                  {[5, 4, 3, 2, 1].map((n) => (
                    <option key={n} value={n}>{n} ★</option>
                  ))}
                </select>
              </label>
            </div>
            <label className="flex flex-col gap-1.5">
              <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-faint">Title (optional)</span>
              <input name="title" placeholder="Exactly as pictured" className={input} />
            </label>
            <div className="flex flex-col gap-1.5">
              <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-faint">
                Photo (optional — falls back to the product image)
              </span>
              <ImageField name="imageUrl" />
            </div>
            <label className="flex flex-col gap-1.5">
              <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-faint">Review text</span>
              <textarea
                name="text"
                rows={4}
                placeholder="What the customer said…"
                className={cn(input, "h-auto resize-y py-2 leading-relaxed")}
              />
            </label>
            {error && !edit && (
              <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-[color:var(--danger-fg)]">
                Fill in product, author, rating and text.
              </p>
            )}
            <button
              type="submit"
              className="h-10 rounded-md bg-ink px-4 font-mono text-[11px] uppercase tracking-[0.1em] text-on-ink transition-colors hover:bg-ink-2"
            >
              Add review
            </button>
          </form>
        </Panel>

        {/* List */}
        <Panel title="Reviews">
          {reviews.length === 0 ? (
            <p className="py-8 text-center text-sm text-faint">No reviews yet — add one on the left.</p>
          ) : (
            <ul className="divide-y divide-line">
              {reviews.map((r) => {
                const names = reviewNames(r);
                return (
                  <li key={r.id} className="flex flex-wrap items-start justify-between gap-3 py-4">
                    {r.imageUrl && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={r.imageUrl}
                        alt=""
                        className="h-12 w-12 shrink-0 rounded-md border border-line object-cover"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[12px] text-ink">{"★".repeat(r.rating)}<span className="text-line">{"★".repeat(5 - r.rating)}</span></span>
                        <span className="font-mono text-[11px] uppercase tracking-[0.1em] text-faint">{r.author}</span>
                        {r.orderNumber && (
                          <span className="rounded bg-cloud px-1.5 py-0.5 font-mono text-[10px] text-mute">Cliente · {r.orderNumber}</span>
                        )}
                      </div>
                      {r.title && <p className="mt-1 text-sm font-semibold text-ink">{r.title}</p>}
                      <p className="mt-0.5 line-clamp-2 text-sm text-mute">{r.text}</p>
                      <p className="mt-1.5 flex flex-wrap items-center gap-2">
                        {names.map((n) => (
                          <span key={n} className="inline-flex items-center gap-1.5">
                            <span className="rounded-md border border-line px-1.5 py-0.5 font-mono text-[11px] text-ink">{n}</span>
                            {!isMatched(n) && (
                              <span className="rounded-full bg-[color:var(--warning-bg)] px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.08em] text-[color:var(--warning-fg)]">
                                Sem link
                              </span>
                            )}
                          </span>
                        ))}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span
                        className={cn(
                          "inline-flex items-center rounded-full px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.08em]",
                          r.active ? "bg-[color:var(--success-bg)] text-[color:var(--success-fg)]" : "bg-cloud text-mute",
                        )}
                      >
                        {r.active ? "Published" : "Hidden"}
                      </span>
                      <form action={toggleReviewAction.bind(null, r.id, !r.active)}>
                        <button
                          type="submit"
                          className="h-8 rounded-md border border-line px-3 font-mono text-[10px] uppercase tracking-[0.1em] text-ink transition-colors hover:bg-cloud"
                        >
                          {r.active ? "Hide" : "Publish"}
                        </button>
                      </form>
                      <form action={deleteReviewAction.bind(null, r.id)}>
                        <button
                          type="submit"
                          className="h-8 rounded-md border border-line px-3 font-mono text-[10px] uppercase tracking-[0.1em] text-[color:var(--danger-fg)] transition-colors hover:bg-[color:var(--danger-bg)]"
                        >
                          Delete
                        </button>
                      </form>
                    </div>
                    <details className="group basis-full" open={edit === r.id}>
                      <summary className="inline-flex h-8 cursor-pointer list-none items-center rounded-md border border-line px-3 font-mono text-[10px] uppercase tracking-[0.1em] text-ink hover:bg-cloud">
                        <span className="group-open:hidden">Editar</span>
                        <span className="hidden group-open:inline">Fechar</span>
                      </summary>
                      <form action={updateReviewAction.bind(null, r.id)} className="mt-3 grid gap-3 rounded-md border border-line p-3 sm:grid-cols-2">
                        <div className="flex flex-col gap-1.5">
                          <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-faint">Produtos</span>
                          <ProductNamesField listId="review-products" defaultValues={names} className={input} />
                        </div>
                        {r.orderNumber ? (
                          <>
                            <input type="hidden" name="author" value={r.author} />
                            <input type="hidden" name="rating" value={r.rating} />
                            <input type="hidden" name="title" value={r.title ?? ""} />
                            <input type="hidden" name="text" value={r.text} />
                            <p className="self-end text-[12px] text-faint">
                              Escrita pelo cliente: o texto, o nome e as estrelas não mudam. Podes mudar os produtos e a foto.
                            </p>
                          </>
                        ) : (
                          <>
                            <div className="grid grid-cols-2 gap-3">
                              <label className="flex flex-col gap-1.5">
                                <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-faint">Autor</span>
                                <input name="author" defaultValue={r.author} className={input} />
                              </label>
                              <label className="flex flex-col gap-1.5">
                                <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-faint">Estrelas</span>
                                <select name="rating" className={input} defaultValue={String(r.rating)}>
                                  {[5, 4, 3, 2, 1].map((n) => (
                                    <option key={n} value={n}>{n} ★</option>
                                  ))}
                                </select>
                              </label>
                            </div>
                            <label className="flex flex-col gap-1.5 sm:col-span-2">
                              <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-faint">Título</span>
                              <input name="title" defaultValue={r.title ?? ""} className={input} />
                            </label>
                            <label className="flex flex-col gap-1.5 sm:col-span-2">
                              <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-faint">Texto</span>
                              <textarea
                                name="text"
                                rows={3}
                                defaultValue={r.text}
                                className={cn(input, "h-auto resize-y py-2 leading-relaxed")}
                              />
                            </label>
                          </>
                        )}
                        <div className="flex flex-col gap-1.5 sm:col-span-2">
                          <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-faint">Foto</span>
                          <ImageField name="imageUrl" defaultValue={r.imageUrl} />
                        </div>
                        {error && edit === r.id && (
                          <p className="text-[12px] text-[color:var(--danger-fg)] sm:col-span-2">Preenche produto, autor e texto.</p>
                        )}
                        <button
                          type="submit"
                          className="h-9 rounded-md bg-ink px-4 font-mono text-[11px] uppercase tracking-[0.1em] text-on-ink hover:bg-ink-2 sm:col-span-2 sm:justify-self-start"
                        >
                          Guardar
                        </button>
                      </form>
                    </details>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>
      </div>
    </>
  );
}
