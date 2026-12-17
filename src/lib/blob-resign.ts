import "server-only";
import { createHash } from "crypto";
import { prisma } from "./prisma";
import { blobViewUrl, verifyBlobSig } from "./blob-access";
import { TAGS, bust } from "./cache";

/**
 * Private-blob photos are stored as signed links to our proxy
 * (`/api/media/blob/f.jpg?u=…&s=…`, HMAC with AUTH_SECRET). When AUTH_SECRET
 * changes (the move to Cloudflare: Vercel's value was "Sensitive" and could not
 * be read back) every stored link would 404. This re-signs the links already in
 * our own database with the current secret — it only re-signs URLs we stored,
 * so the proxy is still not open to arbitrary blobs.
 *
 * Runs from the cron clock; a Setting holds a fingerprint of the secret it last
 * ran with, so it costs one query when nothing changed.
 */
const DONE_KEY = "blob.resign.secret";
const LINK = /https:\/\/www\.k0bra\.store\/api\/media\/blob\/f\.[a-z0-9]{2,5}\?u=([^&"\s]+)&s=([A-Za-z0-9_-]+)/gi;
const HAS = "%/api/media/blob/%";

function fingerprint(): string {
  const secret = process.env.AUTH_SECRET || process.env.CRON_SECRET || "k0bra";
  return createHash("sha256").update(`resign:${secret}`).digest("hex").slice(0, 16);
}

/** The text with every stale signed link re-signed; same string when all were valid. */
export function resignText(text: string): string {
  return text.replace(LINK, (whole, u: string, s: string) => {
    let url: string;
    try {
      url = decodeURIComponent(u.replace(/\+/g, " "));
    } catch {
      return whole;
    }
    return verifyBlobSig(url, s) ? whole : (blobViewUrl(url) ?? whole);
  });
}

export async function resignBlobLinksIfNeeded(): Promise<number> {
  const fp = fingerprint();
  const done = await prisma.setting.findUnique({ where: { key: DONE_KEY } }).catch(() => null);
  if (done?.value === fp) return 0;

  let changed = 0;
  const fix = (v: string | null) => (v ? resignText(v) : v);

  const products = await prisma.$queryRawUnsafe<{ id: string; imageUrl: string | null; images: string[] }[]>(
    `SELECT id, "imageUrl", images FROM "Product" WHERE "imageUrl" LIKE $1 OR array_to_string(images, ' ') LIKE $1`,
    HAS,
  );
  for (const p of products) {
    const imageUrl = fix(p.imageUrl);
    const images = p.images.map((x) => resignText(x));
    if (imageUrl !== p.imageUrl || images.some((x, i) => x !== p.images[i])) {
      await prisma.product.update({ where: { id: p.id }, data: { imageUrl, images } });
      changed++;
    }
  }

  for (const c of await prisma.category.findMany({ where: { imageUrl: { contains: "/api/media/blob/" } } })) {
    const imageUrl = fix(c.imageUrl);
    if (imageUrl !== c.imageUrl) {
      await prisma.category.update({ where: { id: c.id }, data: { imageUrl } });
      changed++;
    }
  }

  for (const r of await prisma.review.findMany({ where: { imageUrl: { contains: "/api/media/blob/" } } })) {
    const imageUrl = fix(r.imageUrl);
    if (imageUrl !== r.imageUrl) {
      await prisma.review.update({ where: { id: r.id }, data: { imageUrl } });
      changed++;
    }
  }

  for (const s of await prisma.setting.findMany({ where: { value: { contains: "/api/media/blob/" } } })) {
    const value = resignText(s.value);
    if (value !== s.value) {
      await prisma.setting.update({ where: { key: s.key }, data: { value } });
      changed++;
    }
  }

  await prisma.setting.upsert({ where: { key: DONE_KEY }, create: { key: DONE_KEY, value: fp }, update: { value: fp } });
  if (changed) bust(TAGS.products, TAGS.categories, TAGS.settings);
  return changed;
}
