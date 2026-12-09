import { fetchBlob, isPrivateBlobUrl, presignedBlobUrl, verifyBlobSig } from "@/lib/blob-access";

export const dynamic = "force-dynamic";

/**
 * Serves a PRIVATE Vercel Blob file through the store (signed link from
 * `blobViewUrl`), so product photos, reel previews, downloads and Instagram's
 * video fetch keep working when the Blob store is set to private. Only URLs the
 * store signed are served: normally by a redirect to a short-lived presigned
 * blob link; if presigning fails, by streaming (Range passed through).
 */
async function serve(req: Request, method: "GET" | "HEAD") {
  const q = new URL(req.url).searchParams;
  const u = q.get("u") ?? "";
  if (!isPrivateBlobUrl(u) || !verifyBlobSig(u, q.get("s") ?? "")) return new Response("Not found", { status: 404 });

  // Preferred: redirect to a short-lived signed link (big videos never pass through here).
  try {
    const to = await presignedBlobUrl(u);
    return new Response(null, {
      status: 302,
      headers: { location: to, "cache-control": "public, max-age=1800, s-maxage=1800" },
    });
  } catch (e) {
    console.error("[blob-proxy] presign failed, streaming instead:", e instanceof Error ? e.message : e);
  }

  const range = req.headers.get("range");
  const res = await fetchBlob(u, { method, headers: range ? { range } : {}, cache: "no-store" });
  if (!res.ok && res.status !== 206) return new Response("Not found", { status: res.status === 416 ? 416 : 404 });

  const headers = new Headers();
  for (const h of ["content-type", "content-length", "content-range", "accept-ranges", "etag", "last-modified"]) {
    const v = res.headers.get(h);
    if (v) headers.set(h, v);
  }
  if (!headers.has("accept-ranges")) headers.set("accept-ranges", "bytes");
  headers.set("cache-control", "public, max-age=31536000, immutable");
  return new Response(method === "HEAD" ? null : res.body, { status: res.status, headers });
}

export function GET(req: Request) {
  return serve(req, "GET");
}

export function HEAD(req: Request) {
  return serve(req, "HEAD");
}
