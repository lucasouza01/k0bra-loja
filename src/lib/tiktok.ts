import "server-only";

/**
 * TikTok photo-carousel lookup for the admin "TikTok Saver" (module 23).
 *
 * Given a TikTok post link (full or short vm./vt. link), fetches the public
 * post page server-side (the browser can't — CORS) and pulls the carousel
 * image URLs out of the JSON TikTok embeds in the page. The parser searches
 * every JSON <script> for an `imagePost` object rather than one fixed path, so
 * small changes to TikTok's page layout don't break it.
 *
 * Only TikTok hosts are ever fetched here (each redirect hop is checked), and
 * images are served through the admin-only proxy in
 * `/api/admin/tiktok/image`, which accepts TikTok CDN hosts only.
 */

export type TikTokImage = { url: string; width: number | null; height: number | null };

export type TikTokPost = {
  id: string;
  author: string | null;
  caption: string | null;
  /** "photo" = carousel; "video" = a regular video post (not supported). */
  kind: "photo" | "video";
  images: TikTokImage[];
  cover: string | null;
};

export class TikTokError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

const PAGE_HOSTS = ["tiktok.com", "www.tiktok.com", "m.tiktok.com", "vm.tiktok.com", "vt.tiktok.com"];

/** CDN hosts TikTok serves photos from. Used by the image proxy. */
const CDN_SUFFIXES = [
  ".tiktokcdn.com",
  ".tiktokcdn-us.com",
  ".tiktokcdn-eu.com",
  ".tiktokv.com",
  ".tiktokv.us",
  ".tiktokv.eu",
  ".ibyteimg.com",
  ".byteimg.com",
  ".muscdn.com",
];

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

export function isTikTokPageUrl(u: URL): boolean {
  return u.protocol === "https:" && PAGE_HOSTS.includes(u.hostname.toLowerCase());
}

export function isTikTokCdnUrl(u: URL): boolean {
  const h = u.hostname.toLowerCase();
  return u.protocol === "https:" && CDN_SUFFIXES.some((s) => h.endsWith(s));
}

/** Pull the first URL out of whatever was pasted (TikTok's share text adds words around it). */
export function extractLink(input: string): URL {
  const m = input.match(/https?:\/\/[^\s"'<>]+/i);
  const raw = m ? m[0] : input.trim();
  let u: URL;
  try {
    u = new URL(raw.startsWith("http") ? raw : `https://${raw}`);
  } catch {
    throw new TikTokError("That doesn't look like a link. Copy the post link from TikTok (Share → Copy link).");
  }
  if (u.protocol === "http:") u.protocol = "https:";
  if (!isTikTokPageUrl(u)) throw new TikTokError("Only tiktok.com links are supported.");
  return u;
}

const postId = (u: URL): string | null => u.pathname.match(/\/(?:video|photo)\/(\d{8,})/)?.[1] ?? null;

/** Minimal cookie jar: TikTok sets ttwid/tt_webid on the first hit and serves fuller pages after. */
class Jar {
  private map = new Map<string, string>();
  absorb(res: Response) {
    const list = res.headers.getSetCookie?.() ?? [];
    for (const c of list) {
      const pair = c.split(";")[0];
      const i = pair.indexOf("=");
      if (i > 0) this.map.set(pair.slice(0, i).trim(), pair.slice(i + 1).trim());
    }
  }
  header(): string {
    return [...this.map].map(([k, v]) => `${k}=${v}`).join("; ");
  }
}

/** GET a TikTok page, following redirects by hand so every hop stays on a TikTok host. */
async function getPage(start: URL, jar: Jar): Promise<{ url: URL; html: string }> {
  let url = start;
  for (let hop = 0; hop < 6; hop++) {
    const res = await fetch(url, {
      redirect: "manual",
      cache: "no-store",
      signal: AbortSignal.timeout(12_000),
      headers: {
        "user-agent": UA,
        accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "accept-language": "en-US,en;q=0.9",
        ...(jar.header() ? { cookie: jar.header() } : {}),
      },
    });
    jar.absorb(res);
    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get("location");
      if (!loc) break;
      const next = new URL(loc, url);
      if (!isTikTokPageUrl(next)) throw new TikTokError("The link redirected outside TikTok.");
      url = next;
      continue;
    }
    if (!res.ok) throw new TikTokError(`TikTok answered with an error (${res.status}). Try again in a minute.`, 502);
    return { url, html: await res.text() };
  }
  throw new TikTokError("Too many redirects from TikTok.", 502);
}

/* ---------------------------- page parsing ---------------------------- */

type Json = unknown;
const isObj = (v: Json): v is Record<string, Json> => typeof v === "object" && v !== null && !Array.isArray(v);

function jsonBlocks(html: string): Json[] {
  const out: Json[] = [];
  const re = /<script[^>]*>([\s\S]*?)<\/script>/gi;
  for (let m; (m = re.exec(html)); ) {
    const body = m[1].trim();
    if (!body.startsWith("{")) continue;
    if (!["imagePost", "image_post_info", "itemStruct", "ItemModule"].some((k) => body.includes(k))) continue;
    try {
      out.push(JSON.parse(body));
    } catch {
      /* not JSON */
    }
  }
  return out;
}

/** Depth-first search for the post object (one that has `imagePost` or `video` + an id). */
function findItem(node: Json, id: string | null, depth = 0): Record<string, Json> | null {
  if (depth > 14 || node === null || typeof node !== "object") return null;
  if (Array.isArray(node)) {
    for (const v of node) {
      const hit = findItem(v, id, depth + 1);
      if (hit) return hit;
    }
    return null;
  }
  const o = node as Record<string, Json>;
  const hasMedia = isObj(o.imagePost) || isObj(o.video) || isObj(o.image_post_info);
  if (hasMedia && (o.id != null || o.aweme_id != null) && (!id || String(o.id ?? o.aweme_id) === id)) return o;
  for (const v of Object.values(o)) {
    const hit = findItem(v, id, depth + 1);
    if (hit) return hit;
  }
  return null;
}

/** Prefer a JPEG rendition (saves cleanly to iPhone/Android galleries), else the first one. */
function pickUrl(list: Json): string | null {
  if (!Array.isArray(list)) return null;
  const urls = list.filter((u): u is string => typeof u === "string" && u.startsWith("http"));
  return urls.find((u) => /jpe?g/i.test(u)) ?? urls[0] ?? null;
}

function toPost(item: Record<string, Json>, fallbackId: string | null): TikTokPost {
  const id = String(item.id ?? item.aweme_id ?? fallbackId ?? "");
  const author = isObj(item.author) ? (item.author.uniqueId ?? item.author.unique_id ?? null) : null;
  const caption = typeof item.desc === "string" && item.desc.trim() ? item.desc.trim() : null;

  const imgs: TikTokImage[] = [];
  const ip = isObj(item.imagePost) ? item.imagePost : isObj(item.image_post_info) ? item.image_post_info : null;
  if (ip && Array.isArray(ip.images)) {
    for (const im of ip.images) {
      if (!isObj(im)) continue;
      const src = isObj(im.imageURL) ? im.imageURL : isObj(im.display_image) ? im.display_image : null;
      const url = src ? pickUrl(src.urlList ?? src.url_list) : null;
      if (!url) continue;
      const w = Number(im.imageWidth ?? src?.width);
      const h = Number(im.imageHeight ?? src?.height);
      imgs.push({ url, width: Number.isFinite(w) && w > 0 ? w : null, height: Number.isFinite(h) && h > 0 ? h : null });
    }
  }
  const video = isObj(item.video) ? item.video : null;
  const cover = video && typeof video.cover === "string" && video.cover ? video.cover : (imgs[0]?.url ?? null);

  return {
    id,
    author: typeof author === "string" ? author : null,
    caption,
    kind: imgs.length ? "photo" : "video",
    images: imgs,
    cover,
  };
}

export function parsePostHtml(html: string, id: string | null): TikTokPost | null {
  for (const block of jsonBlocks(html)) {
    const item = findItem(block, id);
    if (item) return toPost(item, id);
  }
  return null;
}

/* ------------------------------ public API ------------------------------ */

export async function lookupTikTok(input: string): Promise<TikTokPost> {
  const start = extractLink(input);
  const jar = new Jar();

  // 1) Resolve short links / read the canonical page.
  const first = await getPage(start, jar);
  const id = postId(first.url) ?? postId(start);
  let post = parsePostHtml(first.html, id);
  if (post?.images.length) return post;

  if (!id) throw new TikTokError("Couldn't find a post in that link. Open the post in TikTok and use Share → Copy link.");

  // 2) Fallbacks: the same post as /video/ (photo pages are sometimes rendered
  //    client-side only), then again with the cookies TikTok just set.
  const user = first.url.pathname.match(/\/@([^/]+)/)?.[1] ?? "i";
  const tries = [
    new URL(`https://www.tiktok.com/@${user}/video/${id}`),
    new URL(`https://www.tiktok.com/@${user}/photo/${id}`),
  ];
  for (const u of tries) {
    try {
      const page = await getPage(u, jar);
      const p = parsePostHtml(page.html, id);
      if (p?.images.length) return p;
      post = post ?? p;
    } catch {
      /* try the next one */
    }
  }

  if (post?.kind === "video") {
    throw new TikTokError("This is a video post, not a photo carousel. Only carousels can be saved here.");
  }
  throw new TikTokError(
    "TikTok didn't return the photos for this post (it may be private, removed, or TikTok blocked the request). Try again in a minute.",
    502,
  );
}

/* ------------------------------ videos ------------------------------ */

export type TikTokVideo = {
  id: string;
  author: string | null;
  cover: string | null;
  width: number | null;
  height: number | null;
  /** The clean (no burned-in watermark) MP4 TikTok's web player streams, as a stream (never buffered whole). */
  stream: ReadableStream<Uint8Array>;
  mime: string;
};

/** Hosts TikTok streams web-player videos from (CDN + *.tiktok.com webapp hosts). */
function isTikTokVideoHost(u: URL): boolean {
  const h = u.hostname.toLowerCase();
  return isTikTokCdnUrl(u) || (u.protocol === "https:" && h.endsWith(".tiktok.com"));
}

/**
 * The web player's stream (`playAddr` / `bitrateInfo`) has no watermark; the
 * "download" rendition (`downloadAddr`) has one burned in and is never used.
 * Returns the candidate URLs, best first.
 */
function cleanVideoUrls(video: Record<string, Json>): string[] {
  const out: string[] = [];
  const push = (v: Json) => {
    if (typeof v === "string" && v.startsWith("http")) out.push(v);
  };
  push(video.playAddr);
  if (Array.isArray(video.bitrateInfo)) {
    const sorted = [...video.bitrateInfo].filter(isObj).sort((a, b) => Number(b.Bitrate ?? 0) - Number(a.Bitrate ?? 0));
    for (const b of sorted) {
      const pa = isObj(b.PlayAddr) ? b.PlayAddr : null;
      if (pa && Array.isArray(pa.UrlList)) pa.UrlList.forEach(push);
    }
  }
  return [...new Set(out)];
}

const MAX_VIDEO_BYTES = 300 * 1024 * 1024; // Instagram's Reels limit

function capVideoStream(body: ReadableStream<Uint8Array>): ReadableStream<Uint8Array> {
  let total = 0;
  return body.pipeThrough(
    new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, controller) {
        total += chunk.byteLength;
        if (total > MAX_VIDEO_BYTES) {
          controller.error(new TikTokError("O vídeo tem mais de 300 MB (limite do Instagram)."));
          return;
        }
        controller.enqueue(chunk);
      },
    }),
  );
}

async function downloadVideo(raw: string, jar: Jar): Promise<{ stream: ReadableStream<Uint8Array>; mime: string }> {
  let url = new URL(raw);
  for (let hop = 0; hop < 5; hop++) {
    if (!isTikTokVideoHost(url)) throw new TikTokError("The video link pointed outside TikTok.");
    const res = await fetch(url, {
      redirect: "manual",
      cache: "no-store",
      // The body is streamed into Blob after this fetch resolves, so the timeout
      // has to cover the whole upload, not just the response headers.
      signal: AbortSignal.timeout(600_000),
      headers: {
        "user-agent": UA,
        referer: "https://www.tiktok.com/",
        accept: "video/mp4,video/*;q=0.9,*/*;q=0.5",
        ...(jar.header() ? { cookie: jar.header() } : {}),
      },
    });
    if (res.status >= 300 && res.status < 400) {
      url = new URL(res.headers.get("location") ?? "", url);
      continue;
    }
    if (!res.ok) throw new TikTokError(`TikTok didn't return the video (HTTP ${res.status}).`, 502);
    const len = Number(res.headers.get("content-length") ?? 0);
    if (len > MAX_VIDEO_BYTES) {
      await res.body?.cancel().catch(() => {});
      throw new TikTokError("O vídeo tem mais de 300 MB (limite do Instagram).");
    }
    const mime = (res.headers.get("content-type") ?? "video/mp4").split(";")[0].trim();
    if ((!mime.startsWith("video/") && mime !== "application/octet-stream") || !res.body) {
      await res.body?.cancel().catch(() => {});
      throw new TikTokError("TikTok didn't return a video.");
    }
    return { stream: capVideoStream(res.body), mime: mime.startsWith("video/") ? mime : "video/mp4" };
  }
  throw new TikTokError("Too many redirects for the video.", 502);
}

/**
 * A TikTok VIDEO post → its clean MP4 (no watermark), cover and author.
 * Refuses when TikTok only offers the watermarked rendition.
 */
export async function fetchTikTokVideo(input: string): Promise<TikTokVideo> {
  const start = extractLink(input);
  const jar = new Jar();
  const first = await getPage(start, jar);
  const id = postId(first.url) ?? postId(start);
  if (!id) throw new TikTokError("Não encontrei um vídeo nesse link. No TikTok usa Partilhar → Copiar link.");

  let item: Record<string, Json> | null = null;
  for (const block of jsonBlocks(first.html)) if ((item = findItem(block, id))) break;
  if (!item || !isObj(item.video) || !cleanVideoUrls(item.video).length) {
    const user = first.url.pathname.match(/\/@([^/]+)/)?.[1] ?? "i";
    const page = await getPage(new URL(`https://www.tiktok.com/@${user}/video/${id}`), jar);
    for (const block of jsonBlocks(page.html)) if ((item = findItem(block, id))) break;
  }
  if (!item) throw new TikTokError("O TikTok não devolveu esse vídeo (privado, apagado ou bloqueado). Tenta daqui a um minuto.", 502);
  const meta = toPost(item, id);
  if (meta.kind === "photo") throw new TikTokError("Esse link é um carrossel de fotos — usa a aba Carrossel.");
  const video = isObj(item.video) ? item.video : {};
  const urls = cleanVideoUrls(video);
  if (!urls.length) throw new TikTokError("O TikTok não tem versão sem marca de água deste vídeo — não foi agendado.");

  let lastErr: unknown = null;
  for (const u of urls) {
    try {
      const { stream, mime } = await downloadVideo(u, jar);
      const w = Number(video.width);
      const h = Number(video.height);
      const cover =
        (typeof video.originCover === "string" && video.originCover) ||
        (typeof video.cover === "string" && video.cover) ||
        null;
      return {
        id: meta.id,
        author: meta.author,
        cover,
        width: Number.isFinite(w) && w > 0 ? w : null,
        height: Number.isFinite(h) && h > 0 ? h : null,
        stream,
        mime,
      };
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr instanceof Error ? lastErr : new TikTokError("Não deu para descarregar o vídeo do TikTok.", 502);
}
