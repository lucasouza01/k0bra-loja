"use client";

import { useMemo, useState } from "react";
import { cn } from "@/lib/cn";
import { KORE_ITEMS, koreJpg, type KoreItem } from "@/data/kore-missing";
import { PhoneFiles, randomName } from "../tiktok/CarouselTools";

const btn =
  "inline-flex h-9 items-center justify-center rounded-md border border-line px-3 text-[12px] font-medium text-ink transition-colors hover:bg-cloud disabled:opacity-50";
const KINDS = ["26/27", "Mundial 2026", "Especial", "Retro"];

/** Gap between downloads: short, so a shirt's photos land in ~1–2 s. */
const GAP = 250;

/** The shirt's photos as JPG files with random names (same scheme as the TikTok tab), fetched in parallel. */
async function fetchJpgs(item: KoreItem): Promise<File[]> {
  return Promise.all(
    item.f.map(async (path) => {
      const res = await fetch(koreJpg(path));
      if (!res.ok) throw new Error(`Uma foto não carregou (HTTP ${res.status}).`);
      return new File([await res.blob()], randomName("jpg"), { type: "image/jpeg" });
    }),
  );
}

/** One fetch per shirt, started as soon as the finger touches the button (and reused). */
const cache = new Map<string, Promise<File[]>>();
function jpgFiles(item: KoreItem): Promise<File[]> {
  let p = cache.get(item.h);
  if (!p) {
    p = fetchJpgs(item).catch((e) => {
      cache.delete(item.h);
      throw e;
    });
    cache.set(item.h, p);
  }
  return p;
}
const warm = (item: KoreItem) => () => void jpgFiles(item).catch(() => {});

function ShirtDownload({ item }: { item: KoreItem }) {
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState<File[] | null>(null);
  const [note, setNote] = useState<string | null>(null);

  async function go() {
    setBusy(true);
    setNote(null);
    try {
      setReady(await jpgFiles(item));
    } catch (e) {
      setNote(e instanceof Error ? e.message : "Não deu para descarregar.");
    } finally {
      setBusy(false);
    }
  }

  if (ready) return <PhoneFiles files={ready} onClose={() => setReady(null)} auto gap={GAP} />;
  return (
    <>
      <button type="button" onClick={go} onPointerDown={warm(item)} onMouseEnter={warm(item)} disabled={busy} className={cn(btn, "w-full")}>
        {busy ? "A preparar…" : `Descarregar (${item.f.length})`}
      </button>
      {note && <p className="text-[12px] text-mute">{note}</p>}
    </>
  );
}

/** Every shirt in the current filter → one list of JPGs, downloaded one by one. */
function DownloadShown({ items }: { items: KoreItem[] }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [ready, setReady] = useState<File[] | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const photos = items.reduce((s, i) => s + i.f.length, 0);

  async function go() {
    setNote(null);
    const out: File[][] = [];
    let next = 0;
    let done = 0;
    let failed = 0;
    setBusy(`A preparar 0 de ${items.length}…`);
    const worker = async () => {
      while (next < items.length) {
        const k = next++;
        try {
          out[k] = await jpgFiles(items[k]);
        } catch {
          out[k] = [];
          failed++;
        }
        done++;
        setBusy(`A preparar ${done} de ${items.length}…`);
      }
    };
    await Promise.all(Array.from({ length: 3 }, worker));
    setBusy(null);
    const files = out.flat();
    if (!files.length) return setNote("Não deu para carregar as fotos.");
    if (failed) setNote(`${failed} camisola${failed === 1 ? "" : "s"} não carregou.`);
    setReady(files);
  }

  if (ready) return <PhoneFiles files={ready} onClose={() => setReady(null)} auto gap={GAP} />;
  return (
    <div className="flex flex-wrap items-center gap-3">
      <button
        type="button"
        onClick={go}
        disabled={!!busy || !photos}
        className="inline-flex h-10 items-center rounded-md bg-ink px-4 text-[13px] font-semibold text-on-ink transition-opacity hover:opacity-90 disabled:opacity-50"
      >
        {busy ?? `Descarregar todas (${photos} fotos)`}
      </button>
      {note && <span className="text-[12px] text-mute">{note}</span>}
    </div>
  );
}

export function KoreList() {
  const [q, setQ] = useState("");
  const [kind, setKind] = useState("");
  const [team, setTeam] = useState("");

  const teams = useMemo(() => {
    const m = new Map<string, number>();
    for (const i of KORE_ITEMS) m.set(i.t, (m.get(i.t) ?? 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  }, []);

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return KORE_ITEMS.filter(
      (i) =>
        (!team || i.t === team) &&
        (!kind || i.tags.includes(kind)) &&
        (!s || `${i.n} ${i.t} ${i.tags.join(" ")}`.toLowerCase().includes(s)),
    );
  }, [q, kind, team]);

  const pill = (on: boolean) =>
    cn(
      "h-8 shrink-0 rounded-full border px-3 text-[12px] transition-colors",
      on ? "border-ink bg-ink text-on-ink" : "border-line text-mute hover:text-ink",
    );

  return (
    <div className="space-y-5">
      <div className="space-y-3">
        <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1">
          <button type="button" className={pill(!kind)} onClick={() => setKind("")}>
            Tudo {KORE_ITEMS.length}
          </button>
          {KINDS.map((k) => (
            <button key={k} type="button" className={pill(kind === k)} onClick={() => setKind(kind === k ? "" : k)}>
              {k} {KORE_ITEMS.filter((i) => i.tags.includes(k)).length}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <select
            value={team}
            onChange={(e) => setTeam(e.target.value)}
            aria-label="Equipa"
            className="h-10 rounded-md border border-line bg-card px-2 text-[16px] text-ink sm:text-sm"
          >
            <option value="">Todas as equipas</option>
            {teams.map(([t, n]) => (
              <option key={t} value={t}>
                {t} ({n})
              </option>
            ))}
          </select>
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Procurar…"
            aria-label="Procurar"
            className="h-10 min-w-0 flex-1 rounded-md border border-line bg-card px-3 text-[16px] text-ink sm:text-sm"
          />
        </div>
        <DownloadShown key={`${kind}|${team}|${q}`} items={shown} />
      </div>

      {shown.length === 0 ? (
        <p className="py-10 text-center text-sm text-mute">Nada com estes filtros.</p>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {shown.map((i) => (
            <li key={i.h} className="flex flex-col overflow-hidden rounded-xl border border-line bg-card">
              <div className="relative aspect-[4/5] bg-cloud">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={koreJpg(i.f[0], 360)} alt="" loading="lazy" className="h-full w-full object-cover" />
                <span className="absolute bottom-2 left-2 rounded bg-black/70 px-1.5 py-0.5 font-mono text-[11px] text-white">
                  {i.f.length} fotos
                </span>
              </div>
              <div className="flex flex-1 flex-col gap-2 p-2.5">
                <p className="text-[13px] font-semibold leading-snug text-ink">{i.n}</p>
                <p className="text-[11px] text-faint">
                  {i.t}
                  {i.p != null && ` · €${i.p.toFixed(2).replace(".", ",")}`}
                </p>
                <div className="mt-auto">
                  <ShirtDownload item={i} />
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
