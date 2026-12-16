import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import kvIncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/kv-incremental-cache";
import d1NextTagCache from "@opennextjs/cloudflare/overrides/tag-cache/d1-next-tag-cache";

/**
 * Cloudflare Workers cache layout for the Next.js data cache used by
 * `unstable_cache` + `revalidateTag`:
 * - entries in Workers KV (`NEXT_INC_CACHE_KV`)
 * - revalidation tags in D1 (`NEXT_TAG_CACHE_D1`)
 * Both bindings are declared in wrangler.jsonc; the D1 `revalidations` table
 * is created automatically by `opennextjs-cloudflare deploy` / `upload` /
 * `preview`.
 */
export default defineCloudflareConfig({
  incrementalCache: kvIncrementalCache,
  tagCache: d1NextTagCache,
});
