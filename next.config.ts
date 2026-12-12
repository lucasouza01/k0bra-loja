import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {
  // Tailwind v4 is wired through the Turbopack CSS loader (added by create-next-app).
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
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
