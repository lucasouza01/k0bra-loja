import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

// Stable per-build id, inlined at build time so `/api/version` does not need
// to read `.next/BUILD_ID` from disk (Workers have no writable filesystem).
const buildId =
  process.env.K0BRA_BUILD_ID ??
  `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

const nextConfig: NextConfig = {
  generateBuildId: async () => buildId,
  env: { K0BRA_BUILD_ID: buildId },
  // Tailwind v4 is wired through the Turbopack CSS loader (added by create-next-app).
  turbopack: {
    // @vercel/blob's `undici` import can't run on Workers; use the global fetch.
    resolveAlias: { undici: "./src/lib/shims/undici.ts" },
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // `sharp` is loaded lazily with a dynamic `require` so it is never bundled
  // into the Cloudflare Worker; Node deployments (Vercel/self-hosted Docker)
  // therefore need it traced explicitly for the routes that process images.
  outputFileTracingIncludes: {
    "/*": [
      "./node_modules/sharp/**/*",
      "./node_modules/@img/**/*",
      "./node_modules/detect-libc/**/*",
      "./node_modules/semver/**/*",
    ],
  },
  // Server Actions behind a proxy (Cloudflare Tunnel on the store's own server,
  // see deploy/): accept the store's own hosts even if the Host header is rewritten.
  experimental: {
    serverActions: { allowedOrigins: ["www.k0bra.store", "k0bra.store"] },
  },
  // NOTE: create-next-app enabled the experimental `cacheComponents` /
  // `partialPrefetching` flags. They make every request dynamic-by-default and
  // complicate next-intl's locale resolution without benefiting a largely
  // static Phase 1 marketing site, so they are intentionally left off here.
};

export default withNextIntl(nextConfig);
