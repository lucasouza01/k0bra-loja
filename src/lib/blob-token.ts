/**
 * Vercel names the Blob key after the prefix picked when the store is
 * connected (default `BLOB` → `BLOB_READ_WRITE_TOKEN`). The SDK only reads
 * `BLOB_READ_WRITE_TOKEN`, so a store connected with another prefix
 * (e.g. `K0BRA_MEDIA_READ_WRITE_TOKEN`) is aliased to it. Runs once at server
 * start (instrumentation) and again when blob-access loads.
 */
export function ensureBlobToken(): void {
  if (process.env.BLOB_READ_WRITE_TOKEN) return;
  const key = Object.keys(process.env).find(
    (k) => /READ_WRITE_TOKEN$/.test(k) && (process.env[k] ?? "").startsWith("vercel_blob_rw_"),
  );
  if (key) process.env.BLOB_READ_WRITE_TOKEN = process.env[key];
}
