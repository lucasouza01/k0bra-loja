# K0bra — project guide

K0bra is a global streetwear store with its own football-lifestyle designs. This
repo is a **Next.js (App Router, TypeScript)** app styled with **Tailwind CSS v4**
and localised with **next-intl**. It is built to run on a **standard Node server**
(`next build` + `next start`, e.g. Hostinger) — not a serverless-only target.

> There was no `CLAUDE.md` in the repo when Phase 1 began, so this file was
> created to record the brand and technical decisions. Keep it current as later
> phases land.

## Brand & design system

Elegant **monochrome dark** theme. Near-black surfaces, warm off-white text, a
**pure-white accent used sparingly** for emphasis and CTAs — no coloured accents;
colour comes only from product imagery. Nike-style layout: oversized **heavy
grotesque** uppercase headlines, a full-bleed hero, horizontal product carousels,
1px borders, **zero radius** (buttons included — no pills), very subtle film
grain. Tokens live in
`src/app/globals.css` under Tailwind's `@theme` (so they are both utilities and
CSS variables):

| Token                | Value       | Use                                     |
| -------------------- | ----------- | --------------------------------------- |
| `--color-ink`        | `#0c0c0d`   | page background (near-black)            |
| `--color-ink-800`    | `#161618`   | cards / raised surfaces                 |
| `--color-bone`       | `#ece8e0`   | primary text (warm off-white)           |
| `--color-bone-dim`   | `#9a948a`   | secondary text + eyebrows               |
| `--color-bone-faint` | `#847f76`   | tertiary text (AA-safe on ink)          |
| `--color-accent`     | `#ffffff`   | primary accent / CTA fill — sparingly   |
| `--color-accent-dim` | `#d7d3ca`   | accent hover/pressed                    |
| `--color-accent-muted`| `#b0aba1`  | neutral grey chip (e.g. sale badge)     |
| `--color-line`       | `#242427`   | 1px borders                             |

> History: Phase 1 shipped with a venom-green/terrace-orange accent; it was
> changed to this monochrome scheme on request. The old `venom`/`terrace` token
> names were renamed to `accent`/`accent-muted`.

Typefaces (via `next/font`, see `src/lib/fonts.ts`):
**Archivo** (800/900) → heavy grotesque display headlines (`font-display` / `.display`),
**Inter** → body/UI (`font-sans`),
**JetBrains Mono** → prices & technical labels (`font-mono`).

The wordmark is text-based **K0bra** — the `0` is a graphic detail (rendered in
the pure-white accent, a subtle brightness lift over the off-white text).

## Conventions

- **Reusable UI** in `src/components/ui`: `Button`, `ProductCard`, `SectionHeader`,
  `Badge`, `Container` (plus `Icons`). Compose pages from these.
- **Layout** in `src/components/layout`, **home sections** in `src/components/home`.
- **All user-facing copy lives in `messages/{en,pt,es,fr}.json`.** Never hardcode
  display strings in components. Brand lines (the wordmark, the hero headline
  "Legends Never Fade.") stay in English across all locales.
- **i18n**: locales `en` (default, unprefixed), `pt`, `es`, `fr`. Config in
  `src/i18n/*`, locale detection in `src/proxy.ts`. Use the locale-aware `Link`
  from `src/i18n/navigation.ts`, never `next/link`, for internal links.
- Mobile-first, semantic HTML, keyboard-accessible, AA contrast.

## Content rules (important)

Use **only invented product/collection names and generic imagery**. No real
clubs, crests, national teams, federations, sponsors or sportswear brands
anywhere in copy, data or assets.

## Scope boundaries (as of Phase 1)

Built: scaffold, brand/design system, global layout, localised homepage with
**static placeholder data** (`src/data/placeholder.ts`), placeholder legal pages.

**Not yet built** (do not add unless the phase calls for it): database, product
data model, cart logic, checkout, currency conversion, dashboard. The
language/currency selector only *stores* the choice; prices are shown in their
base currency without conversion.

## Commands

```bash
npm run dev     # local dev server (http://localhost:3000)
npm run build   # production build
npm run start   # serve the production build
npm run lint    # eslint
```
