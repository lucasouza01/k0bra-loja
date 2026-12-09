"use client";

/**
 * "Capa com a escrita da 1.ª foto": keeps only the overlay writing of TikTok's
 * 1st photo (white letters) and puts it, centred, on a plain canvas — that
 * image becomes the carousel's cover. All in the owner's browser:
 *
 * 1. `textMask` — bright, colourless pixels clearly brighter than their
 *    surroundings (white letters; a white wall or shirt doesn't count).
 * 2. OCR (tesseract.js, loaded on demand) on that mask keeps only real words,
 *    so specks, logos and shirt prints are dropped.
 * 3. The words' pixels are copied as they are (TikTok's own font) onto the
 *    plain colour; the block is centred and, when small, enlarged a little.
 *
 * Returns null when no writing is found.
 */

type Box = { x0: number; y0: number; x1: number; y1: number };
type OcrWord = { text: string; confidence: number; bbox: Box };
type OcrPage = { blocks: { paragraphs: { lines: { words: OcrWord[] }[] }[] }[] | null };
type Worker = {
  recognize: (img: HTMLCanvasElement, o?: object, out?: object) => Promise<{ data: OcrPage }>;
  setParameters: (p: Record<string, string>) => Promise<unknown>;
};

export const TEXT_COVER_BG = "#000000";

const luma = (d: Uint8ClampedArray, i: number) => 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
const chroma = (d: Uint8ClampedArray, i: number) => Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]);

/** Overlay-text pixels: bright, colourless and clearly brighter than the local mean. */
function textMask(d: Uint8ClampedArray, W: number, H: number): Uint8Array {
  const L = new Float32Array(W * H);
  for (let p = 0; p < W * H; p++) L[p] = luma(d, p * 4);
  const I = new Float64Array((W + 1) * (H + 1)); // integral image
  for (let y = 0; y < H; y++) {
    let row = 0;
    for (let x = 0; x < W; x++) {
      row += L[y * W + x];
      I[(y + 1) * (W + 1) + x + 1] = I[y * (W + 1) + x + 1] + row;
    }
  }
  const R = Math.max(8, Math.round(W * 0.02));
  const m = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) {
    const y0 = Math.max(0, y - R), y1 = Math.min(H, y + R + 1);
    for (let x = 0; x < W; x++) {
      const p = y * W + x;
      if (L[p] < 185 || chroma(d, p * 4) > 50) continue;
      const x0 = Math.max(0, x - R), x1 = Math.min(W, x + R + 1);
      const sum = I[y1 * (W + 1) + x1] - I[y0 * (W + 1) + x1] - I[y1 * (W + 1) + x0] + I[y0 * (W + 1) + x0];
      if (L[p] - sum / ((x1 - x0) * (y1 - y0)) >= 22) m[p] = 1;
    }
  }
  return m;
}

/** Black-on-white picture of the mask: tesseract reads overlay text much better from it. */
function maskCanvas(mask: Uint8Array, W: number, H: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d")!;
  const img = ctx.createImageData(W, H);
  for (let p = 0; p < W * H; p++) {
    const v = mask[p] ? 0 : 255;
    img.data[p * 4] = img.data[p * 4 + 1] = img.data[p * 4 + 2] = v;
    img.data[p * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

let workerP: Promise<Worker> | null = null;
function ocrWorker(): Promise<Worker> {
  workerP ??= (async () => {
    const T = await import("tesseract.js");
    const w = await T.createWorker("eng", 1);
    await w.setParameters({ tessedit_pageseg_mode: T.PSM.SPARSE_TEXT }); // overlay text sits anywhere on the photo
    return w as unknown as Worker;
  })().catch((e) => {
    workerP = null;
    throw e;
  });
  return workerP;
}

/** A real word: letters/digits, confident, and mostly made of mask pixels. */
function keepWord(w: OcrWord, mask: Uint8Array, W: number): boolean {
  const t = w.text.trim();
  const alnum = t.match(/[\p{L}\d]/gu)?.length ?? 0;
  if (!alnum) return false;
  if (w.confidence < (alnum >= 2 ? 60 : 85)) return false;
  const { x0, y0, x1, y1 } = w.bbox;
  const h = y1 - y0, wd = x1 - x0;
  if (h < 10 || wd < 6) return false;
  let on = 0;
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) on += mask[y * W + x];
  const fill = on / (wd * h);
  return fill > 0.08 && fill < 0.75; // letters, not a solid white patch
}

function words(page: OcrPage): OcrWord[] {
  const out: OcrWord[] = [];
  for (const b of page.blocks ?? []) for (const p of b.paragraphs) for (const l of p.lines) for (const w of l.words) out.push(w);
  return out;
}

type Comp = Box & { area: number };

/** Connected blobs of the mask (8-neighbour); `label[p]` = blob index + 1. */
function components(mask: Uint8Array, W: number, H: number): { label: Int32Array; comps: Comp[] } {
  const label = new Int32Array(W * H);
  const comps: Comp[] = [];
  const stack: number[] = [];
  for (let s = 0; s < W * H; s++) {
    if (!mask[s] || label[s]) continue;
    const id = comps.length + 1;
    const c: Comp = { x0: W, y0: H, x1: 0, y1: 0, area: 0 };
    label[s] = id;
    stack.push(s);
    while (stack.length) {
      const p = stack.pop()!;
      const x = p % W, y = (p - x) / W;
      c.area++;
      if (x < c.x0) c.x0 = x;
      if (y < c.y0) c.y0 = y;
      if (x + 1 > c.x1) c.x1 = x + 1;
      if (y + 1 > c.y1) c.y1 = y + 1;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx, yy = y + dy;
          if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
          const q = yy * W + xx;
          if (mask[q] && !label[q]) {
            label[q] = id;
            stack.push(q);
          }
        }
    }
    comps.push(c);
  }
  return { label, comps };
}

type Line = { band: Box; h: number; words: OcrWord[] };

/** OCR words grouped into lines of writing (centres on the same row). */
function lines(ws: OcrWord[]): Line[] {
  const out: (Line & { cys: number[] })[] = [];
  for (const w of [...ws].sort((a, b) => a.bbox.x0 - b.bbox.x0)) {
    const h = w.bbox.y1 - w.bbox.y0;
    const cy = (w.bbox.y0 + w.bbox.y1) / 2;
    const line = out.find((l) => Math.abs(cy - l.cys.reduce((s, v) => s + v, 0) / l.cys.length) < 0.45 * Math.min(h, l.h));
    if (line) {
      line.band = { x0: Math.min(line.band.x0, w.bbox.x0), y0: Math.min(line.band.y0, w.bbox.y0), x1: Math.max(line.band.x1, w.bbox.x1), y1: Math.max(line.band.y1, w.bbox.y1) };
      line.words.push(w);
      line.cys.push(cy);
      const hs = line.words.map((x) => x.bbox.y1 - x.bbox.y0).sort((p, q) => p - q);
      line.h = hs[hs.length >> 1];
    } else out.push({ band: { ...w.bbox }, h, words: [w], cys: [cy] });
  }
  return out.map(({ band, h, words }) => ({ band, h, words }));
}

/** Words that are surely writing: ≥ 3 letters and confident (a line needs one). */
const strong = (w: OcrWord) => w.confidence >= 70 && (w.text.match(/\p{L}/gu)?.length ?? 0) >= 3;

/** Share of bright, strongly coloured pixels just around a blob: an emoji's white bits, not a letter. */
function colourRing(c: Comp, label: Int32Array, id: number, d: Uint8ClampedArray, W: number, H: number): number {
  let n = 0, col = 0;
  for (let y = Math.max(0, c.y0 - 3); y < Math.min(H, c.y1 + 3); y++)
    for (let x = Math.max(0, c.x0 - 3); x < Math.min(W, c.x1 + 3); x++) {
      const p = y * W + x;
      if (label[p] === id) continue;
      n++;
      const i = p * 4;
      if (chroma(d, i) > 90 && luma(d, i) > 90) col++;
    }
  return n ? col / n : 0;
}

/**
 * The letters of each line: blobs inside the words OCR read, plus blobs right
 * next to them on the same row (a word OCR missed, like a shadowed "jerseys"),
 * but not an emoji's white bits nor specks elsewhere on the photo.
 */
function lineBlobs(comps: Comp[], label: Int32Array, ls: Line[], d: Uint8ClampedArray, W: number, H: number): Set<number> {
  const keep = new Set<number>();
  for (const { band, h, words: all } of ls) {
    // A "word" much taller or shorter than the line is the photo read as text.
    const ws = all.filter((w) => {
      const wh = w.bbox.y1 - w.bbox.y0;
      return wh <= 1.35 * h && wh >= 0.5 * h;
    });
    const row = comps
      .map((c, i) => ({ c, i }))
      .filter(({ c }) => {
        const ch = c.y1 - c.y0;
        const cy = (c.y0 + c.y1) / 2;
        return ch <= 1.4 * h && cy >= band.y0 - 0.2 * h && cy <= band.y1 + 0.2 * h;
      });
    // In a word OCR read (centre inside its box): a letter, dot or accent.
    const inWord = (c: Comp) => {
      const cx = (c.x0 + c.x1) / 2, cy = (c.y0 + c.y1) / 2;
      return ws.some((w) => cx >= w.bbox.x0 - 0.1 * h && cx <= w.bbox.x1 + 0.1 * h && cy >= w.bbox.y0 && cy <= w.bbox.y1 && c.y1 <= w.bbox.y1 + 0.1 * h);
    };
    // Streaks (a diagonal line of the photo) are mostly empty boxes; letters are not.
    const streak = (c: Comp) => c.y1 - c.y0 >= 0.5 * h && c.area / ((c.x1 - c.x0) * (c.y1 - c.y0)) < 0.15;
    const own = row.filter(({ c }) => inWord(c) && !streak(c));
    const tall = own.filter(({ c }) => c.y1 - c.y0 >= 0.5 * h).map(({ c }) => c.y1).sort((a, b) => a - b);
    const baseline = tall.length ? tall[tall.length >> 1] : band.y1;
    let x0 = Infinity, x1 = -Infinity;
    for (const { c, i } of own) {
      if (c.y0 > baseline - 0.05 * h) continue; // bits of the photo under the line
      keep.add(i);
      x0 = Math.min(x0, c.x0);
      x1 = Math.max(x1, c.x1);
    }
    // Anything else on the row must look like a letter of the same line, right next to it.
    const letterLike = (c: Comp, i: number) => {
      const cw = c.x1 - c.x0, ch = c.y1 - c.y0;
      if (c.y0 < band.y0 - 0.15 * h || c.y1 > band.y1 + 0.1 * h || c.y0 > baseline - 0.05 * h || streak(c)) return false;
      const fill = c.area / (cw * ch);
      // Between letters already kept: a thin "i", "l" or "1", or a "." — solid strokes.
      const inside = c.x0 >= x0 - 0.1 * h && c.x1 <= x1 + 0.1 * h;
      if (inside && fill >= 0.45 && (ch >= 0.4 * h || c.y1 >= baseline - 0.35 * h || c.y0 <= band.y0 + 0.35 * h)) return colourRing(c, label, i + 1, d, W, H) <= 0.12;
      if (ch < 0.4 * h || cw < 0.15 * h) return false;
      if (fill < 0.12 || fill > 0.85) return false;
      return colourRing(c, label, i + 1, d, W, H) <= 0.12; // an emoji's white bits sit on colour
    };
    for (let grew = true; grew; ) {
      grew = false;
      for (const { c, i } of row) {
        if (keep.has(i) || c.x1 < x0 - 0.6 * h || c.x0 > x1 + 0.6 * h || !letterLike(c, i)) continue;
        if (c.x0 >= x0 && c.x1 <= x1) {
          keep.add(i);
          continue;
        }
        keep.add(i);
        if (c.x0 < x0 || c.x1 > x1) grew = true;
        x0 = Math.min(x0, c.x0);
        x1 = Math.max(x1, c.x1);
      }
    }
  }
  return keep;
}

export async function textCover(photo: Blob, bg = TEXT_COVER_BG): Promise<Blob | null> {
  const bmp = await createImageBitmap(photo);
  const W = bmp.width, H = bmp.height;
  const src = document.createElement("canvas");
  src.width = W;
  src.height = H;
  const sctx = src.getContext("2d", { willReadFrequently: true })!;
  sctx.drawImage(bmp, 0, 0);
  bmp.close?.();
  const d = sctx.getImageData(0, 0, W, H).data;
  const mask = textMask(d, W, H);
  const worker = await ocrWorker();
  const bin = maskCanvas(mask, W, H);
  const { data } = await worker.recognize(bin, {}, { blocks: true, text: false });
  const kept = words(data).filter((w) => keepWord(w, mask, W));
  const ls = lines(kept).filter((l) => l.words.some(strong));
  if (!ls.length) return null;

  const { label, comps } = components(mask, W, H);
  const keep = lineBlobs(comps, label, ls, d, W, H);
  if (!keep.size) return null;

  // The writing layer: the kept blobs + a 2-px soft edge around them, pixels as they are.
  const layer = new ImageData(W, H);
  const L = layer.data;
  let bx0 = W, by0 = H, bx1 = 0, by1 = 0;
  for (const i of keep) {
    const c = comps[i];
    for (let y = Math.max(0, c.y0 - 2); y < Math.min(H, c.y1 + 2); y++)
      for (let x = Math.max(0, c.x0 - 2); x < Math.min(W, c.x1 + 2); x++) {
        const p = y * W + x;
        const o = p * 4;
        if (L[o + 3] === 255) continue;
        let a: number;
        if (label[p] === i + 1) a = 1;
        else {
          let near = false;
          for (let dy = -2; dy <= 2 && !near; dy++)
            for (let dx = -2; dx <= 2 && !near; dx++) {
              const yy = y + dy, xx = x + dx;
              if (yy >= 0 && yy < H && xx >= 0 && xx < W && label[yy * W + xx] === i + 1) near = true;
            }
          if (!near || chroma(d, o) > 70) continue;
          a = Math.min(1, Math.max(0, (luma(d, o) - 150) / 80));
          if (a <= 0) continue;
        }
        L[o] = d[o];
        L[o + 1] = d[o + 1];
        L[o + 2] = d[o + 2];
        L[o + 3] = Math.max(L[o + 3], Math.round(a * 255));
        bx0 = Math.min(bx0, x);
        by0 = Math.min(by0, y);
        bx1 = Math.max(bx1, x + 1);
        by1 = Math.max(by1, y + 1);
      }
  }
  if (bx1 <= bx0 || by1 <= by0) return null;

  const lay = document.createElement("canvas");
  lay.width = W;
  lay.height = H;
  lay.getContext("2d")!.putImageData(layer, 0, 0);

  const out = document.createElement("canvas");
  out.width = W;
  out.height = H;
  const g = out.getContext("2d")!;
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  const bw = bx1 - bx0, bh = by1 - by0;
  const scale = Math.min(1.5, (W * 0.86) / bw, (H * 0.6) / bh);
  const dw = bw * scale, dh = bh * scale;
  g.imageSmoothingQuality = "high";
  g.drawImage(lay, bx0, by0, bw, bh, (W - dw) / 2, (H - dh) / 2, dw, dh);
  return new Promise((ok, no) => out.toBlob((b) => (b ? ok(b) : no(new Error("jpeg"))), "image/jpeg", 0.92));
}
