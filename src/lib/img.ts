/**
 * Right-sized product photos (client- and server-safe, no deps).
 *
 * The catalogue's photos live on the old shop's Shopify CDN, which sends Safari
 * (every iPhone) the full PNG — about 3 MB per photo, ~19 MB for the home page.
 * Photos from that shop go through our own `/api/img` route instead: resized to
 * the width asked, re-encoded as WebP and kept by the CDN for a year. Anything
 * else (uploads, the generated graphic, other hosts) is left untouched.
 */
export const IMG_WIDTHS = [240, 360, 480, 720, 1080, 1600] as const;
export type ImgWidth = (typeof IMG_WIDTHS)[number];

/** Only the store's own files on the old shop's CDN are resized (keeps the route from being an open proxy). */
export const RESIZABLE_PREFIX = "https://cdn.shopify.com/s/files/1/1070/5453/0905/";

export function canResize(url: string | null | undefined): url is string {
  return !!url && url.startsWith(RESIZABLE_PREFIX);
}

/** One size of a photo (the original when it can't be resized). */
export function imgSrc(url: string, w: ImgWidth): string {
  return canResize(url) ? `/api/img?w=${w}&u=${encodeURIComponent(url)}` : url;
}

/** A srcset for the browser to pick the size that fits the screen; undefined when not resizable. */
export function imgSrcSet(url: string | null | undefined, widths: readonly ImgWidth[] = [360, 480, 720, 1080]): string | undefined {
  if (!canResize(url)) return undefined;
  return widths.map((w) => `${imgSrc(url, w)} ${w}w`).join(", ");
}

/** src + srcSet + sizes for a plain <img>. `sizes` describes how wide it is shown. */
export function imgProps(url: string, sizes: string, widths?: readonly ImgWidth[]) {
  const set = imgSrcSet(url, widths);
  return set ? { src: imgSrc(url, 720), srcSet: set, sizes } : { src: url };
}
