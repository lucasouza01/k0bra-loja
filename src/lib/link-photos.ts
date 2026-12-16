import "server-only";
import { createHash } from "node:crypto";
import { transcodeJpeg } from "@/lib/image-ops";
import { lookupTikTok } from "@/lib/tiktok";
import { downloadTikTokImage } from "@/lib/tiktok-carousel";
import { firstLink, lookupWebImages } from "@/lib/web-images";

/**
 * Photos behind a link for the admin image fields (reviews, banners…): a
 * TikTok carousel or any public page (Pinterest, shop, marketplace, direct
 * image). Same safe fetchers as the Instagram carousel import.
 */
const MAX = 12;

export async function linkPhotoBuffers(link: string): Promise<Buffer[]> {
  const host = firstLink(link).hostname.toLowerCase();
  if (host === "tiktok.com" || host.endsWith(".tiktok.com")) {
    let post;
    try {
      post = await lookupTikTok(link);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "";
      if (/video post/i.test(msg)) throw new Error("Esse link é de um vídeo. Usa um post com fotos (carrossel).");
      throw new Error("O TikTok não devolveu as fotos desse post. Tenta de novo daqui a um minuto.");
    }
    const out: Buffer[] = [];
    for (const img of post.images.slice(0, MAX)) {
      try {
        out.push((await downloadTikTokImage(img.url)).data);
      } catch {
        /* skip one that fails */
      }
    }
    if (!out.length) throw new Error("Não consegui descarregar as fotos desse post.");
    return out;
  }
  const web = await lookupWebImages(link);
  return web.images.slice(0, MAX);
}

export const photoHash = (b: Buffer) => createHash("sha1").update(b).digest("hex").slice(0, 16);

/** Small JPEG data URL to pick from. */
export async function thumbOf(b: Buffer): Promise<string> {
  const t = await transcodeJpeg(b, {
    resize: { width: 240, height: 240, fit: "inside" },
    quality: 70,
  });
  return `data:image/jpeg;base64,${Buffer.from(t).toString("base64")}`;
}
