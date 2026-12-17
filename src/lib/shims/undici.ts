/**
 * `@vercel/blob` imports `fetch` from `undici`, whose HTTP parser compiles
 * WebAssembly at run time — refused on Cloudflare Workers. Every runtime the
 * store uses (Node 22, Workers) has a standard global fetch, so the package's
 * own browser shim is reused everywhere (next.config.ts `resolveAlias`).
 */
export const fetch: typeof globalThis.fetch = (...args) => globalThis.fetch(...args);
