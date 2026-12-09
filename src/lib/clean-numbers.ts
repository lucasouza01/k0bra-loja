/**
 * Browser-only: remove the ranking number burned into a carousel photo
 * ("10. Real Madrid Away" → "Real Madrid Away").
 *
 * 1. OCR (tesseract.js, loaded on demand) finds the words and their boxes.
 * 2. A target is a number word ("10.", "#3", "7)", or "10.Real" glued) that is
 *    followed by text on the same line — a bare "10" (a shirt number) is left
 *    alone unless it has the punctuation of a list.
 * 3. Only the number is erased — its letters plus the drop shadow / outline
 *    around them (pixels the overlay darkened, found against a background
 *    estimate) — and filled in from the surrounding photo. The rest of the line
 *    keeps its original pixels and position (moving it smeared the background
 *    showing through its letters), so a centred line ends up slightly right.
 *
 * Photos where nothing is found come back as `null` (keep the original).
 */

type Box = { x0: number; y0: number; x1: number; y1: number };
type OcrSymbol = { text: string; bbox: Box };
type OcrWord = { text: string; confidence: number; bbox: Box; symbols?: OcrSymbol[] | null };
type OcrPage = { blocks: { paragraphs: { lines: { words: OcrWord[] }[] }[] }[] | null };

export type Target = { num: Box; rest: Box | null; capH: number; label: string };

// List numbers never start with 0 ("0 AIS" was a logo).
const NUM_ONLY = /^#?[1-9]\d{0,2}[.,;):º°]*$/;
const NUM_GLUED = /^(#?[1-9]\d{0,2}[.,;):][.,;):\-–—]*)(\p{L}.*)$/u; // "4.-Inter": a shadow read as "-"
const PUNCT = /^[.,:;)\]'"`’|]+$/;
/** What a shadowed "2." can come out as: a short, unsure read of digits/punctuation. */
const UNSURE_NUM = /^[#\d.,:;)|'"!lIoO]{1,4}$/;
const LIST_MARK = /[.,;):]$|^#/;
const LETTER = /\p{L}/u;

const union = (a: Box, b: Box): Box => ({ x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1) });
const unionAll = (bs: Box[]): Box | null => (bs.length ? bs.reduce(union) : null);

/** Brackets/bars at a word's edge are usually a background edge read as text ("2016]"): trim them off the box. */
function trimmed(w: OcrWord): OcrWord {
  const syms = w.symbols ?? [];
  if (syms.length < 2 || syms.length !== [...w.text].length) return w;
  const keep = syms.filter((s, i) => !(/^[\][|{}()<>~_]$/.test(s.text) && (i === 0 || i === syms.length - 1)));
  const box = unionAll(keep.map((s) => s.bbox));
  return box && keep.length < syms.length ? { ...w, text: keep.map((s) => s.text).join(""), bbox: box } : w;
}

/** The number's "." read as part of the next word (".Portugal"): the word's box starts at its first letter. */
function trimLead(w: OcrWord): OcrWord {
  const syms = w.symbols ?? [];
  const i = syms.findIndex((x) => /[\p{L}\d]/u.test(x.text));
  if (i <= 0) return w;
  const box = unionAll(syms.slice(i).map((x) => x.bbox));
  return box ? { ...w, bbox: box } : w;
}

function allWords(page: OcrPage): OcrWord[] {
  const out: OcrWord[] = [];
  for (const b of page.blocks ?? [])
    for (const p of b.paragraphs) for (const l of p.lines) for (const w of l.words) if (w.text.trim() && !/^[\][|{}<>~_]+$/.test(w.text.trim())) out.push(trimmed(w));
  return out;
}

/** The words that continue a line to the right of `from` (own grouping: tesseract's sparse mode splits lines). */
function lineAfter(from: Box, words: OcrWord[], capH: number): OcrWord[] {
  const mid = (from.y0 + from.y1) / 2;
  const sameRow = words
    .filter((w) => {
      const c = (w.bbox.y0 + w.bbox.y1) / 2;
      const h = w.bbox.y1 - w.bbox.y0;
      return w.bbox.x0 >= from.x1 - capH * 0.2 && Math.abs(c - mid) < capH * 0.6 && h < capH * 2.2 && h > capH * 0.4;
    })
    .sort((a, b) => a.bbox.x0 - b.bbox.x0);
  const out: OcrWord[] = [];
  let edge = from.x1;
  for (const w of sameRow) {
    if (w.bbox.x0 - edge > capH * 1.6) break; // a gap: not the same line any more
    out.push(w);
    edge = Math.max(edge, w.bbox.x1);
  }
  return out;
}

/** True when another word sits just left of `b` on the same row ("Top 10 MUST": the 10 doesn't lead the line). */
function hasWordBefore(b: Box, words: OcrWord[], capH: number, self: OcrWord): boolean {
  const mid = (b.y0 + b.y1) / 2;
  return words.some((w) => {
    if (w === self) return false;
    const c = (w.bbox.y0 + w.bbox.y1) / 2;
    const h = w.bbox.y1 - w.bbox.y0;
    return (
      w.confidence >= 60 && // background specks read as letters don't count
      h > capH * 0.4 &&
      Math.abs(c - mid) < capH * 0.6 &&
      w.bbox.x1 <= b.x0 + capH * 0.2 &&
      b.x0 - w.bbox.x1 < capH * 1.6 &&
      /[\p{L}\d]/u.test(w.text)
    );
  });
}

/** A real word: confident and at least 2 letters (not a logo read as "AIS"). */
const isText = (w: OcrWord) => w.confidence >= 70 && (w.text.match(/\p{L}/gu)?.length ?? 0) >= 2;

/**
 * Find "N." list numbers that lead a line of text. `verify(box)` re-reads a
 * suspicious box with a digits-only OCR (a thin "1." often comes out as ".").
 */
export async function findTargets(page: OcrPage, W: number, H: number, verify: (b: Box) => Promise<{ text: string; conf: number } | null>): Promise<Target[]> {
  const words = allWords(page);
  const targets: Target[] = [];
  for (const w of words) {
    const t = w.text.trim();
    let num: Box | null = null;
    let label = t;
    let restWords: OcrWord[] = [];
    let restFirst: Box | null = null;
    let capH = w.bbox.y1 - w.bbox.y0;
    const glued = NUM_GLUED.exec(t);
    if (NUM_ONLY.test(t) && w.confidence >= 60) {
      num = w.bbox;
      const after = lineAfter(num, words, capH).filter((x) => x !== w);
      const i = after.findIndex((x) => LETTER.test(x.text));
      // "Top 10 MUST…" with "Top" missed: a number without its "." / ")" / "#" is never removed.
      const marked = LIST_MARK.test(t) || (i > 0 && PUNCT.test(after[0].text));
      if (!marked) continue;
      if (i >= 0 && isText(after[i])) restWords = after.slice(i);
      else if (w.confidence < 80) continue; // a lone "10." with no text after it
    } else if (glued && (w.symbols?.length ?? 0) === [...t].length && w.confidence >= 60) {
      const syms = w.symbols!;
      const k = [...glued[1]].length;
      num = unionAll(syms.slice(0, k).map((s) => s.bbox));
      restFirst = unionAll(syms.slice(k).map((s) => s.bbox));
      if (!num || !restFirst) continue;
      capH = num.y1 - num.y0;
      restWords = lineAfter(w.bbox, words, capH).filter((x) => x !== w);
      label = `${glued[1]} ${glued[2]}`;
    } else if (PUNCT.test(t) || (w.confidence < 60 && UNSURE_NUM.test(t))) {
      // A digit tesseract only saw as punctuation, or read unsure: check the box with digits-only OCR.
      const after = lineAfter(w.bbox, words, capH).filter((x) => x !== w);
      if (!after.length || !isText(after[0])) continue;
      const next = after[0].bbox;
      const nextH = next.y1 - next.y0;
      let box = w.bbox;
      // A box stretched by a shadow: the number has the same height as the text it leads.
      if (capH > nextH * 1.3) {
        box = { ...box, y0: next.y0, y1: next.y1 };
        capH = nextH;
      }
      if (capH < nextH * 0.55 || box.x1 - box.x0 > capH * 2.4) continue;
      const v = await verify(box);
      const read = v?.text ?? "";
      if (!NUM_ONLY.test(read) || !LIST_MARK.test(read)) continue;
      // Sure enough, or a weaker re-read that agrees with the digits the first pass already saw ("2:" → "2.").
      const digits = (x: string) => x.replace(/\D/g, "");
      if (!(v!.conf >= 60 || (v!.conf >= 30 && digits(t) !== "" && digits(t) === digits(read)))) continue;
      num = box;
      label = read;
      restWords = after;
    } else continue;

    if (hasWordBefore(num, words, capH, w)) continue;
    if (capH < H * 0.012 || capH > H * 0.15 || num.x1 - num.x0 > W * 0.4) continue;
    if (targets.some((o) => Math.abs(o.num.x0 - num!.x0) < 4 && Math.abs(o.num.y0 - num!.y0) < 4)) continue;
    const rest = unionAll([...(restFirst ? [restFirst] : []), ...restWords.map((x) => trimLead(x).bbox)]);
    // "10" + "." read as separate bits: the number's box runs up to the first word of the text.
    if (rest) num = { ...num, x1: Math.max(num.x1, rest.x0 - capH * 0.12) };
    else num = { ...num, x1: num.x1 + capH * 0.35 };
    targets.push({ num, rest, capH, label: [label, ...restWords.map((x) => x.text)].join(" ") });
  }
  return targets;
}

// ------------------------------------------------------------ pixels

const luma = (d: Uint8ClampedArray, i: number) => 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];

function dilate(mask: Uint8Array, w: number, h: number, r: number): Uint8Array {
  let cur = mask;
  for (let k = 0; k < r; k++) {
    const next = new Uint8Array(cur);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (cur[y * w + x]) continue;
        if ((x > 0 && cur[y * w + x - 1]) || (x < w - 1 && cur[y * w + x + 1]) || (y > 0 && cur[(y - 1) * w + x]) || (y < h - 1 && cur[(y + 1) * w + x]))
          next[y * w + x] = 1;
      }
    }
    cur = next;
  }
  return cur;
}

/** Remove tiny isolated bits (background specks picked up as "text"). */
function dropSpecks(m: Uint8Array, w: number, h: number, minArea: number) {
  const seen = new Uint8Array(w * h);
  const stack: number[] = [];
  for (let s0 = 0; s0 < w * h; s0++) {
    if (!m[s0] || seen[s0]) continue;
    const comp: number[] = [];
    stack.push(s0);
    seen[s0] = 1;
    while (stack.length) {
      const p = stack.pop()!;
      comp.push(p);
      const x = p % w, y = (p - x) / w;
      for (const q of [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, y > 0 ? p - w : -1, y < h - 1 ? p + w : -1]) {
        if (q >= 0 && m[q] && !seen[q]) {
          seen[q] = 1;
          stack.push(q);
        }
      }
    }
    if (comp.length < minArea) for (const p of comp) m[p] = 0;
  }
}

/** Fill masked pixels from the outside in (onion peel), then smooth them a little. */
function inpaint(d: Uint8ClampedArray, w: number, h: number, mask: Uint8Array, passes = 8) {
  const hole = new Uint8Array(mask);
  const N = [
    [-1, 0, 1],
    [1, 0, 1],
    [0, -1, 1],
    [0, 1, 1],
    [-1, -1, 0.7],
    [1, -1, 0.7],
    [-1, 1, 0.7],
    [1, 1, 0.7],
  ];
  for (let guard = 0; guard < w + h; guard++) {
    const fill: [number, number, number, number][] = [];
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const p = y * w + x;
        if (!hole[p]) continue;
        let r = 0, g = 0, b = 0, s = 0;
        for (const [dx, dy, wt] of N) {
          const xx = x + dx, yy = y + dy;
          if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
          const q = yy * w + xx;
          if (hole[q]) continue;
          r += d[q * 4] * wt;
          g += d[q * 4 + 1] * wt;
          b += d[q * 4 + 2] * wt;
          s += wt;
        }
        if (s > 0) fill.push([p, r / s, g / s, b / s]);
      }
    }
    if (!fill.length) break;
    for (const [p, r, g, b] of fill) {
      d[p * 4] = r;
      d[p * 4 + 1] = g;
      d[p * 4 + 2] = b;
      hole[p] = 0;
    }
  }
  for (let pass = 0; pass < passes; pass++) {
    const src = new Uint8ClampedArray(d);
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const p = y * w + x;
        if (!mask[p]) continue;
        for (let c = 0; c < 3; c++) {
          let s = 0;
          for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) s += src[((y + dy) * w + x + dx) * 4 + c];
          d[p * 4 + c] = s / 9;
        }
      }
    }
  }
}

/** Erase one target's number (and its shadow) from the canvas; the rest of the line is left untouched. */
export function applyTarget(ctx: CanvasRenderingContext2D, W: number, H: number, t: Target, mask: Uint8Array) {
  const capH = t.capH;
  const line = t.rest ? union(t.num, t.rest) : t.num;
  const reach = Math.max(3, Math.ceil(capH * 0.5)); // how far a drop shadow / outline spreads around the letters
  const pad = reach + Math.ceil(capH * 0.3);
  const rx0 = Math.max(0, Math.floor(line.x0 - pad));
  const ry0 = Math.max(0, Math.floor(line.y0 - pad));
  const rx1 = Math.min(W, Math.ceil(line.x1 + pad));
  const ry1 = Math.min(H, Math.ceil(line.y1 + pad));
  const w = rx1 - rx0;
  const h = ry1 - ry0;
  if (w < 4 || h < 4) return;
  const img = ctx.getImageData(rx0, ry0, w, h);
  const d = img.data;
  const orig = new Uint8ClampedArray(d);
  const n = w * h;

  // Text pixels (see textMask) inside the (slightly padded) word boxes = the letters.
  const inner = Math.ceil(capH * 0.08);
  const boxes = [t.num, ...(t.rest ? [t.rest] : [])];
  const text = new Uint8Array(n);
  for (const b of boxes) {
    for (let y = Math.max(0, b.y0 - inner - ry0); y < Math.min(h, b.y1 + inner - ry0); y++)
      for (let x = Math.max(0, b.x0 - inner - rx0); x < Math.min(w, b.x1 + inner - rx0); x++) if (mask[(y + ry0) * W + x + rx0]) text[y * w + x] = 1;
  }
  dropSpecks(text, w, h, Math.max(6, capH * capH * 0.004)); // small enough to keep a "." (capH can be inflated by a shadow)

  // The background without the overlay: the zone around the letters filled in from outside it.
  const zone = dilate(text, w, h, reach);
  const bg = new Uint8ClampedArray(orig);
  inpaint(bg, w, h, zone, Math.max(8, reach * 2));
  const thr = 16;

  // Overlay = the letters + what they darkened around them (shadow, outline) + their bright anti-aliased edge,
  // kept only where it touches the letters (dark hair or a shirt nearby stays put).
  const near = dilate(text, w, h, Math.max(2, Math.ceil(capH * 0.08)));
  const close = dilate(near, w, h, Math.max(1, Math.ceil(capH * 0.22))); // a shadow is strongest close to the letters
  const cand = new Uint8Array(n);
  for (let p = 0; p < n; p++) {
    if (text[p]) cand[p] = 1;
    else if (zone[p]) {
      const dl = luma(orig, p * 4) - luma(bg, p * 4);
      // Further out only a clearly dark pixel counts (a busy background differs from the fill everywhere).
      // A black outline on a dark photo is no darker than the fill, but it is dark: it goes too.
      if ((close[p] && (dl < -thr || luma(orig, p * 4) < 100)) || dl < -thr * 2.5 || (near[p] && dl > thr)) cand[p] = 1;
    }
  }
  // Each overlay pixel belongs to the number (1) or to the rest of the line (2): the nearest letter decides.
  const x0 = t.rest ? Math.max(0, Math.ceil(t.num.x1 - rx0)) : w; // never carry the number's "." along
  const owner = new Uint8Array(n);
  let queue: number[] = [];
  for (let p = 0; p < n; p++) {
    if (!text[p]) continue;
    owner[p] = p % w < x0 ? 1 : 2;
    queue.push(p);
  }
  while (queue.length) {
    const next: number[] = [];
    for (const p of queue) {
      const x = p % w;
      for (const q of [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, p >= w ? p - w : -1, p + w < n ? p + w : -1]) {
        if (q < 0 || !cand[q] || owner[q]) continue;
        owner[q] = owner[p];
        next.push(q);
      }
    }
    queue = next;
  }
  const numPart = new Uint8Array(n);
  const restPart = new Uint8Array(n);
  for (let p = 0; p < n; p++) {
    if (owner[p] === 1) numPart[p] = 1;
    if (owner[p] === 2) restPart[p] = 1;
  }

  // Erase only the number (+ its shadow/outline). The rest of the line stays exactly as it was: moving it
  // would expose background between and around its letters that can only be guessed (smudges).
  const restKeep = dilate(restPart, w, h, 1);
  const numErase = dilate(numPart, w, h, 1);
  // Other overlay text nearby (the next line, the rest's letters) must not bleed into the fill either.
  const otherText = new Uint8Array(n);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (mask[(y + ry0) * W + x + rx0]) otherText[y * w + x] = 1;
  const otherKeep = dilate(otherText, w, h, 2);
  const hole = new Uint8Array(n);
  for (let p = 0; p < n; p++) if ((numErase[p] && !restPart[p]) || restKeep[p] || otherKeep[p]) hole[p] = 1;
  const fill = new Uint8ClampedArray(orig);
  inpaint(fill, w, h, hole, 12); // the rest's letters are part of the hole, so they never bleed into the fill
  for (let p = 0; p < n; p++) {
    if (!numErase[p] || restPart[p]) continue;
    d[p * 4] = fill[p * 4];
    d[p * 4 + 1] = fill[p * 4 + 1];
    d[p * 4 + 2] = fill[p * 4 + 2];
  }
  ctx.putImageData(img, rx0, ry0);
}

/**
 * Overlay-text pixels: bright, colourless and clearly brighter than their
 * surroundings (local mean) — so white letters on a cream wall still count,
 * while a white wall or shirt does not.
 */
export function textMask(src: CanvasRenderingContext2D, W: number, H: number): Uint8Array {
  const d = src.getImageData(0, 0, W, H).data;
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
      if (L[p] < 185) continue;
      const i = p * 4;
      if (Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]) > 50) continue;
      const x0 = Math.max(0, x - R), x1 = Math.min(W, x + R + 1);
      const sum = I[y1 * (W + 1) + x1] - I[y0 * (W + 1) + x1] - I[y1 * (W + 1) + x0] + I[y0 * (W + 1) + x0];
      if (L[p] - sum / ((x1 - x0) * (y1 - y0)) >= 22) m[p] = 1;
    }
  }
  return m;
}

/** Black-on-white picture of the mask: tesseract reads overlay text much better from it. */
export function maskCanvas(mask: Uint8Array, W: number, H: number): HTMLCanvasElement {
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

// ------------------------------------------------------------ OCR

type Worker = {
  recognize: (img: HTMLCanvasElement, o?: object, out?: object) => Promise<{ data: OcrPage & { text?: string; confidence?: number } }>;
  setParameters: (p: Record<string, string>) => Promise<unknown>;
  terminate: () => Promise<unknown>;
};
let workerP: Promise<Worker> | null = null;

/** One OCR worker for the page (≈ 10 MB of language data, downloaded once and cached by the browser). */
export function ocrWorker(): Promise<Worker> {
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

/** Returns the cleaned JPEG + what was removed, or null when the photo has no list number (keep the original). */
export async function cleanNumbers(blob: Blob): Promise<{ blob: Blob; labels: string[] } | null> {
  const bmp = await createImageBitmap(blob);
  const canvas = document.createElement("canvas");
  canvas.width = bmp.width;
  canvas.height = bmp.height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(bmp, 0, 0);
  bmp.close?.();
  const worker = await ocrWorker();
  const mask = textMask(ctx, canvas.width, canvas.height);
  const bin = maskCanvas(mask, canvas.width, canvas.height);
  const { data } = await worker.recognize(bin, {}, { blocks: true, text: false });
  const verify = async (b: Box): Promise<{ text: string; conf: number } | null> => {
    const m = Math.round((b.y1 - b.y0) * 0.25);
    const rect = { left: Math.max(0, b.x0 - m), top: Math.max(0, b.y0 - m), width: b.x1 - b.x0 + 2 * m, height: b.y1 - b.y0 + 2 * m };
    await worker.setParameters({ tessedit_pageseg_mode: "7", tessedit_char_whitelist: "0123456789#.)" });
    try {
      const r = await worker.recognize(bin, { rectangle: rect }, { text: true, blocks: false });
      const txt = (r.data.text ?? "").trim();
      return /\d/.test(txt) ? { text: txt, conf: r.data.confidence ?? 0 } : null;
    } finally {
      await worker.setParameters({ tessedit_pageseg_mode: "11", tessedit_char_whitelist: "" });
    }
  };
  const targets = await findTargets(data, canvas.width, canvas.height, verify);
  if (!targets.length) return null;
  for (const t of targets) applyTarget(ctx, canvas.width, canvas.height, t, mask);
  const out = await new Promise<Blob | null>((res) => canvas.toBlob((b) => res(b), "image/jpeg", 0.92));
  return out ? { blob: out, labels: targets.map((t) => t.label) } : null;
}
