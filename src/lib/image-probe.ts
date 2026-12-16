/**
 * Reads image dimensions and EXIF orientation from the file headers, without
 * decoding pixels. Used on Cloudflare Workers where `sharp` is unavailable and
 * the jSquash decoders only expose pixels after a full decode.
 */
export type ImageFormat = "jpeg" | "png" | "webp" | "gif" | "svg" | "unknown";

export type ImageMeta = {
  width: number;
  height: number;
  orientation?: number;
  format: ImageFormat;
};

const u16be = (b: Uint8Array, i: number) => (b[i] << 8) | b[i + 1];
const u16le = (b: Uint8Array, i: number) => b[i] | (b[i + 1] << 8);
const u24le = (b: Uint8Array, i: number) => b[i] | (b[i + 1] << 8) | (b[i + 2] << 16);
const u32le = (b: Uint8Array, i: number) => (b[i] | (b[i + 1] << 8) | (b[i + 2] << 16) | (b[i + 3] << 24)) >>> 0;
const u32be = (b: Uint8Array, i: number) => ((b[i] << 24) | (b[i + 1] << 16) | (b[i + 2] << 8) | b[i + 3]) >>> 0;
const ascii = (b: Uint8Array, i: number, n: number) => {
  let s = "";
  for (let k = 0; k < n && i + k < b.length; k++) s += String.fromCharCode(b[i + k]);
  return s;
};

function isSofMarker(m: number): boolean {
  return m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc;
}

function readExifOrientation(b: Uint8Array, start: number, end: number): number | undefined {
  if (end - start < 14) return undefined;
  if (ascii(b, start, 6) !== "Exif\u0000\u0000") return undefined;
  const t = start + 6;
  const little = b[t] === 0x49 && b[t + 1] === 0x49;
  const big = b[t] === 0x4d && b[t + 1] === 0x4d;
  if (!little && !big) return undefined;
  const u16 = (p: number) => (little ? u16le(b, p) : u16be(b, p));
  const u32 = (p: number) => (little ? u32le(b, p) : u32be(b, p));
  if (u16(t + 2) !== 0x002a) return undefined;
  const ifd = t + u32(t + 4);
  if (ifd + 2 > end) return undefined;
  const count = u16(ifd);
  for (let n = 0; n < count; n++) {
    const e = ifd + 2 + n * 12;
    if (e + 12 > end) break;
    if (u16(e) === 0x0112) {
      const type = u16(e + 2);
      const value = type === 3 ? u16(e + 8) : type === 4 ? u32(e + 8) : 0;
      return value >= 1 && value <= 8 ? value : undefined;
    }
  }
  return undefined;
}

function probeJpeg(b: Uint8Array): ImageMeta {
  let width = 0;
  let height = 0;
  let orientation: number | undefined;
  let i = 2;
  while (i + 3 < b.length) {
    if (b[i] !== 0xff) {
      i++;
      continue;
    }
    while (b[i + 1] === 0xff) i++;
    const marker = b[i + 1];
    if (marker === undefined) break;
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      i += 2;
      continue;
    }
    if (marker === 0xd9 || marker === 0xda) break;
    if (i + 3 >= b.length) break;
    const len = u16be(b, i + 2);
    if (len < 2 || i + 2 + len > b.length) break;
    const segStart = i + 4;
    const segEnd = i + 2 + len;
    if (isSofMarker(marker) && !width && len >= 7) {
      height = u16be(b, i + 5);
      width = u16be(b, i + 7);
    } else if (marker === 0xe1 && orientation === undefined) {
      orientation = readExifOrientation(b, segStart, segEnd);
    }
    i = segEnd;
  }
  return { width, height, orientation, format: "jpeg" };
}

function probeWebp(b: Uint8Array): ImageMeta {
  if (b.length < 30) return { width: 0, height: 0, format: "webp" };
  const chunk = ascii(b, 12, 4);
  let width = 0;
  let height = 0;
  if (chunk === "VP8 ") {
    width = u16le(b, 26) & 0x3fff;
    height = u16le(b, 28) & 0x3fff;
  } else if (chunk === "VP8L") {
    const bits = u32le(b, 21);
    width = (bits & 0x3fff) + 1;
    height = ((bits >> 14) & 0x3fff) + 1;
  } else if (chunk === "VP8X") {
    width = u24le(b, 24) + 1;
    height = u24le(b, 27) + 1;
  }
  return { width, height, format: "webp" };
}

function probeSvg(b: Uint8Array): ImageMeta | null {
  const head = ascii(b, 0, Math.min(512, b.length)).trimStart();
  if (!head.startsWith("<") || !/<svg[\s>]/i.test(head)) return null;
  const width = /<svg[^>]*\swidth=["']?(\d+)/i.exec(head);
  const height = /<svg[^>]*\sheight=["']?(\d+)/i.exec(head);
  return {
    width: width ? Number(width[1]) : 0,
    height: height ? Number(height[1]) : 0,
    format: "svg",
  };
}

export function probeImage(input: Uint8Array | ArrayBuffer): ImageMeta {
  const b = input instanceof Uint8Array ? input : new Uint8Array(input);
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return probeJpeg(b);
  if (
    b.length >= 24 &&
    b[0] === 0x89 &&
    b[1] === 0x50 &&
    b[2] === 0x4e &&
    b[3] === 0x47 &&
    b[4] === 0x0d &&
    b[5] === 0x0a &&
    b[6] === 0x1a &&
    b[7] === 0x0a
  ) {
    return { width: u32be(b, 16), height: u32be(b, 20), format: "png" };
  }
  if (b.length >= 16 && ascii(b, 0, 4) === "RIFF" && ascii(b, 8, 4) === "WEBP") return probeWebp(b);
  if (b.length >= 10 && (ascii(b, 0, 6) === "GIF87a" || ascii(b, 0, 6) === "GIF89a")) {
    return { width: u16le(b, 6), height: u16le(b, 8), format: "gif" };
  }
  const svg = probeSvg(b);
  if (svg) return svg;
  return { width: 0, height: 0, format: "unknown" };
}
