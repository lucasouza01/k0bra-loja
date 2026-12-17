/**
 * Image metadata and JPEG transcoding for both runtimes:
 * - Node (Vercel, Cloud Run, local dev): `sharp`, loaded lazily so the
 *   Cloudflare Workers bundle never statically imports it.
 * - Cloudflare Workers: `@jsquash/*` codecs; their WASM modules are imported
 *   (precompiled) by `worker.ts`. Only decoders + JPEG encoder + resize are
 *   included; the WebP encoder is not needed.
 */
import { probeImage, type ImageFormat, type ImageMeta } from "./image-probe";

export { probeImage };
export type { ImageFormat, ImageMeta };

export type ImageBytes = Uint8Array | ArrayBuffer;

export type JpegResize = {
  width?: number;
  height?: number;
  fit?: "inside" | "cover" | "fill";
  withoutEnlargement?: boolean;
  focus?: "center" | "attention";
};

export type JpegOptions = {
  resize?: JpegResize;
  quality?: number;
  flatten?: boolean;
};

type Raster = {
  data: Uint8ClampedArray;
  width: number;
  height: number;
};

type ImageDataLike = {
  data: Uint8ClampedArray | Uint8Array;
  width: number;
  height: number;
};

type JsquashDecode = (data: ArrayBuffer, options?: Record<string, unknown>) => Promise<ImageDataLike>;
type JsquashEncode = (data: ImageDataLike, options?: Record<string, unknown>) => Promise<ArrayBuffer>;
type JsquashResize = (data: ImageDataLike, options: { width: number; height: number }) => Promise<ImageDataLike>;

export function isWorkerRuntime(): boolean {
  return typeof (globalThis as unknown as Record<symbol, unknown>)[Symbol.for("__cloudflare-context__")] !== "undefined";
}

function toBytes(input: ImageBytes): Uint8Array {
  return input instanceof Uint8Array ? input : new Uint8Array(input);
}

function toU8(buf: Uint8Array): Uint8Array {
  return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
}

function clampInt(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, Math.round(n)));
}

/* -------------------------------------------------------------------------- */
/*                                   Node                                     */
/* -------------------------------------------------------------------------- */

type SharpFactory = typeof import("sharp").default;

let sharpPromise: Promise<SharpFactory> | null = null;

function loadSharp(): Promise<SharpFactory> {
  sharpPromise ??= (async () => {
    const { createRequire } = await import("node:module");
    const require = createRequire(`${process.cwd()}/package.json`);
    // Dynamic specifier: the bundler must not bundle/trace sharp for Workers.
    const name: string = process.env.SHARP_MODULE || "sharp";
    return require(name) as SharpFactory;
  })();
  return sharpPromise;
}

function normalizeFormat(format?: string): ImageFormat {
  if (format === "jpeg" || format === "jpg") return "jpeg";
  if (format === "png" || format === "webp" || format === "gif" || format === "svg") return format;
  return "unknown";
}

async function nodeMeta(bytes: Uint8Array): Promise<ImageMeta> {
  const sharp = await loadSharp();
  const meta = await sharp(Buffer.from(bytes)).metadata();
  return {
    width: meta.width ?? 0,
    height: meta.height ?? 0,
    orientation: meta.orientation,
    format: normalizeFormat(meta.format),
  };
}

async function nodeTranscodeJpeg(bytes: Uint8Array, opts: JpegOptions): Promise<Uint8Array> {
  const sharp = await loadSharp();
  let img = sharp(Buffer.from(bytes)).rotate();
  const rule = opts.resize;
  if (rule) {
    if (rule.fit === "cover" && rule.width && rule.height) {
      img = img.resize(rule.width, rule.height, {
        fit: "cover",
        position: rule.focus === "attention" ? "attention" : "centre",
      });
    } else {
      img = img.resize({
        width: rule.width,
        height: rule.height,
        fit: rule.fit === "fill" ? "fill" : "inside",
        withoutEnlargement: Boolean(rule.withoutEnlargement),
      });
    }
  }
  if (opts.flatten !== false) img = img.flatten({ background: "#ffffff" });
  const buf = await img.jpeg({ quality: opts.quality ?? 85, mozjpeg: true }).toBuffer();
  return toU8(buf);
}

async function nodeSquareJpeg(bytes: Uint8Array, size: number): Promise<Uint8Array> {
  const sharp = await loadSharp();
  const rotated = await sharp(Buffer.from(bytes))
    .rotate()
    .flatten({ background: "#ffffff" })
    .toBuffer();
  const meta = await sharp(rotated).metadata();
  const w = meta.width ?? size;
  const h = meta.height ?? size;
  const short = Math.min(w, h);
  const jpeg = (img: ReturnType<SharpFactory>) => img.jpeg({ quality: 90, mozjpeg: true }).toBuffer();
  if (Math.max(w, h) / short < 1.2) {
    const out = await jpeg(sharp(rotated).resize(size, size, { fit: "cover", position: "attention" }));
    return toU8(out);
  }
  const long = Math.round(short * 1.25);
  const scale = size / long;
  const fw = Math.round((w > h ? long : short) * scale);
  const fh = Math.round((h > w ? long : short) * scale);
  const fg = await sharp(rotated)
    .resize(fw, fh, { fit: "cover", position: "attention" })
    .toBuffer();
  const bg = await sharp(rotated)
    .resize(size, size, { fit: "cover" })
    .blur(40)
    .modulate({ brightness: 0.6 })
    .toBuffer();
  const out = await jpeg(
    sharp(bg).composite([
      { input: fg, left: Math.round((size - fw) / 2), top: Math.round((size - fh) / 2) },
    ]),
  );
  return toU8(out);
}

/* -------------------------------------------------------------------------- */
/*                              Cloudflare Workers                            */
/* -------------------------------------------------------------------------- */

type WasmKey = "jpegDec" | "jpegEnc" | "png" | "webpDec" | "resize";

/**
 * Workers refuse to compile WebAssembly from bytes at run time ("Wasm code
 * generation disallowed by embedder"), so the codecs are imported as
 * precompiled modules by the Worker entry (`worker.ts`) and handed over on a
 * global before any request runs.
 */
const WASM_GLOBAL = "__K0BRA_IMAGE_WASM";

function wasmModule(key: WasmKey): Promise<WebAssembly.Module> {
  const mods = (globalThis as Record<string, unknown>)[WASM_GLOBAL] as
    | Partial<Record<WasmKey, WebAssembly.Module>>
    | undefined;
  const mod = mods?.[key];
  return mod ? Promise.resolve(mod) : Promise.reject(new Error(`image codec ${key} not loaded`));
}

function ensureGlobals(): void {
  const g = globalThis as unknown as Record<string, unknown>;
  if (!g.ImageData) {
    g.ImageData = class ImageData {
      data: Uint8ClampedArray;
      width: number;
      height: number;
      constructor(data: Uint8ClampedArray, width: number, height: number) {
        this.data = data;
        this.width = width;
        this.height = height;
      }
    };
  }
  if (!g.self) g.self = g;
}

let jpegDecodeInit: Promise<JsquashDecode> | null = null;
function jpegDecoder(): Promise<JsquashDecode> {
  jpegDecodeInit ??= (async () => {
    const [mod, wasm] = await Promise.all([import("@jsquash/jpeg/decode.js"), wasmModule("jpegDec")]);
    await (mod.init as (m: WebAssembly.Module) => unknown)(wasm);
    return mod.default as unknown as JsquashDecode;
  })();
  return jpegDecodeInit;
}

let jpegEncodeInit: Promise<JsquashEncode> | null = null;
function jpegEncoder(): Promise<JsquashEncode> {
  jpegEncodeInit ??= (async () => {
    const [mod, wasm] = await Promise.all([import("@jsquash/jpeg/encode.js"), wasmModule("jpegEnc")]);
    await (mod.init as (m: WebAssembly.Module) => unknown)(wasm);
    return mod.default as unknown as JsquashEncode;
  })();
  return jpegEncodeInit;
}

let pngDecodeInit: Promise<JsquashDecode> | null = null;
function pngDecoder(): Promise<JsquashDecode> {
  pngDecodeInit ??= (async () => {
    const [mod, wasm] = await Promise.all([import("@jsquash/png/decode.js"), wasmModule("png")]);
    await (mod.init as (m: WebAssembly.Module) => unknown)(wasm);
    return mod.default as unknown as JsquashDecode;
  })();
  return pngDecodeInit;
}

let webpDecodeInit: Promise<JsquashDecode> | null = null;
function webpDecoder(): Promise<JsquashDecode> {
  webpDecodeInit ??= (async () => {
    const [mod, wasm] = await Promise.all([import("@jsquash/webp/decode.js"), wasmModule("webpDec")]);
    await (mod.init as (m: WebAssembly.Module) => unknown)(wasm);
    return mod.default as unknown as JsquashDecode;
  })();
  return webpDecodeInit;
}

let resizeInit: Promise<JsquashResize> | null = null;
function resizer(): Promise<JsquashResize> {
  resizeInit ??= (async () => {
    const [mod, wasm] = await Promise.all([import("@jsquash/resize"), wasmModule("resize")]);
    (mod.initResize as (m: WebAssembly.Module) => unknown)(wasm);
    return mod.default as unknown as JsquashResize;
  })();
  return resizeInit;
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  if (
    bytes.byteOffset === 0 &&
    bytes.byteLength === bytes.buffer.byteLength &&
    bytes.buffer instanceof ArrayBuffer
  ) {
    return bytes.buffer;
  }
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

async function decodeWorker(bytes: Uint8Array, format: ImageFormat): Promise<Raster> {
  ensureGlobals();
  const buf = toArrayBuffer(bytes);
  let data: ImageDataLike;
  if (format === "jpeg") {
    data = await (await jpegDecoder())(buf, { preserveOrientation: true });
  } else if (format === "png") {
    data = await (await pngDecoder())(buf);
  } else if (format === "webp") {
    data = await (await webpDecoder())(buf);
  } else {
    throw new Error(`Unsupported image format for transcode: ${format}`);
  }
  const out = new Uint8ClampedArray(data.data.length);
  out.set(data.data);
  return { data: out, width: data.width, height: data.height };
}

function flattenWhite(img: Raster): Raster {
  const src = img.data;
  const out = new Uint8ClampedArray(src.length);
  for (let i = 0; i < src.length; i += 4) {
    const a = src[i + 3] / 255;
    const white = 255 * (1 - a);
    out[i] = src[i] * a + white;
    out[i + 1] = src[i + 1] * a + white;
    out[i + 2] = src[i + 2] * a + white;
    out[i + 3] = 255;
  }
  return { data: out, width: img.width, height: img.height };
}

function cropRaster(img: Raster, x: number, y: number, w: number, h: number): Raster {
  if (x === 0 && y === 0 && w === img.width && h === img.height) return img;
  const out = new Uint8ClampedArray(w * h * 4);
  for (let row = 0; row < h; row++) {
    const start = ((y + row) * img.width + x) * 4;
    out.set(img.data.subarray(start, start + w * 4), row * w * 4);
  }
  return { data: out, width: w, height: h };
}

async function resizeRaster(img: Raster, width: number, height: number): Promise<Raster> {
  const w = Math.max(1, Math.round(width));
  const h = Math.max(1, Math.round(height));
  if (w === img.width && h === img.height) return img;
  ensureGlobals();
  const resize = await resizer();
  const out = await resize(img, { width: w, height: h });
  return { data: new Uint8ClampedArray(out.data), width: out.width, height: out.height };
}

function findFocusPoint(img: Raster): { x: number; y: number } {
  const gw = Math.min(32, img.width);
  const gh = Math.max(1, Math.round((gw * img.height) / img.width));
  const lum = new Float32Array(gw * gh);
  for (let gy = 0; gy < gh; gy++) {
    for (let gx = 0; gx < gw; gx++) {
      const px = Math.min(img.width - 1, Math.floor(((gx + 0.5) * img.width) / gw));
      const py = Math.min(img.height - 1, Math.floor(((gy + 0.5) * img.height) / gh));
      const i = (py * img.width + px) * 4;
      lum[gy * gw + gx] = 0.299 * img.data[i] + 0.587 * img.data[i + 1] + 0.114 * img.data[i + 2];
    }
  }
  let total = 0;
  let sx = 0;
  let sy = 0;
  for (let gy = 0; gy < gh; gy++) {
    for (let gx = 0; gx < gw; gx++) {
      const c = lum[gy * gw + gx];
      let e = 1;
      if (gx + 1 < gw) e += Math.abs(c - lum[gy * gw + gx + 1]);
      if (gy + 1 < gh) e += Math.abs(c - lum[(gy + 1) * gw + gx]);
      const weight = e * e;
      sx += ((gx + 0.5) / gw) * weight;
      sy += ((gy + 0.5) / gh) * weight;
      total += weight;
    }
  }
  if (!total) return { x: 0.5, y: 0.5 };
  return { x: Math.min(1, Math.max(0, sx / total)), y: Math.min(1, Math.max(0, sy / total)) };
}

function coverCrop(
  srcW: number,
  srcH: number,
  aspect: number,
  focus: { x: number; y: number } | "center",
): { x: number; y: number; w: number; h: number } {
  let cw: number;
  let ch: number;
  if (srcW / srcH > aspect) {
    ch = srcH;
    cw = Math.round(srcH * aspect);
  } else {
    cw = srcW;
    ch = Math.round(srcW / aspect);
  }
  cw = clampInt(cw, 1, srcW);
  ch = clampInt(ch, 1, srcH);
  let x: number;
  let y: number;
  if (focus === "center") {
    x = Math.round((srcW - cw) / 2);
    y = Math.round((srcH - ch) / 2);
  } else {
    x = Math.round(focus.x * srcW - cw / 2);
    y = Math.round(focus.y * srcH - ch / 2);
  }
  return {
    x: clampInt(x, 0, srcW - cw),
    y: clampInt(y, 0, srcH - ch),
    w: cw,
    h: ch,
  };
}

async function coverResize(
  img: Raster,
  width: number,
  height: number,
  focus: { x: number; y: number } | "center",
): Promise<Raster> {
  const rect = coverCrop(img.width, img.height, width / height, focus);
  const cropped = cropRaster(img, rect.x, rect.y, rect.w, rect.h);
  return resizeRaster(cropped, width, height);
}

function computeInside(
  srcW: number,
  srcH: number,
  rule: JpegResize,
): { width: number; height: number } {
  let scale: number;
  if (rule.width && rule.height) scale = Math.min(rule.width / srcW, rule.height / srcH);
  else if (rule.width) scale = rule.width / srcW;
  else if (rule.height) scale = rule.height / srcH;
  else return { width: srcW, height: srcH };
  if (rule.withoutEnlargement && scale > 1) scale = 1;
  return {
    width: Math.max(1, Math.round(srcW * scale)),
    height: Math.max(1, Math.round(srcH * scale)),
  };
}

async function applyResize(img: Raster, rule: JpegResize): Promise<Raster> {
  if (rule.fit === "cover") {
    if (!rule.width || !rule.height) throw new Error("cover resize requires width and height");
    const focus = rule.focus === "attention" ? findFocusPoint(img) : "center";
    return coverResize(img, rule.width, rule.height, focus);
  }
  if (rule.fit === "fill" && rule.width && rule.height) {
    return resizeRaster(img, rule.width, rule.height);
  }
  const { width, height } = computeInside(img.width, img.height, rule);
  return resizeRaster(img, width, height);
}

function darken(img: Raster, factor: number): void {
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    d[i] = d[i] * factor;
    d[i + 1] = d[i + 1] * factor;
    d[i + 2] = d[i + 2] * factor;
    d[i + 3] = 255;
  }
}

function compositeOver(bg: Raster, fg: Raster, left: number, top: number): void {
  for (let y = 0; y < fg.height; y++) {
    const by = top + y;
    if (by < 0 || by >= bg.height) continue;
    for (let x = 0; x < fg.width; x++) {
      const bx = left + x;
      if (bx < 0 || bx >= bg.width) continue;
      const s = (y * fg.width + x) * 4;
      const d = (by * bg.width + bx) * 4;
      bg.data[d] = fg.data[s];
      bg.data[d + 1] = fg.data[s + 1];
      bg.data[d + 2] = fg.data[s + 2];
      bg.data[d + 3] = 255;
    }
  }
}

async function encodeWorkerJpeg(img: Raster, quality: number): Promise<Uint8Array> {
  ensureGlobals();
  const encode = await jpegEncoder();
  const ab = await encode(img, { quality });
  return new Uint8Array(ab);
}

async function workerMeta(bytes: Uint8Array): Promise<ImageMeta> {
  const meta = probeImage(bytes);
  if (meta.format === "unknown" || meta.width <= 0 || meta.height <= 0) {
    throw new Error("Unsupported or invalid image");
  }
  return meta;
}

async function workerTranscodeJpeg(bytes: Uint8Array, opts: JpegOptions): Promise<Uint8Array> {
  const meta = probeImage(bytes);
  let img = await decodeWorker(bytes, meta.format);
  if (opts.resize) img = await applyResize(img, opts.resize);
  if (opts.flatten !== false) img = flattenWhite(img);
  return encodeWorkerJpeg(img, opts.quality ?? 85);
}

async function workerSquareJpeg(bytes: Uint8Array, size: number): Promise<Uint8Array> {
  const meta = probeImage(bytes);
  const decoded = await decodeWorker(bytes, meta.format);
  const src = flattenWhite(decoded);
  const w = src.width;
  const h = src.height;
  const short = Math.min(w, h);
  if (Math.max(w, h) / short < 1.2) {
    const focus = findFocusPoint(src);
    const square = await coverResize(src, size, size, focus);
    return encodeWorkerJpeg(square, 90);
  }
  const long = Math.round(short * 1.25);
  const scale = size / long;
  const fw = Math.round((w > h ? long : short) * scale);
  const fh = Math.round((h > w ? long : short) * scale);
  const focus = findFocusPoint(src);
  const fg = await coverResize(src, fw, fh, focus);
  const bg = await coverResize(src, size, size, "center");
  const smallSize = Math.max(1, Math.round(size / 40));
  const blurred = await resizeRaster(bg, smallSize, smallSize);
  const backdrop = await resizeRaster(blurred, size, size);
  darken(backdrop, 0.6);
  compositeOver(backdrop, fg, Math.round((size - fw) / 2), Math.round((size - fh) / 2));
  return encodeWorkerJpeg(backdrop, 90);
}

/* -------------------------------------------------------------------------- */
/*                                   API                                      */
/* -------------------------------------------------------------------------- */

export async function imageMeta(input: ImageBytes): Promise<ImageMeta> {
  const bytes = toBytes(input);
  return isWorkerRuntime() ? workerMeta(bytes) : nodeMeta(bytes);
}

export async function transcodeJpeg(input: ImageBytes, opts: JpegOptions = {}): Promise<Uint8Array> {
  const bytes = toBytes(input);
  return isWorkerRuntime() ? workerTranscodeJpeg(bytes, opts) : nodeTranscodeJpeg(bytes, opts);
}

/**
 * Instagram-ready 1080×1080 square JPEG (quality 90). Portrait/landscape
 * images are fitted at 4:5/5:4 over a blurred, darkened cover backdrop.
 */
export async function squareJpeg(input: ImageBytes, size = 1080): Promise<Uint8Array> {
  const bytes = toBytes(input);
  return isWorkerRuntime() ? workerSquareJpeg(bytes, size) : nodeSquareJpeg(bytes, size);
}
