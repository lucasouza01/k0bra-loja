# K0bra — Phase 1

Global streetwear storefront for **K0bra**, a brand with its own football-lifestyle
designs. Phase 1 is the foundation and brand identity: a localised marketing
front end with static placeholder content. No commerce back end yet.

- **Next.js 16** (App Router, TypeScript)
- **Tailwind CSS v4** (design tokens via `@theme`)
- **next-intl** (en / pt / es / fr, browser auto-detection)
- Runs on a **standard Node server** (`next build` + `next start`, e.g. Hostinger)

See [`CLAUDE.md`](./CLAUDE.md) for the brand/design system and conventions.

## Run locally

```bash
npm install
npm run dev     # http://localhost:3000  (redirects to your browser's locale)
```

Other scripts:

```bash
npm run build   # production build
npm run start   # serve the production build
npm run lint    # eslint
```

## Routes

- `/` — homepage (English, the default locale, served without a prefix)
- `/pt`, `/es`, `/fr` — localised homepages
- `/drops`, `/retro`, `/nations`, `/jackets`, `/essentials`, `/sale` — collection
  placeholder pages (prefixed per locale, e.g. `/es/retro`)
- `/terms`, `/privacy`, `/cookies`, `/shipping`, `/returns`, `/faq`, `/contact`
  — placeholder pages, present in every locale

First visit is redirected to the locale from the `Accept-Language` header.

## Project structure

```
messages/{en,pt,es,fr}.json   All user-facing copy (brand lines stay English)
src/
  app/[locale]/               Localised App Router routes
  components/ui/              Button, ProductCard, SectionHeader, Badge, Container, Icons
  components/layout/          AnnouncementBar, Navbar, MobileMenu, LocaleCurrencySelector, Footer, …
  components/home/            Hero, CollectionGrid, BestSellers, Manifesto, Reviews, TrustStrip, Newsletter
  data/placeholder.ts         Static placeholder collections / products / reviews
  i18n/                       next-intl routing, request config, navigation helpers
  lib/                        fonts, design helpers, currency store
  proxy.ts                    Locale detection middleware (Next 16 "proxy")
```

## Phase 1 scope

**Placeholder / UI-only:** all product, collection and review content; the search,
account and cart controls (cart counter is a static `0`); the newsletter form; and
the currency selector (it only *stores* the choice — prices stay in their base
currency, no conversion).

**Not built yet** (later phases): database, product data model, cart, checkout,
currency conversion, dashboard.

## Content rules

Only invented product/collection names and generic imagery. No real clubs, crests,
national teams, federations, sponsors or sportswear brands anywhere.
