import { ImageField } from "@/components/admin/ImageField";
import { COVER_COLLECTIONS, getCollectionCovers, rankedCollections } from "@/lib/collection-covers";
import { getSettings } from "@/lib/settings";
import { imgProps } from "@/lib/img";
import type { Jersey } from "@/data/catalog";
import { Panel } from "../_components/ui";
import { updateCollectionCoverAction } from "./actions";

const SHOWN = 8; // thumbnails per collection (+ "Automático")

function Thumb({ src, alt }: { src: string | null; alt: string }) {
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img {...imgProps(src, "120px", [240])} alt={alt} loading="lazy" decoding="async" className="h-full w-full object-cover" />
  ) : (
    <span className="grid h-full w-full place-items-center text-[11px] text-faint">—</span>
  );
}

const tile =
  "relative block aspect-[4/5] cursor-pointer overflow-hidden rounded-lg border-2 border-transparent bg-cloud ring-1 ring-line peer-checked:border-[var(--accent)] peer-checked:ring-0 peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-[var(--accent)]";

/**
 * "Capas das coleções": per home "Shop by collection" card, the current cover,
 * then Automático (most famous) · the collection's most famous shirts · another
 * shirt by name · an uploaded photo. Saved as the `cover.<key>` Setting.
 */
export async function CollectionCovers() {
  const [covers, ranked, settings] = await Promise.all([getCollectionCovers(), rankedCollections(), getSettings()]);

  return (
    <Panel title="Capas das coleções (página inicial)">
      <p className="mb-5 max-w-2xl text-[12px] leading-relaxed text-faint">
        Automático = a camisola mais famosa da coleção (a primeira da página da coleção), sem repetir entre cartões.
      </p>
      <div className="grid gap-8">
        {covers.map((cv) => {
          const meta = COVER_COLLECTIONS.find((c) => c.key === cv.key)!;
          const list = ranked[cv.key];
          const picked = cv.choice.mode === "product" ? cv.choice.slug : null;
          const options: Jersey[] = list.slice(0, SHOWN);
          const pickedP = picked ? list.find((p) => p.slug === picked) : null;
          if (pickedP && !options.includes(pickedP)) options.unshift(pickedP);
          const current = cv.choice.mode === "product" && pickedP ? `p:${pickedP.slug}` : cv.choice.mode === "image" ? "custom" : "auto";
          const customDefault = cv.choice.mode === "image" ? cv.choice.url : (settings[meta.legacy] ?? "");
          const listId = `cover-list-${cv.key}`;

          return (
            <form key={cv.key} id={`capa-${cv.key}`} action={updateCollectionCoverAction} className="scroll-mt-24 border-t border-line pt-6 first:border-t-0 first:pt-0">
              <input type="hidden" name="key" value={cv.key} />
              <div className="flex items-start gap-4">
                <div className="w-20 shrink-0 overflow-hidden rounded-lg bg-cloud ring-1 ring-line sm:w-24">
                  <div className="aspect-[4/5]">
                    <Thumb src={cv.image} alt="" />
                  </div>
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold text-ink">{meta.label}</h3>
                  <p className="mt-1 text-[12px] text-mute">
                    {cv.choice.mode === "image"
                      ? "Foto escolhida"
                      : cv.product
                        ? `${cv.choice.mode === "auto" || !pickedP ? "Automático · " : ""}${cv.product.title}`
                        : "Sem foto"}
                  </p>
                  <p className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.1em] text-faint">{list.length} com foto</p>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-4 gap-2 sm:grid-cols-5 lg:grid-cols-10">
                <label className="block">
                  <input type="radio" name="choice" value="auto" defaultChecked={current === "auto"} className="peer sr-only" />
                  <span className={tile}>
                    <Thumb src={cv.auto?.imageUrl ?? null} alt="" />
                    <span className="absolute inset-x-0 bottom-0 bg-black/70 px-1 py-0.5 text-center text-[10px] font-semibold text-white">
                      Automático
                    </span>
                  </span>
                </label>
                {options.map((p) => (
                  <label key={p.slug} className="block" title={p.title}>
                    <input type="radio" name="choice" value={`p:${p.slug}`} defaultChecked={current === `p:${p.slug}`} className="peer sr-only" />
                    <span className={tile}>
                      <Thumb src={p.imageUrl ?? null} alt={p.title} />
                    </span>
                    <span className="mt-1 line-clamp-2 block text-[10px] leading-tight text-mute">{p.title}</span>
                  </label>
                ))}
                <label className="block">
                  <input type="radio" name="choice" value="custom" defaultChecked={current === "custom"} className="peer sr-only" />
                  <span className={tile}>
                    {cv.choice.mode === "image" ? (
                      <Thumb src={cv.choice.url} alt="" />
                    ) : (
                      <span className="grid h-full w-full place-items-center px-1 text-center text-[11px] font-semibold text-mute">+ Outra foto</span>
                    )}
                  </span>
                  <span className="mt-1 block text-[10px] leading-tight text-mute">Outra foto</span>
                </label>
              </div>

              <details className="mt-3" open={cv.choice.mode === "image"}>
                <summary className="cursor-pointer text-[12px] text-mute hover:text-ink">Outra camisola ou outra foto</summary>
                <div className="mt-3 grid max-w-md gap-4">
                  <label className="block">
                    <span className="block text-[11px] text-mute">Camisola desta coleção (escreve o nome)</span>
                    <input
                      name="other"
                      list={listId}
                      autoComplete="off"
                      placeholder="ex.: Brazil 2002"
                      className="mt-1.5 h-10 w-full rounded-md border border-line-strong bg-card px-3 text-sm text-ink focus:outline-none focus-visible:outline-2 focus-visible:outline-ink"
                    />
                    <datalist id={listId}>
                      {list.map((p) => (
                        <option key={p.slug} value={p.title} />
                      ))}
                    </datalist>
                  </label>
                  <div>
                    <span className="block text-[11px] text-mute">Foto própria (escolhe “Outra foto” em cima)</span>
                    <div className="mt-1.5">
                      <ImageField name="customUrl" defaultValue={customDefault} />
                      <input type="hidden" name="customBefore" value={customDefault} />
                    </div>
                  </div>
                </div>
              </details>

              <button
                type="submit"
                className="mt-4 inline-flex h-10 items-center rounded-md bg-ink px-5 text-[12px] font-semibold text-on-ink transition-colors hover:opacity-90"
              >
                Guardar capa
              </button>
            </form>
          );
        })}
      </div>
    </Panel>
  );
}
