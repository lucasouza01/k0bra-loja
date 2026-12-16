import "server-only";
import { createHash } from "crypto";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { imageMeta } from "@/lib/image-ops";

/**
 * Photos from any public web page (Pinterest, Shopify stores, marketplaces,
 * Yupoo albums, a direct image link…) for the Instagram carousel paste box.
 *
 * Admin-only, server-side (browsers can't read other sites — CORS). Every hop
 * (page, redirect, image) must resolve to a PUBLIC address — no localhost /
 * private networks — and bodies are size-capped. The page's own product photos
 * win (Shopify product JSON, JSON-LD, og:image, known gallery fields); the
 * loose "any big image on the page" pass is only used when those find < 2.
 */

export class WebImageError extends Error {}

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const MAX_HTML = 6 * 1024 * 1024;
const MAX_IMAGE = 20 * 1024 * 1024;
const MIN_SIDE = 350; // smaller = icon / thumbnail
const WANT = 18; // good photos to collect at most

// ------------------------------------------------------------ safe fetch

function privateV4(ip: string): boolean {
  const [a, b] = ip.split(".").map(Number);
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    a >= 224 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 192 && b === 0) ||
    (a === 198 && (b === 18 || b === 19))
  );
}

function privateIp(ip: string): boolean {
  if (isIP(ip) === 4) return privateV4(ip);
  const v = ip.toLowerCase();
  const mapped = v.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (mapped) return privateV4(mapped[1]);
  return v === "::" || v === "::1" || v.startsWith("fc") || v.startsWith("fd") || v.startsWith("fe8") || v.startsWith("fe9") || v.startsWith("fea") || v.startsWith("feb") || v.startsWith("ff");
}

async function assertPublic(u: URL) {
  if (u.protocol !== "https:" && u.protocol !== "http:") throw new WebImageError("Só links http(s).");
  if (u.port && u.port !== "80" && u.port !== "443") throw new WebImageError("Esse link não é de uma página pública.");
  const host = u.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (host === "localhost" || host.endsWith(".local") || host.endsWith(".internal") || host.endsWith(".localhost")) {
    throw new WebImageError("Esse link não é de uma página pública.");
  }
  const ips = isIP(host) ? [host] : (await lookup(host, { all: true }).catch(() => [])).map((r) => r.address);
  if (!ips.length) throw new WebImageError(`Não encontrei o site ${host}.`);
  if (ips.some(privateIp)) throw new WebImageError("Esse link não é de uma página pública.");
}

async function readCapped(res: Response, max: number): Promise<Buffer> {
  if (Number(res.headers.get("content-length") || 0) > max) throw new WebImageError("Ficheiro grande demais.");
  const reader = res.body?.getReader();
  if (!reader) return Buffer.alloc(0);
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.length;
    if (total > max) {
      await reader.cancel().catch(() => {});
      throw new WebImageError("Ficheiro grande demais.");
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks);
}

async function safeFetch(
  start: URL,
  o: { accept: string; referer?: string; max: number; timeout: number },
): Promise<{ url: URL; type: string; body: Buffer }> {
  let url = start;
  for (let hop = 0; hop < 6; hop++) {
    await assertPublic(url);
    const res = await fetch(url, {
      redirect: "manual",
      cache: "no-store",
      signal: AbortSignal.timeout(o.timeout),
      headers: {
        "user-agent": UA,
        accept: o.accept,
        "accept-language": "en-GB,en;q=0.9,pt;q=0.8",
        ...(o.referer ? { referer: o.referer } : {}),
      },
    });
    if (res.status >= 300 && res.status < 400 && res.headers.get("location")) {
      url = new URL(res.headers.get("location")!, url);
      continue;
    }
    if (!res.ok) {
      throw new WebImageError(
        res.status === 403 || res.status === 429 || res.status === 401
          ? `O site não deixou ler a página (HTTP ${res.status} — bloqueia pedidos automáticos).`
          : `O site respondeu com erro (HTTP ${res.status}).`,
      );
    }
    const type = (res.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
    return { url, type, body: await readCapped(res, o.max) };
  }
  throw new WebImageError("Redirecionamentos a mais.");
}

// ------------------------------------------------------------ parsing

const decodeEntities = (s: string) =>
  s
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#0?39;|&apos;/gi, "'")
    .replace(/&#x2F;|&#47;/gi, "/")
    .replace(/&#x3D;|&#61;/gi, "=");

const unescapeJson = (s: string) =>
  s
    .replace(/\\u002[fF]/g, "/")
    .replace(/\\u0026/g, "&")
    .replace(/\\u003[dD]/g, "=")
    .replace(/\\\//g, "/");

function abs(raw: string, base: URL): string | null {
  const v = decodeEntities(unescapeJson(raw.trim()));
  if (!v || v.startsWith("data:") || v.startsWith("blob:")) return null;
  try {
    const u = new URL(v.startsWith("//") ? `${base.protocol}${v}` : v, base);
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : null;
  } catch {
    return null;
  }
}

const JUNK = /(logo|icon|sprite|favicon|avatar|badge|flag|payment|placeholder|loading|blank|spacer|pixel|emoji|qrcode|qr-code|banner)/i;
const isJunk = (u: string) => {
  const path = u.split("?")[0].toLowerCase();
  return /\.(svg|gif|ico)$/.test(path) || JUNK.test(path.split("/").pop() ?? "");
};

/** Largest/original version of a known CDN's photo. */
function upgrade(u: string): string[] {
  try {
    const url = new URL(u);
    const h = url.hostname;
    if (h.endsWith("pinimg.com")) {
      const orig = u.replace(/\/(\d+x\d*|\d+x|originals)\//, "/originals/");
      const big = u.replace(/\/(\d+x\d*|\d+x|originals)\//, "/736x/");
      return [...new Set([orig, big, u])];
    }
    if (h.endsWith("alicdn.com")) return [u.replace(/(\.(jpe?g|png|webp))_[^/]*$/i, "$1")];
    if (h.endsWith("ebayimg.com")) return [u.replace(/s-l\d+\./, "s-l1600.")];
    if (h.includes("media-amazon.com") || h.includes("images-amazon.com")) return [u.replace(/\._[^/]*_\.(jpe?g|png|webp)$/i, ".$1")];
    if (h.endsWith("yupoo.com")) return [u.replace(/\/(small|medium|square|thumb)\.(jpe?g|png|webp)/i, "/big.$2")];
    if (h === "cdn.shopify.com" || url.pathname.includes("/cdn/shop/")) {
      url.searchParams.delete("width");
      url.searchParams.delete("height");
      url.searchParams.delete("crop");
      url.pathname = url.pathname.replace(/_(\d+x\d*|\d*x\d+)(_crop_\w+)?(@\dx)?(?=\.\w+$)/, "");
      return [url.toString()];
    }
  } catch {
    /* keep as is */
  }
  return [u];
}

/** Same photo in another size → one key. */
function photoKey(u: string): string {
  return upgrade(u)[0].replace(/[?#].*$/, "").toLowerCase();
}

function metaImages(html: string, base: URL): string[] {
  const out: string[] = [];
  for (const tag of html.match(/<meta\b[^>]*>/gi) ?? []) {
    const key = tag.match(/\b(?:property|name|itemprop)\s*=\s*["']([^"']+)["']/i)?.[1]?.toLowerCase();
    if (!key || !/^(og:image(:secure_url|:url)?|twitter:image(:src)?|image)$/.test(key)) continue;
    const content = tag.match(/\bcontent\s*=\s*["']([^"']+)["']/i)?.[1];
    const u = content && abs(content, base);
    if (u) out.push(u);
  }
  return out;
}

function jsonLdImages(html: string, base: URL): string[] {
  const out: string[] = [];
  const take = (v: unknown) => {
    if (typeof v === "string") {
      const u = abs(v, base);
      if (u) out.push(u);
    } else if (Array.isArray(v)) v.forEach(take);
    else if (v && typeof v === "object") take((v as { url?: unknown; contentUrl?: unknown }).url ?? (v as { contentUrl?: unknown }).contentUrl);
  };
  const walk = (node: unknown, depth: number) => {
    if (!node || typeof node !== "object" || depth > 6) return;
    if (Array.isArray(node)) return node.forEach((n) => walk(n, depth + 1));
    const o = node as Record<string, unknown>;
    const type = String(o["@type"] ?? "").toLowerCase();
    // Logos of the shop / brand are not the item's photos.
    if ("image" in o && !/organization|brand|person|website|webpage|breadcrumb|localbusiness|store/.test(type)) take(o.image);
    for (const [k, v] of Object.entries(o)) if (k !== "image" && typeof v === "object") walk(v, depth + 1);
  };
  for (const m of html.matchAll(/<script[^>]+type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      walk(JSON.parse(m[1].trim()), 0);
    } catch {
      /* broken JSON-LD — ignore */
    }
  }
  return out;
}

/** Gallery fields that only hold the item's OWN photos on the big marketplaces. */
function knownGallery(html: string, base: URL): string[] {
  const out: string[] = [];
  const push = (raw: string) => {
    const u = abs(raw, base);
    if (u) out.push(u);
  };
  // AliExpress
  const ali = html.match(/"imagePathList"\s*:\s*\[([^\]]*)\]/);
  if (ali) for (const m of ali[1].matchAll(/"([^"]+)"/g)) push(m[1]);
  // Amazon (colorImages → hiRes)
  for (const m of html.matchAll(/"hiRes"\s*:\s*"([^"]+)"/g)) push(m[1]);
  // Yupoo albums: every photo of the album, full size
  for (const m of html.matchAll(/\bdata-origin-src\s*=\s*["']([^"']+)["']/gi)) push(m[1]);
  // eBay
  for (const m of html.matchAll(/"maxImageUrl"\s*:\s*"([^"]+)"/g)) push(m[1]);
  // Vinted (the item's first "photos" array)
  const vinted = html.match(/"photos"\s*:\s*\[([\s\S]{0,20000}?)\]\s*,\s*"/);
  if (vinted && /full_size_url/.test(vinted[1])) for (const m of vinted[1].matchAll(/"full_size_url"\s*:\s*"([^"]+)"/g)) push(m[1]);
  return out;
}

/** Loose pass: every photo-looking URL in the page (img tags + embedded JSON), in page order. */
function loose(html: string, base: URL): string[] {
  const out: string[] = [];
  for (const tag of html.match(/<img\b[^>]*>/gi) ?? []) {
    for (const attr of ["data-origin-src", "data-zoom-image", "data-large", "data-original", "data-src", "data-lazy-src", "src"]) {
      const v = tag.match(new RegExp(`\\b${attr}\\s*=\\s*["']([^"']+)["']`, "i"))?.[1];
      const u = v && abs(v, base);
      if (u) {
        out.push(u);
        break;
      }
    }
    const srcset = tag.match(/\b(?:data-)?srcset\s*=\s*["']([^"']+)["']/i)?.[1];
    if (srcset) {
      const last = srcset.split(",").map((s) => s.trim().split(/\s+/)[0]).filter(Boolean).pop();
      const u = last && abs(last, base);
      if (u) out.push(u);
    }
  }
  const flat = unescapeJson(html);
  for (const m of flat.matchAll(/(?:https?:)?\/\/[^\s"'<>()\\]+?\.(?:jpe?g|png|webp)(?:\?[^\s"'<>()\\]*)?/gi)) {
    const u = abs(m[0], base);
    if (u) out.push(u);
  }
  return out;
}

/** Shopify store product page → the product's own photos, from its .json. */
async function shopifyImages(page: URL, html: string): Promise<string[]> {
  const handle = page.pathname.match(/^(.*\/products\/[^/?#.]+)/)?.[1];
  if (!handle || !/cdn\.shopify\.com|\/cdn\/shop\/|Shopify\.shop|shopify/i.test(html)) return [];
  try {
    const { body } = await safeFetch(new URL(`${handle}.json`, page.origin), {
      accept: "application/json",
      max: 4 * 1024 * 1024,
      timeout: 12_000,
    });
    const data = JSON.parse(body.toString("utf8")) as { product?: { images?: { src?: string }[] } };
    return (data.product?.images ?? []).map((i) => i.src).filter((s): s is string => !!s).map((s) => abs(s, page)!).filter(Boolean);
  } catch {
    return [];
  }
}

function dedupe(urls: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const u of urls) {
    if (isJunk(u)) continue;
    const k = photoKey(u);
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(u);
  }
  return out;
}

// ------------------------------------------------------------ download

type Good = { data: Buffer; hash: string };

async function downloadOne(u: string, referer: string): Promise<Good | null> {
  for (const candidate of upgrade(u)) {
    try {
      const { type, body } = await safeFetch(new URL(candidate), {
        accept: "image/avif,image/webp,image/jpeg,image/png,image/*;q=0.8",
        referer,
        max: MAX_IMAGE,
        timeout: 15_000,
      });
      if (type && !type.startsWith("image/") && type !== "application/octet-stream" && type !== "binary/octet-stream") continue;
      const meta = await imageMeta(body);
      const w = meta.width ?? 0;
      const h = meta.height ?? 0;
      if (Math.min(w, h) < MIN_SIDE || Math.max(w, h) / Math.max(1, Math.min(w, h)) > 3) return null; // icon / banner
      return { data: body, hash: createHash("sha1").update(body).digest("hex") };
    } catch {
      /* try the next size */
    }
  }
  return null;
}

async function downloadAll(urls: string[], referer: string, want: number): Promise<Buffer[]> {
  const results: (Good | null)[] = new Array(urls.length).fill(null);
  let next = 0;
  let found = 0;
  const worker = async () => {
    while (next < urls.length && found < want) {
      const i = next++;
      const g = await downloadOne(urls[i], referer);
      results[i] = g;
      if (g) found++;
    }
  };
  await Promise.all(Array.from({ length: 5 }, worker));
  const seen = new Set<string>();
  const out: Buffer[] = [];
  for (const g of results) {
    if (!g || seen.has(g.hash)) continue;
    seen.add(g.hash);
    out.push(g.data);
  }
  return out;
}

// ------------------------------------------------------------ entry point

export function firstLink(input: string): URL {
  const m = input.match(/https?:\/\/[^\s"'<>]+/i) ?? input.match(/(?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)+\/[^\s"'<>]*/i);
  const raw = m ? m[0] : input.trim();
  try {
    return new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
  } catch {
    throw new WebImageError("Isso não parece um link.");
  }
}

/** Any public page (or direct image link) → its photos, in page order, already downloaded. */
export async function lookupWebImages(input: string): Promise<{ source: string; images: Buffer[] }> {
  const start = firstLink(input);
  start.hash = "";
  const page = await safeFetch(start, {
    accept: "text/html,application/xhtml+xml,image/*;q=0.9,*/*;q=0.8",
    max: MAX_HTML,
    timeout: 20_000,
  });
  const source = page.url.toString();
  const referer = `${page.url.origin}/`;

  if (page.type.startsWith("image/")) {
    return { source, images: (await downloadAll([source], referer, 1)) };
  }

  const html = page.body.toString("utf8");
  const host = page.url.hostname.toLowerCase();
  const pinterest = /(^|\.)pinterest\.[a-z.]+$/.test(host) || host === "pin.it";

  const strong = dedupe([
    ...(await shopifyImages(page.url, html)),
    ...knownGallery(html, page.url),
    ...jsonLdImages(html, page.url),
    ...metaImages(html, page.url),
  ]);
  // Pinterest pages are full of OTHER people's pins — only the pin itself.
  let candidates = pinterest ? strong.filter((u) => /pinimg\.com/.test(u)).slice(0, 4) : strong;
  let images = candidates.length ? await downloadAll(candidates, referer, WANT) : [];

  if (images.length < 2 && !pinterest) {
    const extra = dedupe([...candidates, ...loose(html, page.url)]).filter((u) => !candidates.includes(u)).slice(0, 30);
    candidates = extra;
    if (extra.length) {
      const more = await downloadAll(extra, referer, Math.min(12, WANT - images.length));
      const have = new Set(images.map((b) => createHash("sha1").update(b).digest("hex")));
      images = [...images, ...more.filter((b) => !have.has(createHash("sha1").update(b).digest("hex")))];
    }
  }

  if (!images.length) {
    throw new WebImageError(
      /captcha|robot check|are you a human|cf-chl|challenge-platform|access denied/i.test(html)
        ? "O site bloqueou a leitura (pede verificação anti-robô). Experimenta outro link."
        : "Não encontrei fotos grandes nessa página. Experimenta o link do produto / do pin.",
    );
  }
  return { source, images };
}
