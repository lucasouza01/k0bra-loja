/**
 * Browser-only: renumber a ranking carousel's photos.
 * ("10. Real Madrid Away" on the 3rd photo → a white box with "3. Real Madrid Away").
 *
 * 1. OCR (tesseract.js, loaded on demand) finds the words and their boxes.
 * 2. A target is a list number ("10.", "#3", "7)", or "10.Real" glued — it
 *    must carry the mark, so "Top 10 MUST" or a shirt "10" never counts) that
 *    leads a line of text.
 * 3. That whole line is covered by a white rounded box (TikTok's "background"
 *    text style) and written again in black TikTok Sans with the photo's
 *    position in the carousel as its number.
 *
 * Photos where nothing is found come back as `null` (keep the original).
 */

type Box = { x0: number; y0: number; x1: number; y1: number };
type OcrSymbol = { text: string; bbox: Box };
type OcrWord = { text: string; confidence: number; bbox: Box; symbols?: OcrSymbol[] | null };
type OcrPage = { blocks: { paragraphs: { lines: { words: OcrWord[] }[] }[] }[] | null };

export type Target = { num: Box; rest: Box | null; capH: number; label: string; words: OcrWord[] };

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
    // "10.Real" glued: "Real" is a word of the line too.
    const lineWords = restFirst && glued ? [{ text: glued[2], confidence: w.confidence, bbox: restFirst }, ...restWords] : restWords;
    targets.push({ num, rest, capH, label: [label, ...restWords.map((x) => x.text)].join(" "), words: lineWords });
  }
  return targets;
}

// ------------------------------------------------------------ pixels

const luma = (d: Uint8ClampedArray, i: number) => 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];

const FONT = "K0TikTokSans";
let fontP: Promise<void> | null = null;

/** TikTok Sans Bold (OFL, shipped in public/fonts), loaded once. */
function loadFont(): Promise<void> {
  fontP ??= (async () => {
    const faces = [
      new FontFace(FONT, "url(/fonts/tiktok-sans-latin-700-normal.woff2)", {
        weight: "700",
        unicodeRange:
          "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD",
      }),
      new FontFace(FONT, "url(/fonts/tiktok-sans-latin-ext-700-normal.woff2)", {
        weight: "700",
        unicodeRange: "U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF",
      }),
    ];
    for (const f of faces) document.fonts.add(await f.load());
  })().catch((e) => {
    fontP = null;
    throw e;
  });
  return fontP;
}

/** The text after the number, tidied: no stray marks the OCR picked up at its ends. */
export function restText(words: { text: string }[]): string {
  return words
    .map((w) => w.text)
    .join(" ")
    .replace(/^[^\p{L}\d]+/u, "")
    .replace(/[^\p{L}\d)!?]+$/u, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Where the line's letters really are, top of the capitals to the baseline: rows of the mask
 * that are full of text. Word boxes can't be trusted for this — a wall edge or a stripe
 * touching the letters stretches them (descender rows are thin, so they drop out too).
 */
function textBand(mask: Uint8Array, W: number, H: number, line: Box): { top: number; base: number } {
  const x0 = Math.max(0, Math.floor(line.x0)), x1 = Math.min(W, Math.ceil(line.x1));
  const y0 = Math.max(0, Math.floor(line.y0)), y1 = Math.min(H, Math.ceil(line.y1));
  const rows: number[] = [];
  let best = y0;
  for (let y = y0; y < y1; y++) {
    let c = 0;
    for (let x = x0; x < x1; x++) c += mask[y * W + x];
    rows.push(c);
    if (c > rows[best - y0]) best = y;
  }
  const min = rows[best - y0] * 0.3;
  let top = best, base = best;
  while (top > y0 && rows[top - 1 - y0] >= min) top--;
  while (base < y1 - 1 && rows[base + 1 - y0] >= min) base++;
  return { top, base: base + 1 };
}

/**
 * Cover the target's line with a white rounded box and write "n. text" in black
 * TikTok Sans over it, at the same size and alignment (centred lines stay centred).
 */
export function relabel(ctx: CanvasRenderingContext2D, W: number, H: number, t: Target, n: number, text: string, mask: Uint8Array, was: string) {
  const line = t.rest ? union(t.num, t.rest) : t.num;
  const { top, base } = textBand(mask, W, H, line);
  const label = text ? `${n}. ${text}` : `${n}.`;
  ctx.save();
  ctx.font = `700 100px ${FONT}`;
  const capRatio = ctx.measureText("H").actualBoundingBoxAscent / 100 || 0.72;
  let size = Math.max(8, base - top) / capRatio;
  // Same size check from the width: the old line written in this font should be as wide as it was.
  const wasW = ctx.measureText(was).width / 100;
  if (wasW > 0) {
    const byWidth = (line.x1 - line.x0) / wasW;
    if (size > byWidth * 1.25 || size < byWidth * 0.8) size = byWidth;
  }
  const cap = size * capRatio;
  const padX = cap * 0.6;
  ctx.font = `700 ${size}px ${FONT}`;
  let width = ctx.measureText(label).width;
  if (width + padX * 2 > W * 0.96) {
    size *= (W * 0.96 - padX * 2) / width;
    ctx.font = `700 ${size}px ${FONT}`;
    width = ctx.measureText(label).width;
  }
  const centred = Math.abs((line.x0 + line.x1) / 2 - W / 2) < W * 0.07;
  let tx = centred ? (line.x0 + line.x1) / 2 - width / 2 : line.x0;
  tx = Math.min(Math.max(tx, padX), W - padX - width);
  // The box hides the old line (plus its shadow) and holds the new one, on the same baseline.
  const reach = cap * 0.4;
  const bx0 = Math.max(0, Math.min(tx - padX, line.x0 - reach));
  const bx1 = Math.min(W, Math.max(tx + width + padX, line.x1 + reach));
  const by0 = Math.max(0, Math.min(base - cap * 1.5, top - reach));
  const by1 = Math.min(H, base + cap * 0.6);
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.roundRect(bx0, by0, bx1 - bx0, by1 - by0, Math.min(cap * 0.45, (by1 - by0) / 2));
  ctx.fill();
  ctx.fillStyle = "#000000";
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";
  ctx.fillText(label, centred ? (bx0 + bx1) / 2 - width / 2 : tx, (by0 + by1) / 2 + cap / 2);
  ctx.restore();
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

/**
 * Renumber one photo: its list line becomes "n. text" on a white box.
 * Returns the new JPEG + the new line(s), or null when the photo has no list number (keep the original).
 */
export async function renumberPhoto(blob: Blob, n: number): Promise<{ blob: Blob; labels: string[] } | null> {
  const bmp = await createImageBitmap(blob);
  const canvas = document.createElement("canvas");
  canvas.width = bmp.width;
  canvas.height = bmp.height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(bmp, 0, 0);
  bmp.close?.();
  const [worker] = await Promise.all([ocrWorker(), loadFont()]);
  const mask = textMask(ctx, canvas.width, canvas.height);
  const bin = maskCanvas(mask, canvas.width, canvas.height);
  const { data } = await worker.recognize(bin, {}, { blocks: true, text: false });
  const readLine = async (b: Box, whitelist: string): Promise<{ text: string; conf: number }> => {
    const m = Math.round((b.y1 - b.y0) * 0.25);
    const rect = { left: Math.max(0, b.x0 - m), top: Math.max(0, b.y0 - m), width: b.x1 - b.x0 + 2 * m, height: b.y1 - b.y0 + 2 * m };
    await worker.setParameters({ tessedit_pageseg_mode: "7", tessedit_char_whitelist: whitelist });
    try {
      const r = await worker.recognize(bin, { rectangle: rect }, { text: true, blocks: false });
      return { text: (r.data.text ?? "").trim(), conf: r.data.confidence ?? 0 };
    } finally {
      await worker.setParameters({ tessedit_pageseg_mode: "11", tessedit_char_whitelist: "" });
    }
  };
  const verify = async (b: Box) => {
    const r = await readLine(b, "0123456789#.)");
    return /\d/.test(r.text) ? r : null;
  };
  const targets = await findTargets(data, canvas.width, canvas.height, verify);
  if (!targets.length) return null;
  const labels: string[] = [];
  for (const t of targets) {
    // The text is typed again, so read the line once more as one line (better than the scattered words).
    let text = restText(t.words);
    if (t.rest) {
      const again = await readLine(t.rest, "");
      const tidy = restText([again]);
      const sparseConf = t.words.length ? t.words.reduce((s, w) => s + w.confidence, 0) / t.words.length : 0;
      if (tidy && again.conf >= 75 && again.conf >= sparseConf - 5) text = tidy;
    }
    const was = `${t.label.split(" ")[0]} ${text}`.trim(); // the old line, for the size check
    relabel(ctx, canvas.width, canvas.height, t, n, text, mask, was);
    labels.push(text ? `${n}. ${text}` : `${n}.`);
  }
  const out = await new Promise<Blob | null>((res) => canvas.toBlob((b) => res(b), "image/jpeg", 0.92));
  return out ? { blob: out, labels } : null;
}
