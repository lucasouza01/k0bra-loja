# K0bra — project guide

K0bra is a **premium football-jersey storefront** with its own original brand
identity (Nike-inspired *principles* only — no real clubs, crests, federations,
sponsors, brands, logos or licensing claims anywhere). This repo is a
**Next.js (App Router, TypeScript)** app styled with **Tailwind CSS v4** and
localised with **next-intl**. It runs on a **standard Node server**
(`next build` + `next start`, e.g. Hostinger / Vercel).

> This file records the brand and technical decisions. Keep it current as the
> project evolves. (The design direction moved from an early dark streetwear
> concept to this light, premium football-jersey store on request.)

## Brand & design system

Premium, editorial, **light**: porcelain / off-white surfaces, charcoal text,
restrained neutral greys. **Monochrome UI — the only "accent" is charcoal black**
(CTAs, emphasis); all colour comes from the **jerseys**. Generous whitespace, 1px
dividers, minimal borders, **zero radius**, no heavy shadows or gradients. Tokens
live in `src/app/globals.css` under Tailwind's `@theme` (utilities + CSS vars):

| Token                 | Value     | Use                                  |
| --------------------- | --------- | ------------------------------------ |
| `--color-paper`       | `#f6f5f1` | page background (porcelain)          |
| `--color-card`        | `#ffffff` | product cards                        |
| `--color-cloud`       | `#eceae3` | product-image backdrop / panels      |
| `--color-ink`         | `#141414` | charcoal: text, buttons, dark bands  |
| `--color-fg`          | `#141414` | primary text                         |
| `--color-mute`        | `#595953` | secondary text                       |
| `--color-faint`       | `#76756e` | tertiary text                        |
| `--color-on-ink`      | `#f6f5f1` | text on charcoal surfaces            |
| `--color-line`        | `#e2e0d8` | 1px dividers on light                |
| `--color-line-strong` | `#141414` | outlined buttons / emphasis dividers |

Helpers: `.display` (heavy grotesque uppercase headline), `.eyebrow` (mono
label), `.no-scrollbar`. Typefaces via `next/font` (`src/lib/fonts.ts`):
**Archivo** (800/900) → display, **Inter** → body/UI, **JetBrains Mono** →
prices & labels. Wordmark is text-based **K0bra** (`tone` prop for dark bands).

### Imagery — important

There are **no product photos**. Jerseys are drawn by a parametric SVG,
`src/components/ui/JerseyGraphic.tsx`, from each product's `colorway`
(`primary`, `secondary`, `number`, `numberColor`, `pattern`:
plain/stripes/hoops/sash/halves). This keeps imagery original and on-brand. Team
crests in the discovery section are initials-in-a-circle. If real product photos
arrive later, swap the graphic for `next/image` inside `JerseyCard`.

## Conventions

- **Reusable UI** in `src/components/ui`: `Button`, `JerseyCard`, `JerseyGraphic`,
  `SectionHeader`, `Badge`, `Container`, `Icons`.
- **Layout** in `src/components/layout` (Navbar, MobileMenu, AnnouncementBar,
  Footer, Wordmark, LocaleSwitcher, NewsletterForm); **home sections** in
  `src/components/home` (Hero, CategoryGrid, FeaturedJerseys, FeaturedTeams,
  RetroEditorial, LatestArrivals, BrandStatement).
- **All user-facing copy lives in `messages/{en,pt,es,fr}.json`.** Never hardcode
  display strings. Brand lines (the wordmark, the hero headline "Built for the
  love of the game.", the footer brand line) stay English in every locale.
- **Data** is static mock data in `src/data/catalog.ts` (invented teams, jerseys,
  categories, colourways). Nav + routes in `src/lib/nav.ts`.
- **i18n**: `en` (default, unprefixed), `pt`, `es`, `fr`; detection in
  `src/proxy.ts`. Use the locale-aware `Link` from `src/i18n/navigation.ts`.
- Nav: **New Arrivals · Jerseys · Clubs · National Teams · Retro**; right side
  Search / Account / Bag (bag counter is a static `0`).
- Mobile-first, semantic HTML, keyboard-accessible, AA contrast, reduced-motion
  respected, no horizontal overflow.

## Content rules (important)

Only **invented** team/nation/jersey names and **original** imagery. No real
clubs, crests, national teams, federations, sponsors, sportswear brands or logos.
No claims about official licensing, authenticity, stock or product performance.

## Scope (visual storefront phase)

Built: design system, layout, localised homepage (7 sections), listing pages
(`/new-arrivals`, `/jerseys`, `/clubs`, `/national-teams`, `/retro`, `/training`),
placeholder legal/help pages — all from static mock data.

**Not built** (do not add unless asked): product database/backend, product detail
pages, real cart/bag, checkout, payments, auth/accounts, inventory, orders. The
bag counter stays a visual `0`; product cards link to their listing as a stand-in
for a future PDP.

## Commands

```bash
npm run dev     # local dev (http://localhost:3000)
npm run build   # production build
npm run start   # serve the production build
npm run lint    # eslint
```
