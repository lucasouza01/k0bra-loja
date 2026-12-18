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

**Dark only** (storefront, per the owner): `<html data-theme="dark">` is set
in the root layout — there is no theme toggle, no stored choice and no
OS-preference switch. `globals.css` keeps the light tokens as the base and
flips them under `:root[data-theme="dark"]` (`ink` → light so text/solid
buttons read on dark; surfaces go dark). Sections that carry `.band`
(announcement bar, hero, editorial bands, footer) pin the light-mode tokens for
their subtree. Admin keeps its own look via the `.admin` scope. (The light/brand
table above documents the base tokens.)

Helpers: `.display` (heavy grotesque uppercase headline), `.eyebrow` (mono
label), `.no-scrollbar`, `.band` (always-dark section), `.marquee` (announcement). Typefaces via `next/font` (`src/lib/fonts.ts`):
**Archivo** (800/900) → display, **Inter** → body/UI, **JetBrains Mono** →
prices & labels. Wordmark is text-based **K0bra** (`tone` prop for dark bands).

### Imagery — important

Products can carry **real photos** — a gallery `Product.images` (front, back,
detail…) with `Product.imageUrl` as the primary (first image, used on cards).
Images are added by URL or uploaded to **Vercel Blob** (`/api/admin/upload`,
needs `BLOB_READ_WRITE_TOKEN`; falls back to URL-paste when absent) via
`ImageGalleryField`. The PDP shows switchable thumbnails when there are 2+
photos. `galleryImages()` in `catalog.ts` resolves the list.
The single-image `ImageField` (reviews, categories, storefront) shrinks a
photo over 4 MB (or not JPEG/PNG/WebP) in the browser before upload — Vercel
refuses bodies over ~4.5 MB — and takes a **page link** too (TikTok carousel,
shop, Pinterest…): "Buscar fotos" → thumbnails → the picked one is saved to
Blob (`image-link-actions.ts`, `src/lib/link-photos.ts`, same safe fetchers
as the Instagram import). A page link is never submitted as the image.
Uploads go through `saveSiteImage` (`src/lib/site-image.ts`): Blob when its
key works, else the database (`TikTokMedia` kind `site`, never cleaned up,
served at `/api/tiktok/media/<id>.jpg`) — so uploading never depends on Blob.
`src/components/ui/ProductImage.tsx`
renders the photo when present and otherwise falls back to the parametric SVG
`JerseyGraphic.tsx` (drawn from the `colorway`: `primary`, `secondary`,
`number`, `numberColor`, `pattern`). Real images use a plain `<img>` (any host,
no `remotePatterns` config). Categories also carry an optional `imageUrl`
(collection banner on the listing pages). Still no stock photos of real brands —
imagery is either the store's own uploads or the generated graphic.

## Conventions

- **Reusable UI** in `src/components/ui`: `Button`, `JerseyCard`, `JerseyGraphic`,
  `SectionHeader`, `Badge`, `Container`, `Icons`.
- **Layout** in `src/components/layout` (Navbar, MobileMenu, AnnouncementBar,
  Footer (card + inner links card), Wordmark, LocaleSwitcher). **Home** is composed in
  `[locale]/(store)/page.tsx` from real catalogue data via `src/lib/home.ts`
  (`getHomeData`): Hero → modern classics (`ProductRail`) → `TeamCrests` (real
  featured clubs/nations) → `NationsRail` (16 nations) → retro rail → mid
  `EditorialBand` → specials → windbreakers → `RecentlyShipped` (mock-labelled,
  no fabricated reviews) → `OurStory`. Copy in the `home` message namespace.
- **All user-facing copy lives in `messages/{en,pt,es,fr}.json`.** Never hardcode
  display strings. Brand lines (the wordmark, the hero headline "Built for the
  love of the game.", the footer brand line) stay English in every locale.
- **Data** now lives in **PostgreSQL** (Prisma). `src/data/catalog.ts` holds the
  types + constants (SIZES, PATCH_OPTIONS, FILTERS, CAT_SLUG); the **DB seed is the
  owner's real catalogue** in `src/data/real-catalog.ts` (`REAL_PRODUCTS`, 429
  shirts derived from their product export — season/category/colourway derived,
  collection/league left to the taxonomy). `products.ts` + `prisma/seed.ts` seed
  from it (only when the product table is empty). An existing live DB keeps its
  data — use the admin **Products → Import CSV → Replace catalog** to swap it.
  The storefront reads products via `src/lib/products.ts`. Nav in `src/lib/nav.ts`.
- **i18n**: `en` (default, unprefixed), `pt`, `es`, `fr`; detection in
  `src/middleware.ts`. Use the locale-aware `Link` from `src/i18n/navigation.tsx` (prefetch off by default).
- Nav (`NAV_LINKS`, Dec 2026 audit): **Retro · National Teams (/nations) · Clubs ·
  Special Editions · Windbreakers**; right side Search / Account / Bag (live
  count, opens the cart drawer). Home "Featured now" opens on the Retro tab
  (most real orders are pre-2010 shirts); hero CTA → /retro + a value line.
- Mobile-first, semantic HTML, keyboard-accessible, AA contrast, reduced-motion
  respected, no horizontal overflow.

## Content rules (important)

The store now runs the **owner's real product catalogue** (real club/nation shirt
names, imported from their shop — see the seed below). **Imagery is still only the
store's own uploaded photos or the generated `JerseyGraphic`** — never third-party
crests, sponsor marks or brand logos — and the UI makes **no claims about official
licensing, authenticity, stock or product performance**. (The original demo used
invented names; that invented seed has been removed.)

## Shopping experience (frontend-only)

Built on static mock data (`src/data/catalog.ts`, **17 jerseys**):

- **Catalog** with instant client-side category filter pills (`ProductCatalog`,
  directly beneath the hero). Listing pages at `/new-arrivals`, `/jerseys`,
  `/clubs`, `/national-teams`, `/retro`.
- **Product detail** at `/product/[slug]`: gallery, size (S–2XL), patch
  (none/local/continental, free), **personalization** (printed name + number,
  like a real player — a flat **+€3** surcharge, shown transparently and
  re-validated server-side at checkout, never a fabricated claim), quantity,
  size-guide modal, Add to Bag, Quick Buy, FAQ accordion, "You May Also Like".
  Personalization constants/sanitisers live in `catalog.ts`
  (`PERSONALIZATION_EUR`, `sanitizeShirtName/Number`); cart price via
  `lineUnitPrice`; stored on `OrderItem.nameOnShirt/numberOnShirt`.
- **Kit selector (photo-driven)**: on the PDP, when a product has multiple image
  pairs the customer picks the kit like size/patch. Photos are read as pairs
  (front+back): 2 → no selector, 4 → Home/Away, 6 → +Third, 8 → +Fourth. Picking
  a kit jumps the gallery to that kit's front image (index `i*2`); the active kit
  is derived from the shown image. The choice rides the cart line as `kitChoice`
  and is re-validated into `OrderItem.kit` at checkout. So image ORDER in the
  product gallery matters: Home front, Home back, Away front, Away back, …
- **Sale price**: optional `Product.salePriceEur`; when set below `priceEur` the
  product shows a **SALE** badge + struck-through original on cards and the PDP.
  Helpers `isOnSale` / `effectivePrice` / `salePercent` in `catalog.ts`; the
  effective price feeds the cart and is re-validated server-side at checkout.
- **Cart/bag**: client-only store in `src/cart/` (`store.ts` +
  `useCart()` via `useSyncExternalStore`, localStorage-backed — **not** a secure
  or server-validated cart). Mini-cart drawer in `src/components/cart`.
- **Checkout** at `/checkout`: shipping form, delivery options, order summary.
  Placing an order **creates a real PENDING/unpaid order in the DB** (prices are
  re-validated server-side in `checkout/actions.ts`). **No payment integration** —
  this is stated clearly and **no payment is ever simulated**.
- `/track-order` (labelled placeholder), `/faq`, `/size-guide`, `/about`, and a
  mock-labelled "Recently Shipped" homepage section.
- **Recently ordered** (`/recent`, linked in the footer): a "shop the look" of
  recent store orders. The snapshot lives in `src/data/recent-orders.ts` (imported
  from the shop's order export — **no customer names/emails/addresses**, only
  order number, date, status, items, total; cancelled orders are excluded).
  `src/lib/recent.ts` (`getRecentOrders`) matches each item by **normalised name**
  to a live catalogue product so matched items get a quick **Add to bag** (default
  = first in-stock size) + **Add all to bag**; unmatched names show without a buy
  button (`RecentOrderCard`). Matching depends on the live catalogue actually
  containing those product names.

### Honesty rules (keep these)

Do **not** fabricate licensing claims, real reviews, real orders, delivery
confirmations, inventory availability, delivery times, charges, or successful
payments. Mock data must stay labelled as such. Validate configs/prices/
inventory server-side if/when real functionality is added.

**Customer accounts** (storefront): sign up / sign in at `/account/login`
(`AccountPortal`, owner's reference image Dec 2026: one frosted-glass card
centred under a soft light beam — wordmark, title + one line, filled fields
with placeholders (sr-only labels), light button, "No account? Create
account" switch; no Google sign-in or "forgot password" since neither exists); the dashboard at `/account` shows the
customer's details + **their own order history**. Auth is a signed HttpOnly JWT
cookie (`k0bra_session`, `jose`, `src/lib/user-auth.ts`), separate from the admin
cookie; passwords are scrypt-hashed (Node `crypto`, no deps) in `src/lib/users.ts`
(`User` model). Orders link to the buyer via `Order.userId`, set **server-side**
from the session at checkout (guests stay null). `getUserOrders(userId)` filters
strictly by id — never email — so accounts are isolated. Nav "Account" links to
`/account` (redirects to the portal when logged out).

**Still not built** (do not add unless asked): real carrier/shipping
integration, SMS, certified invoicing, email verification / password reset,
abandoned-*cart* recovery (the bag is browser-only), chatbot, back-in-stock
alerts, birthday coupons, returns portal, admin management of customer accounts.

## Automations & email

`src/lib/automations.ts` is the single place for store automations (registry
`AUTOMATIONS`, per-rule on/off via the `auto.<key>` Setting, managed in
Admin → Automations with a live email log, "send test" and "run daily now").

- **Email** goes through Resend over plain `fetch` (`src/lib/email/provider.ts`,
  env `RESEND_API_KEY` + `EMAIL_FROM`). **Without a provider nothing is sent** —
  each attempt is written to `EmailLog` as `skipped`, never faked. Templates in
  `src/lib/email/templates.ts`; copy lives in the `emails` message namespace
  (en/pt/es/fr) and is sent in the language stored on `Order.locale` /
  `User.locale`.
- **Exactly-once**: `dispatch()` claims the unique `(kind, refKey)` row in
  `EmailLog` before sending, so replayed webhooks / repeated cron runs never
  double-send; a failed send releases the claim so the next run retries.
- **Event rules**: welcome (sign-up), order received (order placed with no
  gateway), order & payment confirmation (order → PAID via
  `markPaidByRevolutId` in the webhook or admin), shipped (+ tracking/carrier),
  delivered, team new-order notice.
- **Always change order status through `changeOrderStatus()`** (not a raw
  update): it stamps `paidAt` / `deliveredAt`, syncs stock and fires the emails.
- **Stock sync**: paid-like status → stock deducted per size once
  (`Order.stockDeducted`); CANCELLED / REFUNDED → restored.
- **Daily cron** `/api/cron/daily` (Vercel Cron, `vercel.json`, guarded by
  `CRON_SECRET`): abandoned-checkout reminder (PENDING with a Revolut id, 1–72 h,
  one per customer per week, skipped if they paid on a later attempt), review
  request (5 days after DELIVERED), win-back (60 days, **only**
  `User.marketingOptIn`, signed unsubscribe link → `/api/unsubscribe`), daily
  sales + low-stock report to the team.
- **Paid vs unpaid** (`src/lib/order-state.ts`): an order only counts as an
  ORDER once paid (`REAL_ORDER_WHERE`); PENDING (and CANCELLED-never-paid) are
  **unpaid checkouts** (`UNPAID_WHERE`) — never in order counts, the Overview,
  Customers, Analytics or the customer's account history; they live in Admin →
  Orders → **Unpaid** with the reminders sent. `listOrders(view)` takes
  "orders" (default) | "unpaid" | "all". The bell counts PAID/PROCESSING.
- **Payment reminders** (`abandoned-checkout` key): steps ~1 h / 24 h / 72 h
  (within 7 days, newest unpaid per customer, refKey `<order>#<step>`); step 3
  sets the order's shipping to 0 ("FREE-SHIPPING" in `recoveryCode`). The CTA
  is a signed pay link (`src/lib/pay-link.ts` → `/api/pay/[order]`) that reuses
  the open Revolut payment or creates one for the current total. Runs from the
  daily cron AND `after(runPaymentRemindersIfDue)` in the store layout
  (throttled to 10 min via the `job.paymentReminders.lastRun` Setting). The
  webhook also matches by our order number (`merchant_order_ext_ref`).
- **Consent**: marketing email needs the explicit opt-in checkbox at sign-up;
  transactional email never depends on it. DEMO orders never trigger anything.

## Affiliates (Instagram revshare) — admin module 22

Partner programme for football-edit Instagram pages (3k–100k followers). Rules
in `src/data/affiliate.ts` (`AFFILIATE`): **20% off** for followers with the
page's code, **€8 per paid order** with it, released **14 days after payment**,
paid on **day 5** of the month once **≥ €16**, `?ref=` link keeps the code for
**30 days**.

- **Commissions are derived, never stored per order** (`src/lib/affiliates.ts`):
  paid-like orders (`PAID_LIKE` from `automations.ts`) whose `discountCode` is the
  partner's code; CANCELLED/REFUNDED drop out on their own; orders from the
  partner's own email and DEMO orders never count. Payouts are manual records
  (`AffiliatePayout`) — the owner pays outside the store. Ending a partner for
  fraud (`forfeited`) voids unpaid commission; pausing/ending disables the code.
- **Ref link**: `RefCapture` (store layout) reads `?ref=`, counts one anonymous
  visit per browser per day (`AffiliateVisit` daily counter, no visitor data) and
  applies the code to the bag. One promo at a time (no stacking).
- **Partner page** `/partner/[token]` (unlisted, `noindex`, robots-disallowed, not
  in nav/footer): rules must be accepted first; then code + link + ready caption,
  performance (today · yesterday · 7d · 30d · month · all, vs previous period,
  per-day bars — `PerformancePanel`), paid-order count and next payment
  (amount + date), payout details form. **Never per-order values or customer
  data.** Copy in the `partner` namespace.
- **Admin** `/admin/affiliates`: **CRM** (Today queue / Board / List; `Prospect`
  + `ProspectEvent` timeline, `src/lib/prospects.ts`), **Replies** (`ReplyTemplate`,
  12 seeded answers ×4 locales, `src/lib/replies.ts`), **Partners** (ranking,
  detail with welcome DM + stats), **Payouts**. DM/follow-up/welcome templates in
  the `outreach` namespace (`src/lib/outreach-text.ts`). The DM never mentions
  Revolut or free shirts.
- **DMs are always sent by a person** — "Copy & open DM" copies the draft and
  opens `ig.me/m/<handle>`. Do not add automated Instagram messaging (against
  Instagram's rules; risks the store account). One follow-up after 5 days, then
  "No reply". Daily queue ramps 20 → target (default 50, `aff.dailyTarget`
  Setting) +10/week; logging an Instagram warning halves it for 7 days.
- **Agent** (`src/lib/outreach-ai.ts`, `src/lib/discovery.ts`, `src/lib/claude.ts`,
  model `claude-opus-5-5`): drafts replies + suggests a stage (owner confirms),
  memorable code ideas, personal DM openings, and **discovery** via Claude web
  search (button + daily `/api/cron/discover`, tops up when < 2 days of DMs wait).
  Optional Meta Business Discovery (`src/lib/instagram.ts`, `META_ACCESS_TOKEN` +
  `META_IG_USER_ID`) gives real followers/engagement/last post. Without
  `ANTHROPIC_API_KEY` everything falls back to rules + the saved answers (no
  "AI" label either way, per the owner). Americas pages are scored lower, not
  excluded.

## Dec 2026 audit fixes (owner approved "faça todas as correções")

- **Images**: `/api/img?w=<240|360|480|720|1080|1600>&u=<url>` resizes the
  store's own Shopify CDN photos (prefix `RESIZABLE_PREFIX` in `src/lib/img.ts`
  only — not an open proxy) to WebP with sharp, CDN-cached a year; on failure
  302 to the original. `imgProps(url, sizes)` gives src/srcSet/sizes; used by
  `ProductImage` (prop `sizes`, `eager`), the PDP gallery and the home/listing
  banners. Other hosts pass through unchanged.
- **PDP (mobile)**: shorter top, sticky "Choose size / Add to Bag" bar
  (IntersectionObserver on the buy buttons), size help → WhatsApp, national
  shirts imported as "club" show the national category (`isCountry`).
- **Descriptions**: `src/data/product-copy.ts` (server-only, EN+PT by slug,
  written in the audit) is shown when the DB description is empty or the seed
  placeholder "<title> football shirt."; an admin description always wins.
- **Title typos**: one-off `fixCatalogTitlesOnce` (`src/lib/catalog-fixes.ts`,
  `catalog.titlefix.2026-12-10`, run via `after()` in the store layout) fixes 11
  titles (Athetic → Athletic, Hamburgo, Rome → Roma, Villareal, Wolfsburgo,
  double spaces) only where the title is still the old one. Slugs unchanged.
- **SEO**: `src/lib/seo.ts` — `SITE_ORIGIN` (www; a bare `k0bra.store`
  SITE_URL is promoted), `alternatesFor(locale, path)` (canonical + hreflang)
  on home, listings, team/league pages and the PDP; PDP meta description +
  Product JSON-LD (price = effective price, availability from stock). Sitemap
  lists every locale as alternates + teams/leagues; robots `Host` on www.
- **Sale marks**: the permanent €80 → €45 "SALE / −44%" was hidden by default (turned on 12 Dec 2026, see "Import + full prices")
  (`.sale-ui` + `<main data-sale>`; Admin → Storefront → "Preços riscados /
  SALE", Setting `showSaleMarks`). Display only — prices never change.
- **Bag/checkout**: `FreeShipBar` ("Add €X more for free shipping", same rule
  as `shippingCentsFor`, respects free-ship codes) in the drawer and checkout;
  `BagSuggestions` ("Complete the look": 3 picks from `recommendAction`, one
  tap adds the same size). Checkout: country is a select (`CountrySelect`,
  pre-picked from the IP country), optional phone → `Order.phone` (admin order
  detail shows it). Delivery notes match the shipping policy (1–3 business days
  + usually 2–4 weeks; Express same business day); `DeliveryTimeline` uses
  +1…3 / +14…28 days. "Free returns" → "30-day returns" (the policy has no free
  returns). No "designed in-house" / "original design" claims anywhere.
- **Reviews from customers**: the review-request email has a signed link
  (`src/lib/review-link.ts`, HMAC like `pay-link.ts`) → `/review/<order>?t=`
  (noindex, robots-disallowed; SHIPPED/DELIVERED orders only; one review per
  product per order). Saved **hidden** with `Review.orderNumber`; the owner
  publishes it in Admin → Reviews ("Cliente · <order>" badge). "Editar" on
  each review (`updateReview`): the owner's own reviews change fully; a
  customer's keeps their text, name and stars — only product + photo change.
- **Reviews section** (rebuilt Dec 2026, home + PDP + /recent):
  `ReviewSection` (server: eyebrow, title, average + count) → `ReviewWall`
  (client, owner's reference image Dec 2026: staggered masonry — 2 columns on
  phones (2nd starts lower), 3 from tablet up (≥640 px, middle starts higher);
  explicit columns filled shortest-first (`split`), both layouts rendered and
  one hidden by CSS; compact cards below desktop (lg). Cards —
  stars, title, full text, the customer photo when there is one, small round
  avatar (review photo → shirt photo → initial) + name, "Verified purchase"
  only when the review came from an order link, links to the shirts. A wall
  taller than 640 px starts collapsed with a bottom fade + "See all reviews
  (N)"; the height limit sits on a wrapper). EVERY published review shows: `matcher()` in
  `src/lib/reviews.ts` finds the product (exact title/team → slug → closest
  title containing the name); no match = card without link. A review can
  name **several shirts** (`Review.moreProducts` + `productName` = first;
  admin `ProductNamesField` "+ Produto", catalogue suggestions via a
  datalist, max 8): the card links each; the PDP counts it
  as "own" when any of them is this product. The PDP uses
  `getReviewsForProduct` → `{own, others}`: own first, summary counts only
  own ("Reviews of this shirt"). Hidden when there are no published reviews.
- **PDP order** (owner, Dec 2026): product info (the **description is not
  shown**; it still feeds the meta description + JSON-LD) → Recommended for
  You → short FAQ (`PDP_FAQ`, 5 questions, `FaqAccordion compact`, all closed,
  "All questions" → /faq) → reviews → footer. The mobile sticky buy bar also
  hides while the footer is on screen. Buy box kept calm (owner, Dec 2026):
  on phones the photo is a full-bleed square (`object-cover`); under the
  title only season (if not already in it) · category — no kit word (it read
  like a breadcrumb); small muted labels, sentence-case option buttons, sizes
  in a 5-column grid, name & number behind "Personalise · +€3" (opens the two
  fields), a 56 px Add to Bag; payment icons centred.
- **Footer** (owner's reference image, Dec 2026): a charcoal card floating on
  the page with a darker inner card: logo (spinning-logo GIF if set, else the
  wordmark) + brand line + social icons (Instagram @k0braclub, TikTok
  @k0braclub, YouTube @K0bracclub — `SOCIAL_LINKS` in `nav.ts`, owner 12 Dec
  2026) on the left, Shop / Support / Legal columns, then ©,
  company line, currency and language. No CTA block (owner removed it) and no
  oversized "K0BRA" band.
- **Scratch popup** waits for the cookie choice, 2+ page views and never opens
  on a product page. **Language hint**: on the English store a browser in
  pt/es/fr gets one dismissible bar (copy in the target language,
  `LanguageHint`) — never an automatic switch.
- Owner actions left: replace the hotlinked Pinterest hero image with an own
  photo.

## UI/UX pass (owner, 18 Dec 2026: "auditoria e melhoria completa da UI/UX")

- **Instant search**: `SearchBox` (navbar + mobile) shows up to 6 suggestions
  while typing (debounced 220 ms) from `GET /api/search?q=` →
  `suggestProducts()` in `products.ts` (`famousFirst` order, sold-out last;
  CDN-cached 5 min). "See all results" → `/search` (`searchProducts`, same
  matching, cached catalogue). The /search page itself uses `suggest={false}`.
  Matching (`src/lib/search-terms.ts`): every word must match title/team/
  collection/league/kit, accent-insensitive (`fold`), directly or via
  `ALIASES` — nicknames ("barca", "spurs", "man utd", "atleti", "psg") and
  PT/ES/FR country names ("brasil", "alemanha", "holanda", "japão"…); filler
  words like "camisola"/"camiseta" are ignored. Add new aliases there.
- **Product cards** (`JerseyCard`): the team name + price sit **below** the
  photo (they used to overlay it and were hard to read on full-bleed photos).
- **PDP**: under the payment icons a short list — stock dot, "Free shipping
  over €90" (→ /shipping, same `FREE_SHIPPING_OVER`), "30-day returns"
  (→ /returns), "Secure payment via Revolut". Facts from the policies only.
- **Bag drawer**: slide-in + fade (`.drawer-in` / `.fade-in` in globals.css,
  off under reduced motion), promo code behind "Have a promo code?"
  (`PromoForm collapsible`), Subtotal only shown when a discount applies,
  empty bag → "Shop retro shirts" CTA. Small phones (owner, 18 Dec 2026):
  tighter paddings below `sm`, 48 px Checkout, one meta line per item
  ("Size M · Home · 02/03", patch only when chosen), a trash icon instead of
  "Remove item", "Continue shopping" only on screens ≥ 740 px tall (the ✕
  and the backdrop close it), safe-area bottom padding. PDP grid is
  `grid-cols-1` on phones (was 4 px wider than a 320 px screen).
- **Mobile menu**: help links (size guide, shipping, returns, track, FAQ,
  contact) from `FOOTER_SUPPORT`.
- Phones: form fields are 16 px so iOS doesn't zoom on focus.
- A price sort on listings was tried and dropped (almost every shirt costs
  the same).

## Shop-by-collection covers (owner, 18 Dec 2026)

The home "Shop by collection" cards (`CategoryPills`: Retro · National ·
Special · Windbreakers) take their cover from `src/lib/collection-covers.ts`:
by default the collection's **most famous shirt** — the first photographed
product of `famousFirst(getProductsForListing(slug), sales)`, i.e. what the
listing page opens with — never repeating a shirt used by an earlier card.
Admin → Storefront → **"Capas das coleções"** (`CollectionCovers.tsx`, at the
top) changes it per card: Automático · one of the 8 most famous shirts
(thumbnails) · another shirt of that collection by name (datalist) · an own
photo (`ImageField`). Stored as the Setting `cover.<key>`: absent = auto,
`p:<slug>`, `img:<url>`; a picked shirt that leaves the collection falls back
to auto. The old `catImg*` settings are no longer read (only offered as the
starting value of "Outra foto").

## Promoção 3 por €120 (owner, 12 Dec 2026)

Automatic, no code: every full group of 3 units in the bag costs €120 (base
effective prices; the +€3 personalisation stays on top; dearest units grouped
first, a group already ≤ €120 gives 0). Helpers `BUNDLE`, `bundleOn`,
`bundleDiscountEur`, `bundleMissing`, `bestDeal` in `catalog.ts`; the bag uses
`cartDeal(state, bundle)` (`store.ts`), `placeOrder` re-computes it from DB
prices. **Never stacks**: the larger of the code and the bundle wins (tie →
the code, so affiliate 20% keeps its commission); when the bundle wins the code
is ignored (no redemption, no code free shipping) and the order stores
`discountCode` "3X120". Shown as "3 por €120 −€X" in the bag and checkout, a
"Junta mais N peças…" hint in the bag, and it leads the announcement bar.
On/off: Admin → Storefront → "Promoção 3 por €120" (Setting `bundle3for120`,
on unless "off"); the layout/checkout pass the flag as a `bundle` prop.

## Import + full prices (owner, 12 Dec 2026)

- **16 new shirts** (26/27 season + 4 specials, from the owner's Shopify
  export) in `src/data/import-2026-12.ts`, created once by `importDec2026Once`
  (`catalog-fixes.ts`, claim `catalog.import.2026-12-12`; an existing slug is
  left alone). Photos = the owner's, **background removed** (BiRefNet-lite,
  transparent WebP ≤1080 px) in `public/products/2627/<slug>-<n>.webp`,
  front/back pairs per kit. Stock 5 per size like the rest.
- **Full prices** (`applyFullPricesOnce`, claim `catalog.prices.2026-12-12`):
  every product selling at €45 keeps `salePriceEur` 45 (the price paid never
  changed) and gets `priceEur` €85, or **€120** for iconic retro shirts
  (`ICONIC_KITS` team + year, retro, not GK/outerwear — 27 shirts) or **€79**
  for specials (`fullPriceTier`). Then (same day) the owner asked for the
  struck-through full price + the discount %: `showSaleMarksOnce` (claim
  `catalog.salemarks.2026-12-12`) set `showSaleMarks` on once; cards now show
  "−47%" instead of "Promo", the PDP "Promo −47%" + struck price. The owner
  was told about the EU rule (a struck price must be the lowest of the last
  30 days); Admin → Storefront turns it off. Old values in the
  `catalog.prices.backup.2026-12-12` Setting (`{id: [priceEur, salePriceEur]}`)
  to undo; counts in `catalog.prices.result.2026-12-12`. Both run from
  `after(catalogDec2026Once)` in the store layout.

## Dec 2026 improvement pass (owner away: "trabalho real", 11 Dec 2026)

- **Photo-less products last**: `famousFirst` puts products without a photo
  after all photographed ones; every home rail in `getHomeData` sorts them
  last too (`noPhoto` / `photosFirst`), so a drawn shirt never leads a rail.
- **Listings "Mostrar mais"**: `[listing]` and `/collection/[slug]` show 24 per
  step; `?page=n` is cumulative (first n×24) and `LoadMore`
  (`src/components/collections/LoadMore.tsx`, replaces the old `Pager`) shows
  "A mostrar X de Y" + a link to page n+1 with `scroll={false}` (no client JS).
  Copy: `collections.showing` / `collections.loadMore`.
- **Admin in Portuguese**: module titles/blurbs and status labels
  (`admin-nav.ts`), sidebar groups, topbar ("Sair"), Overview, Orders and the
  Products list. Order statuses show via `STATUS_PT` (`order-status.tsx`) —
  the stored value stays the English key. Other module pages are still English.
- **Overview**: "Hoje" row (encomendas/receita vs ontem, checkouts por pagar
  hoje, por enviar) → hero + **Por fazer** checklist (por enviar, por pagar,
  avaliações de clientes por publicar `countReviewsToPublish`, sem stock, stock
  baixo, produtos sem foto `countWithoutPhoto` → `/admin/products?photos=0`;
  0 = ✓) → all-time totals. The old second row of tiles (duplicates of the
  checklist) was removed.
- **Orders**: quick filters `?f=` tofulfil · shipped · delivered · closed (with
  counts; the bell links to `?f=tofulfil`); on phones each order is a card
  (number, customer, total, date, units, status select, Abrir).
- **Products list**: 60 per page (`PER_PAGE`, `?page=`, keeps `q` / `photos`);
  Category/Kit/Season/Photos/Status columns hide on small screens.
- Checkout summary: item name wraps (2 lines) instead of being cut.
- Testing note: Playwright screenshots inject `caret-color: transparent` into
  inputs, which shows as a hydration warning on /admin/inventory — not a bug.

## Fotos Kore — admin module 24 (owner, 11 Dec 2026)

`/admin/kore` (sidebar → Mais → Catálogo): the 224 Kore shirts the store
doesn't have (snapshot in `src/data/kore-missing.ts`, page 1 of their shop,
compared on 11 Dec 2026; regenerate the file to refresh). Photos stay on
Kore's Shopify CDN (`KORE_CDN`, CORS `*`), fetched as JPEG via `koreJpg()`
(`?format=jpg&width=1080`). Same download scheme as the TikTok tab: each card's
"Descarregar (N)" and "Descarregar todas (N fotos)" (follows the filters) build
JPG files with random names (`randomName`) and hand them to `PhoneFiles auto`
(real download links, one by one, no confirmation per photo; "Guardar na
galeria" on request). It exists because a claude.ai artifact asks to confirm
every saved file. Filters: 26/27 · Mundial 2026 · Especial · Retro, team,
search.
Speed (owner, 11 Dec 2026: "demora muito até poder descarregar a próxima"):
a shirt's photos are fetched in parallel, the fetch starts on pointer-down /
hover (per-shirt promise cache) and `PhoneFiles` gets `gap={250}` (the TikTok
tab keeps the default 700 ms) → ~1.5 s per shirt instead of 6–10 s.

## Admin: no mandatory fields (owner, Dec 2026)

No admin form blocks on a blank field (no HTML `required`, no "X is required"
server errors). Blanks get defaults server-side: product → title/team "Sem
título" (then saved as **draft**), slug from the title + 4 random chars, price
45, all sizes, stock 0; review → author "Cliente", 5 stars (a fully empty form
is ignored); category → "Nova categoria"; discount → code `K0BRA` + 4 chars,
value 10 (%) unless free shipping; partner code → from the handle; order
customer fields save as typed. Still needed: the admin login, a partner's
@handle, and TikTok's privacy choice (TikTok requires the user to pick it).

## Admin is never translated

`src/app/[locale]/(admin)/admin/layout.tsx` wraps login + dashboard in
`translate="no"` + `.notranslate` and sets `<meta name="google"
content="notranslate">` (and noindex), so browsers never auto-translate the
admin. Admin copy is fixed (no next-intl in admin).

## Redes sociais — admin module 23 (one tab: Calendário · TikTok · Instagram · YouTube, in Portuguese)

`/admin/social` is the single social tab (pinned in the sidebar), with three
sections via `?tab=`: **Calendário** (default, `social/SocialCalendar.tsx`),
**TikTok** (`?tab=tiktok`, `tiktok/TikTokTab.tsx`) and **Instagram**
(`?tab=instagram`, `instagram/InstagramTab.tsx`). The old `/admin/tiktok`,
`/admin/instagram` and `/admin/tiktok-schedule` pages redirect here keeping
their query (OAuth callbacks still land on them). Server actions revalidate
`/admin/social`.

**Speed** (owner found the admin slow, Dec 2026): `(dash)/loading.tsx` shows a
skeleton at once on every admin click; the TikTok/Instagram tabs load in ONE
parallel round (settings in one `findMany`); TikTok account info for display
is cached 10 min (`getCreatorInfoForDisplay` — publishing still re-reads
`creator_info`); `importBundledCovers` skips its query once all are claimed;
lists show photos via `sized(url, w)` (`tiktok/sized.ts` →
`/api/tiktok/media/<id>.jpg?w=240`, a small JPEG CDN-cached for a year; the
original without `?w` is never CDN-cached because it can be re-fitted in place).

Layout: the owner tried a window-height bento and a dark dashboard (Dec 2026)
and asked to go back — the tab is the plain stacked panels (Novo carrossel,
Próximos posts…), page scrolls normally. Don't redo the dashboard unasked.

- **Calendário** (`SocialCalendar.tsx`), in the owner's **dark reference style**
  (Dec 2026 image: near-black cards, orange accent; scoped `.social-x` tokens +
  `.sx-card` / `.sx-hero` / `.sx-glass` in `globals.css` — ONLY the calendar
  uses them, the TikTok/Instagram tabs keep the plain admin look). Top: the
  orange **Próximo** card (earliest free slot of either network:
  `nextIgSlot("reel"/"carousel")`, `nextSlot()`; "Depois:" the other) + 3 stat
  cards with the month counts — **Por agendar · Agendado · Postado** — that ARE
  the filter (`?f=`, tap again = Todos; "Falhou N" pill in
  the header when any). `bucketOf`: "Postado" = PUBLISHED, or BOOKED whose time
  has come; "Agendado" = BOOKED still ahead or the store publishes it;
  **"Por agendar"** = everything the owner still has to schedule: SCHEDULED in
  TikTok Studio mode, EXPORTED (downloaded), APP, INBOX — "Por descarregar" and
  "Falta agendar" were merged into this ONE state on the owner's request (Dec
  2026; `bucketOf` in `src/lib/social.ts`). Then the **whole month** as a heat grid (`MonthHeat`, ‹ › change
  month, `?day=YYYY-MM-DD`; a day is filled with the colour of the state that
  needs the owner most — orange only when all posted; count bottom-right), the
  picked day on an hour axis (`DayLine`, lanes IG/TT, time pills that stack
  when close; hidden on phones; the orange "now" line uses the owner's local
  time `NOW_TZ` = America/Bahia while on holiday, Dec 2026 — slots stay Lisbon), and on the right the picked day card: % of
  the plan slots agendados/postados, a stacked bar of the day's states
  (`StackBar`) and a checklist of every plan slot + post of both networks
  (`DayList`: photo → all photos still stored, first caption line, check
  circle). Plus "Seguidores" (owner-typed numbers). Plan per day: Instagram
  **2 reels + 1 carrossel** (`IG_REELS_PER_DAY` / `IG_CAROUSELS_PER_DAY`,
  `ig.reelHours` / `ig.carouselHours`), TikTok **5 carrosséis**
  (`TT_PER_DAY_MAX`); `exactHours` / `parseTtHours` always return 2 + 1 / 5
  hours. `dayRows` fills every plan slot of the day — the post at that exact
  time, else another post of that kind (drafts sent "now" fill past slots
  first, then the latest free ones, so the earliest free slot stays the "Próximo a agendar"), "Livre" when still
  ahead, "passou" when missed; posts beyond the plan show as "(extra)". Posts =
  `TikTokPost` / `InstagramPost`, not cancelled, published ones at `postedAt`.
  Account numbers are owner-typed
  (`social.stats` Setting, `src/lib/social.ts`, `?edit=1` →
  `saveSocialStatsAction`), "Números de hoje / ontem / há N dias · Atualizar".
  Nothing is fetched from the networks for these numbers.
- **One-time reset** (owner, 9 Dec 2026, "começar do zero"):
  `resetSocialQueuesOnce()` (`social.ts`) deleted every TikTok/Instagram post +
  their own files (slides, ig photos, uploaded videos; the cover pool stays),
  claimed by the `social.reset.2026-12-09` Setting. It runs at the start of
  `runDueTikTokPosts` / `runDueInstagramPosts` and on the Redes sociais page;
  a no-op afterwards.
- **Metricool is paused** (owner, Dec 2026): the admin copy no longer mentions
  it — APP-mode Instagram posts are published by the owner in the Instagram app,
  and the TikTok `manual` mode is labelled "Só preparar". The consent-gated
  Metricool page-view pixel is still in `pixels.ts`.

### TikTok section

**Carousel autopilot** (`src/lib/tiktok-carousel.ts`): pasting a link (or
"Colar link", which reads the clipboard) starts at once, with **Anular** to take
it back. `lookupTikTok` → every photo downloaded from the TikTok CDN,
**shuffled**, a **cover** first (≤35 photos; a carousel with **more than 12
photos** — our cover not counted — keeps only **10**, the rest are never
downloaded: `photoCap`, owner Dec 2026; one-off `capQueuedCarouselsOnce`,
`tt.cap10.2026-12-10`, trimmed SCHEDULED/EXPORTED ones and deleted the extra
slides), fixed caption (`tt.caption`;
first line = title ≤90, whole = description) → `TikTokPost` kind `photo`.
Rules:
- **Covers sent in chat** are shipped in `public/tiktok-covers/` and listed in
  `src/data/tiktok-covers.ts`; `importBundledCovers()` (tab render + before each
  pick) imports each file once into the pool (`tt.cover.<file>` Setting claim),
  so removing one in the admin keeps it removed. Images are re-encoded without
  EXIF before committing.
- **No cover, no post.** `pickCover` rotates: every cover is used once per round
  (random order), never the same one twice in a row.
- **5 carousels a day** (owner, Dec 2026) at fixed Lisbon hours `tt.hours`
  (default `10,13,16,19,22`, max 5, editable in Definições → "Horários";
  `parseTtHours`, `DEFAULT_TT_HOURS` in `tiktok-carousel.ts`). `nextSlot` =
  first hour ≥ now + 5 min that no live post holds, on a day with fewer posts
  than slots (drafts sent "now" count too) — never more than 5 a day; cancelled
  slots get filled first. No queue limit; the tab shows "Fila cheia até…".
- **Import options** (both paste boxes, TikTok and Instagram): "Apagar a 1.ª
  foto" (drop the TikTok carousel's first photo, start at the 2nd) and
  "Baralhar as fotos" (off = TikTok's order). `ImportOptionsPicker` in
  `CarouselTools.tsx`; `pickImages` / `getImportPrefs` / `saveImportPrefs` in
  `tiktok-carousel.ts`; the last choice is remembered per tab (`tt.skipFirst`,
  `tt.shuffle`, `ig.skipFirst`, `ig.shuffle`; defaults: drop 1st, shuffle).
  Our cover is always added first either way. TikTok tab only: **"Capa = escrita da 1.ª
  foto (teste)"** (`tt.textCover`, off by default): the browser keeps only the
  white overlay writing of TikTok's 1st photo (`tiktok/text-cover.ts`: bright
  colourless mask → tesseract.js OCR keeps real words/lines → those letters'
  own pixels, centred on plain black) and uploads it
  (`/api/admin/tiktok/slide`, kind `slide`, not in the cover pool); that image
  IS the cover (`textCoverId` in `scheduleCarouselFromLink`) and the 1st photo
  is left out. No writing found / failure → a pool cover, 1st photo still out.
  Emoji are not kept.
- **Caption chips** (`CaptionChips`, in each queued carousel's action row next to
  "Descarregar pronto"; owner Dec 2026): two one-tap copy buttons showing ONLY
  an icon — **#** = "#footballjerseys #football #soccer #worldcup #soccershirt",
  **🎁** = "All Available in Bio 🎁🔗" (`chipIcon`: 🎁 if the text has it, # if it
  starts with #); ✓ after copying. Editing is kept well apart, in Definições →
  "Botões de copiar" (`CaptionChipsEdit`; `tt.captionChips`, `getCaptionChips` /
  `saveCaptionChipsAction`). Every copy button uses `tiktok/copy.ts` (`copyText`:
  Clipboard API started in the tap AND execCommand with a `copy` listener over a
  selected textarea — ok if either works); if both fail a selected read-only field
  with the text appears. **Never a prompt dialog.**
- **Duplicate link** (same TikTok post id in `sourceUrl`): warned, scheduled anyway.
- **Photo size**: TikTok rejects images over 1080p (`picture_size_check_failed`).
  `saveMedia` fits every photo with `sharp` (portrait inside 1080×1920,
  landscape inside 1920×1080, ≥360 px, JPEG, no metadata), and `photoUrls`
  re-fits older stored photos in place before each publish.
- **"Enviar já para os rascunhos"** (default choice above the paste box; the other
  is "Agendar (5 por dia)"): same carousel build, `scheduleCarouselFromLink(link,
  {now:true})` then `sendToDraftsNow` (`tiktok-post.ts`) uploads at once in inbox
  mode (`publishPhoto(post, true)`, MEDIA_UPLOAD) and polls ~24 s → `INBOX`. The
  owner finishes it in the TikTok app. Page `maxDuration = 60`.
- Privacy defaults to **Todos** (`tt.privacy`), comments on, auto music on.
  **Direct Post first** (no clicks). While the app isn't approved, TikTok refuses
  Direct Post on a public account (`unaudited_client_can_only_post_to_private_accounts`,
  even with SELF_ONLY); `directOrInbox` (`tiktok-post.ts`) then sends the same
  post in **Upload mode** (photos: `post_mode: MEDIA_UPLOAD`; video:
  `inbox/video/init`) to the owner's TikTok inbox → status `INBOX` ("falta
  publicar", one tap in the app, any privacy) and sets `tt.inboxModeAt` so the
  tab explains it. INBOX posts are polled for 3 days and flip to PUBLISHED when
  the owner posts them. **Inbox mode is the expected steady state**: TikTok's
  Content Sharing Guidelines forbid Direct Post for "a utility tool to help
  upload contents to the account(s) you or your team manages" and require the
  user's express consent per upload, so the Direct Post audit is not pursued
  (do not prepare a review that hides the autopilot). The app stays in Sandbox
  with the owner's account as target user.
- **Publish mode** (`tt.mode`, Definições → "Como publicar"): `manual` =
  **TikTok Studio** (the owner's flow since 9 Dec 2026 — inbox drafts can't be
  scheduled, TikTok Studio can schedule carousels and videos; no API puts posts
  there) or `inbox` (caixa do TikTok). A one-off (`tt.mode.studio-2026-12-09`
  claim, in `resetSocialQueuesOnce`) switched it to `manual`. In Studio mode the
  paste box defaults to **"Preparar para o TikTok Studio"** (takes the next of
  the 5 daily slots; **"Enviar para o TikTok"** stays as 2nd option whenever the
  account is connected — the box opens on the last choice, `tt.pasteTarget`), and
  every queued SCHEDULED/EXPORTED carousel has **Enviar para o TikTok**
  (`SendToTikTok` → `sendPostToTikTokAction` → `sendToDraftsNow`, inbox → owner
  publishes in the app, as before; a "Ligar a conta do TikTok" link shows when no
  account), nothing is sent to TikTok, "Publicar já" is hidden,
  the setup only needs covers (no account/clock), and each post has
  **Descarregar pronto** (photos only — the caption is NOT copied nor saved,
  owner Dec 2026; computer → .zip with the photos in order, cover first; every downloaded image gets a random
  name like `gerfoiu.jpg` (`randomName`, also the Saver and `AppKit`); phone → `PhoneFiles` starts the downloads at once (`auto`, owner Dec 2026), with real download links + "Descarregar
  todos", never the share sheet unless "Guardar na galeria" is tapped — Meta Business
  Suite is not a share target, it picks from the gallery; `AppKit` reels: "Descarregar vídeo" = the .mp4 ONLY (no cover, owner Dec 2026), saved as a random `xxxxxxx.mp4`, downloads start at once on phone and computer; "Todos os vídeos (N)" (`AllReels`, next to Descarregar todos) downloads every APP reel's .mp4 in one tap, separate files, slot order) + **Descarregar todos** (one folder
  per post, named by its slot time) → the owner uploads in TikTok Studio
  (tiktok.com/tiktokstudio/upload) and schedules at the slot. A download marks
  the post `EXPORTED` (badge "Por agendar" + a small "descarregado ✓" — same
  badge as before the download, owner Dec 2026); once scheduled in
  TikTok Studio the owner taps **✓ Marcar como agendado** → `BOOKED` (green,
  "Desmarcar" undoes → EXPORTED; `markBookedAction`). EXPORTED/BOOKED stay in
  "Próximos posts" until 2 h past their slot and always show the slot time. The
  calendar and both tabs show SCHEDULED/EXPORTED/APP as "Por agendar", BOOKED as
  "Agendado ✓" (and "Postado" once its time has come). Instagram APP posts get the same button (APP → `BOOKED`,
  `setIgBooked` / `igBookedAction`); BOOKED holds its slot (`LIVE`) and its files are
  freed 2 days after the slot like APP. The
  tab and calendar read `tt.mode` fresh from the DB (not the 5-min settings
  cache).
- Queue actions: Publicar já, **Mudar hora** (`ChangeTime`, shared with Instagram via
  `net="ig"` → `igRescheduleAction` / `rescheduleIgPost`; the picker is **Lisbon wall
  time** sent as "YYYY-MM-DDTHH:mm" → `lisbonWall()`, or "Próxima vaga livre"; works
  on SCHEDULED, EXPORTED, BOOKED and FAILED — status kept, FAILED → SCHEDULED),
  **Apagar** (`DeletePost`, one confirm; on every post except while uploading —
  deletes the post + its slides, covers stay), tap the thumbnail → every photo full-screen (`PostPhotos`, also on
  Instagram carousels); each post shows its caption (`PostCaption`: one line,
  tap → whole text + Copiar; also on Instagram); failed posts on top with Tentar de novo; posts pasted in the last 30 min sit at the top of "Próximos posts" (newest first, "Novo" badge; `newestOnTop` / `justAdded` in `social.ts`, both tabs), the rest by slot time. Owner wants **little
  text on screen**: short labels, no explanatory paragraphs.
- **Queue filter** (owner, Dec 2026): "Próximos posts" has pills Todos ·
  Por agendar · Agendado · Postado (· Falhou when any),
  each with its count (`?tab=tiktok&f=`). Same states as the calendar:
  `bucketOf` / `ttBucketWhere` / `BUCKETS` in `src/lib/social.ts` (shared, so
  both always agree). A filter lists only those posts (max 100; Postado and
  Falhou newest first, the rest by slot time).
- **Failure alert**: a post that fails (3 tries, TikTok rejection, stuck 3 h)
  emails the team once (`notifyTikTokFailure`, automation `tiktok-failed`).
- **Clock**: `/api/cron/tiktok?key=<CRON_SECRET>` stamps `job.tiktok.cronSeenAt`;
  the tab shows "Relógio ligado ✓" when it was called in the last 20 min, else
  the cron-job.org guide with a copy button (the link holds the secret; it's
  never displayed). Without it, posts only go out on store/admin visits
  (`after(runTikTokIfDue)`, ≤1/min, `job.tiktok.lastRun` lock).

Photos live in the DB (`TikTokMedia`, kind cover|slide) and are served from the
verified domain at `/api/tiktok/media/<id>.jpg` (photo posts only accept
**PULL_FROM_URL** from a verified URL prefix); covers upload via
`/api/admin/tiktok/cover` (browser converts to JPEG ≤1920px). Publishing =
`post/publish/content/init` (`media_type: PHOTO`, `post_mode: DIRECT_POST`). A
published carousel's slides are deleted after 3 days (covers are kept).

**Account & video** (`src/lib/tiktok-post.ts`): connect once (Login Kit →
`/api/tiktok/connect` → `/api/tiktok/callback`, state cookie; tokens AES-GCM
encrypted with a key from AUTH_SECRET, auto-refreshed). Manual video: browser →
Vercel Blob (`/api/admin/tiktok/video-upload`, ≤500 MB) → Direct Post
FILE_UPLOAD in chunks (≤64 MB one chunk, else 10 MB), then `status/fetch`.
`creator_info` is re-read before every post. Statuses: SCHEDULED → UPLOADING →
PROCESSING → PUBLISHED | FAILED; CANCELLED. Env `TIKTOK_CLIENT_KEY` /
`TIKTOK_CLIENT_SECRET` (Sandbox keys until approved). Redirect URI
`https://www.k0bra.store/api/tiktok/callback`; URL-prefix verification files
`public/tiktokagyU2gf4d6BQz3q2QCgPY0lnwHPt3aHf.txt` (Production) and
`public/tiktokxjwtnzSAQe72bUz3YilvrkD0eX2qRS4L.txt` (Sandbox) — keep both.

**Saver** (collapsed tool): `src/lib/tiktok.ts` fetches the post page
server-side (browsers can't — CORS), checks every redirect hop stays on a TikTok
host, deep-searches the page JSON for `imagePost`; photos stream through the
admin-only proxy `/api/admin/tiktok/image` (TikTok CDN hosts only). Phone: share
sheet → "Save images"; desktop: `.zip` (`src/lib/zip.ts`). If lookups start
failing, `parsePostHtml` is the place to look. Only repost photos the store owns
or has permission for.

### Instagram section

`/admin/social?tab=instagram` **really publishes** (Instagram's
Content Publishing API allows it for the owner's own professional account — no
app tap). `src/lib/instagram-post.ts`. One queue, two kinds (`InstagramPost.kind`):
- **Reels (main format)**: "Novo post → Vídeo". Upload one or many videos from
  the phone (browser → Vercel Blob via `/api/admin/tiktok/video-upload`, MP4/MOV
  ≤ 300 MB; each takes the next free reel slot in the order picked), or paste a
  link to a TikTok video from **any** account (owner's choice; `ig.tiktokHandle`
  is optional — a video from another author is accepted with a "get permission /
  credit them" reminder in the result line). `fetchTikTokVideo`
  (`src/lib/tiktok.ts`) downloads the web player's clean stream (`playAddr` /
  `bitrateInfo`, never the watermarked `downloadAddr`; if there's none, it
  refuses — nothing is erased or blurred) → Blob, + TikTok's cover. Non-9:16
  videos are accepted with a warning. Caption `ig.reelCaption` — standard
  (owner, 9 Dec 2026) "Available in bio 🎄" + `#futebol #camisolasdefutebol
  #football #footballshirts #k0bra` (`DEFAULT_IG_REEL_CAPTION`; one-off
  `applyReelCaptionOnce` set it and updated pending Reels still on the old
  standard caption; `getIgSettings` reads `ig.*` fresh from the DB); slots
  `ig.reelHours` (default `13,20` Lisbon, max 2 a day). Published as `REELS` with
  `share_to_feed=true`; cover = uploaded image (`coverMediaId`, TikTokMedia
  kind `igcover`, `cover_url`) or a frame (`thumbOffsetMs` → `thumb_offset`),
  default TikTok's cover / first frame; changed in the queue ("Mudar capa":
  frame slider or image upload via `/api/admin/instagram/cover`).
- **Mode** per reel: `auto` (published here) or `app` (status `APP`, "Preparar
  para a app"): the API can't add Instagram's music library, so the owner
  downloads the video (`AppKit`, .mp4 only) and schedules it in the
  Instagram app at the slot it still holds. Switchable in the queue.
- **Metricool / app mode (`ig.via`)**: without a Meta connection (the owner's
  Facebook has an ad restriction, so no business portfolio/token yet) **every
  new post is `APP`**: the tab still builds it (slot, cover, shuffled 1:1
  photos, caption) and the owner downloads it — reels via `AppKit`, carousels
  via the TikTok tab's `ReadyDownload` (random file names, files only) — and
  schedules it in Metricool (or another Instagram-approved scheduler, or the
  Instagram app). The wizard then sits in a collapsed "Ligar à Meta (opcional)".
  Once connected, Definições → "Como publicar" picks `auto` (store publishes)
  or `app`. `effectiveMode()` / `canPublishHere()` in `instagram-post.ts`.
  Old files are freed even with no connection (`freeOldFiles`).
- **Any link for carousels** (owner, Dec 2026): the carousel paste box takes a
  TikTok carousel OR any public page — Pinterest pin, Shopify/other shop
  product, marketplaces (AliExpress `imagePathList`, Amazon `hiRes`, eBay,
  Vinted, Yupoo `data-origin-src`) or a direct image link. `src/lib/web-images.ts`
  (`lookupWebImages`): server-side, every hop must resolve to a public IP (no
  localhost/private nets), size-capped; strong sources first (Shopify
  `<product>.json`, known gallery fields, JSON-LD, og:image; Pinterest = the pin
  only), the loose "big images on the page" pass only when those give < 2;
  photos < 350 px, banners and logos are dropped, CDN sizes upgraded to the
  largest. "Apagar a 1.ª foto" only applies to TikTok links. Sites that block
  bots (captcha / 403) give an honest error.
- **Carousels**: "Novo post → Carrossel": TikTok carousel link → a cover from
  the **shared TikTok cover pool** (own rotation via `InstagramPost.coverId`) +
  up to **9 shuffled photos** (max 10 items), all **1:1 1080×1080** (owner,
  Dec 2026; TikTokMedia kind `ig`, `toSquare`): a near-square photo (< 1.2) is
  cropped to the square on its interesting part (sharp attention); a taller /
  wider one is cropped at most to 4:5 and the square is filled with its own
  darkened blur, so the shirt is never cut. One-off
  `squareQueuedIgPhotosOnce` (`ig.square.2026-12-09`) squared the photos of
  carousels already waiting (new media ids). Caption `ig.caption`, slot
  `ig.carouselHours` (default `17`, max 1 a day).
- **Pick the carousel cover** (owner, Dec 2026): the paste box has a "Capa" row
  (`CoverChoice` in `instagram/CarouselCover.tsx`: "Auto" = usual rotation, or a
  pool cover → `scheduleInstagramFromLink(link, how, coverId)`); queued
  carousels (SCHEDULED/FAILED/APP) have "Mudar capa" (`CarouselCoverEditor` →
  `setCarouselCover`): a pool cover, one of the carousel's own photos (moved to
  the front) or an uploaded image (`/api/admin/instagram/cover` with
  `target=carousel`, squared like the rest). `coverId` non-null (pool id or
  `"upload"`) means photoIds[0] is a cover we made and is deleted on change;
  null means it is a real photo and stays in the carousel. Max 10 kept.
- **Login — unified login (what Meta offers new apps)**: the owner links a
  business portfolio, creates a configuration (system-user token, never
  expires, the store's Instagram account as asset, `instagram_basic` +
  `instagram_content_publish`), and puts the token in Vercel as
  `INSTAGRAM_ACCESS_TOKEN` (optional `INSTAGRAM_USER_ID`). Calls then go to
  `graph.facebook.com`; the account is discovered via
  `me/assigned_instagram_accounts` (fallback `me/accounts` →
  `instagram_business_account`) and cached in `ig.token.account`. No connect
  button. The setup is a one-step-at-a-time wizard (`SetupWizard.tsx`, manual
  steps ticked in `ig.setup.done`). **Legacy**: Instagram Login OAuth
  (`/api/instagram/connect` → `/api/instagram/callback`, graph.instagram.com,
  `INSTAGRAM_APP_ID` / `INSTAGRAM_APP_SECRET`, `InstagramAccount` row) still
  works when no env token is set — the dashboard no longer offered it to the
  owner's new app.
- **Publishing**: containers → poll `status_code` → `media_publish` →
  permalink. SCHEDULED → PUBLISHING → (PROCESSING) → PUBLISHED | FAILED;
  CANCELLED; APP. 3 tries, then FAILED + team email (`notifyInstagramFailure`,
  automation `instagram-failed`). Files (Blob video, photos, cover) are freed 2
  days after publishing / after an APP slot, and at once on cancel/remove.
  Queue actions: Publicar já, Tentar de novo, Passar para a app / Publicar
  sozinho, **Apagar** (every post except while publishing), Mudar capa, Mudar
  legenda, Ver no Instagram.
- **Same options as the TikTok tab** (owner, Dec 2026): "Próximos posts" has
  "Verificar agora" (`igRefreshAction`), the hours / "Fila cheia até" / clock
  line, filter pills Todos · Por agendar · Agendado · Postado (· Falhou) via
  `?tab=instagram&f=` (`igBucketWhere` in `social.ts`: APP = Por agendar),
  "Descarregar todos" (APP carousels, `markDone={false}`), ONE caption chip
  "#🎁" on each post (`CaptionChips joined`: Instagram has one caption field, so
  it copies the 🎁 line + a blank line + the hashtags together, owner Dec 2026), "Anteriores (N)". Definições (`?settings=1`) adds "Botões de
  copiar" (`CaptionChipsEdit`, shared `tt.captionChips`) and the shared cover
  pool (`CoverPool`); a "Descarregar fotos de um carrossel" fold has the Saver.
  Still TikTok-only: account connection, privacy/music, TikTok Studio / Enviar
  para o TikTok.
- **Clock**: the same `/api/cron/tiktok` call runs `runDueInstagramPosts`
  too; also `after(runInstagramIfDue)` in the store/admin layouts
  (`job.instagram.lastRun` lock).
- Captions never claim "official"/"original". Match footage is the owner's call.

### YouTube section (owner, 12 Dec 2026: "mete no admin, tem como automatizar?")

`/admin/social?tab=youtube` (`youtube/YouTubeTab.tsx`, `src/lib/youtube-post.ts`):
every Instagram **Reel** also goes to the owner's channel as a **Short** via the
official YouTube Data API (`videos.insert`, resumable upload, category 17).
The mirror lives on the Reel row: `InstagramPost.ytStatus` (null | QUEUED |
UPLOADING | DONE | FAILED | SKIP), `ytVideoId`, `ytError`, `ytAttempts`, `ytAt`.
- Connect once: Google OAuth (`/api/youtube/connect` → `/api/youtube/callback`,
  state cookie `k0bra_yt_state`, scopes youtube.upload + youtube.readonly,
  offline). Refresh token AES-GCM sealed in the `yt.token` Setting. Env
  `YOUTUBE_CLIENT_ID` / `YOUTUBE_CLIENT_SECRET`; redirect URI
  `https://www.k0bra.store/api/youtube/callback`. The consent screen must be
  "In production" or Google expires the refresh token after 7 days. Without the
  env keys the tab shows the 5 setup steps.
- `yt.auto` (on by default once connected): every Reel created after the
  connection is QUEUED; older ones have "Enviar". "Não enviar" = SKIP.
  `runDueYouTube` uploads max 2 per run (quota: ~1 600 units each, 10 000/day)
  from the `/api/cron/tiktok` clock, `after(runYouTubeIfDue)` in the admin
  layout and "Enviar agora". A slot > 15 min ahead → `private` + `publishAt` =
  the Reel's slot (YouTube publishes it then); else public at once. 3 tries,
  plain-PT hints for expired login / quota / bad keys / no channel.
- Title/description: `yt.title` / `yt.description` (Definições in the tab).
- A Reel waiting for YouTube (QUEUED/UPLOADING) keeps its video: `OLD_FILES`
  in `instagram-post.ts` skips it (up to 7 days after the slot).
- Google rule: an API project not yet audited uploads **private only** — the
  tab links the audit form (`YT_AUDIT_URL`). No browser automation.
- Audit requirements (owner filled the form 18 Dec 2026): the Privacy Policy
  and Terms (`src/data/legal/`, EN + PT) have a "YouTube API Services" /
  "YouTube" section (what the admin uploads, owner-only token, revocation at
  myaccount.google.com/permissions, links to YouTube ToS + Google Privacy
  Policy; `LegalArticle` linkifies bare https links). "Desligar" also revokes
  the grant at Google (`oauth2.googleapis.com/revoke`). Endpoints used:
  `videos.insert`, `channels.list`. Keys live on Cloudflare as Secrets.

## Backend, admin & database

- **DB**: PostgreSQL via **Prisma** (`prisma/schema.prisma`): `Product`, `Order`,
  `OrderItem`. Access layers: `src/lib/products.ts`, `src/lib/orders.ts`
  (both `server-only`). Client singleton in `src/lib/prisma.ts`.
- Storefront product/listing/home pages are `export const dynamic = "force-dynamic"`
  and read from the DB at request time.
- **Admin** at `/admin` (route group `(admin)`, separate from the `(store)`
  chrome): a **20-module sidebar platform** (`src/lib/admin-nav.ts`) with an
  honest per-module status badge (live / in progress / needs integration).
  The admin has its **own modern SaaS skin**, scoped to the `.admin` wrapper in
  `globals.css` (cooler palette, soft radii + shadows, one indigo `--accent`) so
  the storefront brand is untouched; existing token-based utilities adopt it
  automatically. Shell = grouped icon sidebar (`_components/AdminSidebar.tsx` +
  `icons.tsx`) + topbar (product search, pending-orders bell, logout); shared
  primitives in `_components/ui.tsx` (`PageHeader`, `StatTile`, `Panel`,
  `StatusBadge`, `ModuleScaffold`). The Overview has a pure-SVG order-value chart
  (`OrdersChart.tsx`, fed by `getOrdersTimeseries`) + a recent-orders data table.
  Beyond the commerce modules below it also has Marketing, Automations, Agents,
  API, Logs (live order-event feed), Security (live config read-only) and Code —
  the integration-dependent ones are honest scaffolds that never imply fake
  capability. Commerce modules:
  01 Overview (real metrics from orders), 02 Products (CRUD + live preview,
  **CSV import/export**), 03 Inventory (stock + alerts, **inline stock/price edit**
  via `updateStockPriceAction`), 04 Orders (full status lifecycle, **inline status
  dropdown** in the table via `OrderStatusSelect` + `quickSetStatusAction`, plus a
  labelled **demo-order seeder** `generateDemoOrdersAction`/`clearDemoOrdersAction`
  — notes="DEMO", order #DEMO-…, reversible, never presented as real sales), 05 Shipping·07 Payments·10 Customer Service (integration
  scaffolds — never fake transactions/tracking), 06 Customers & 11 Analytics
  (derived live from orders), 08 Discounts (planned), 09 Storefront (**live
  category management** + planned content editing), 12 Settings (live config,
  read-only). Auth is a single admin identity from env (`ADMIN_EMAIL` /
  `ADMIN_PASSWORD`) with a signed JWT cookie (`jose`, `src/lib/auth.ts`); the
  `(dash)` layout guards every admin page (non-admins — including signed-in
  customers — are redirected to `/admin/login`). The storefront nav has **no Admin link**
  (removed on the owner's request, Dec 2026) — the admin is reached at `/admin`. Storefront marks
  products **out of stock** (badge on cards, disabled Add-to-Bag on the PDP) when
  `stock <= 0`.
- **Collections & leagues**: each product carries `collection` (club/nation,
  e.g. "AC Milan") and `league` (e.g. "Serie A", "National Teams").
  `src/lib/collections.ts` derives the browse groups live from active products;
  storefront pages at `/collections` (index), `/collection/[slug]` and
  `/league/[slug]` (`toSlug()` in `catalog.ts`). **Grouping is automatic**:
  `collectionOf`/`leagueOf` use the explicit field when set, else derive it from
  the product title via `src/lib/taxonomy.ts` (`deriveCollection` cleans the
  name; `deriveLeague` uses a country check + club→league map). So every jersey
  is grouped by club/nation with no manual data entry; an explicit field (form
  or CSV) overrides the guess.
- **Categories** are DB-backed (`Category` model, `src/lib/categories.ts`),
  seeded with club/national/retro; the slug is stored on `Product.category` and
  feeds the product-form dropdown. A product can also belong to **extra
  categories** via `Product.categories` (string[]); the admin product form has an
  "also appears in" checklist and `inCategory()`/`productCategorySlugs()` in
  `catalog.ts` test membership (primary + extras). A category can be **pinned to a
  homepage rail** via `Category.homeSection` (`HOME_SECTIONS` in `catalog.ts`:
  modernClassics / retro / specials / windbreakers); when set, that rail shows the
  category's products (via `getHomeSectionCategories()` + `home.ts`) instead of its
  automatic selection — so "Modern Classics" etc. are curated by picking a category
  and tagging products into it. **Listing pages** (`[listing]`: retro, nations, specials, windbreakers,
  jerseys — the home "Shop by collection" cards link to /retro, /nations,
  /specials, /windbreakers) are ordered **most famous first** by
  `famousFirst()` (`src/lib/ranking.ts`: iconic kits → team fame → paid sales →
  recency, GK kits last, max 2 per team on the first shelves) and open with a
  `TeamRail` (round chips with the store's own photo of each team's best kit;
  `?team=<slug>` filters the listing). Retro/nations exclude outerwear. Team
  pages (`/collection/[slug]`) use the same order (shirts before jackets) and a
  "related teams" `TeamRail` (other nations, or clubs of the same league). The
  home "Browse teams" / "Nations" rails use `teamsOf()` (most famous teams, each
  cover = its most iconic shirt). CSV helpers in `src/lib/csv.ts`. The product
  import also auto-detects a **Shopify product export** (grouped by `Handle`) and
  maps variants→sizes/stock, images, Compare-at→sale price, and status.
- **Product fields (Stage 2)**: `costEur` (cost price, powers margin reporting),
  `sku`, `status` (`active` | `draft` | `archived` — only `active` shows on the
  storefront), and `stockBySize` (per-size counts, e.g. M vs XL; the total
  `stock` is their sum). Helpers `sizeStock` / `sizeInStock` in `catalog.ts`;
  out-of-stock sizes are disabled on the PDP. All exposed through the admin
  product form and CSV (incl. a `stockBySize` column like `S:10|M:4`).
- **Order fulfilment fields**: `trackingCode`, `carrier`, `notes` — internal
  references set in the admin order detail. A tracking code here does **not**
  contact a carrier or notify the customer (no shipping integration).
- **Editable site content**: a key/value `Setting` model (`src/lib/settings.ts`)
  holds editable store content — currently the homepage **hero image**
  (`heroImageUrl`), set in the Storefront admin module (upload or URL) and read
  by the `Hero` component. The product-level `kit` field is no longer edited in
  admin (the kit is customer-chosen on the PDP); it defaults to "home".
- **Runtime schema bootstrap**: `src/lib/db-bootstrap.ts` (`ensureSchema`) runs
  the idempotent DDL in `src/lib/schema-sql.ts` on first request — including
  `ADD COLUMN IF NOT EXISTS` / `CREATE TABLE IF NOT EXISTS`, so additive schema
  changes reach an existing (live) database, not just a fresh one. A SHA-1 of
  SCHEMA_SQL is stored in `Setting["schema.version"]` after a clean run, so a
  cold start costs ONE query unless the schema text changed.
- **Performance**: functions run in **lhr1** (London, `vercel.json` `regions`),
  next to the Neon DB (eu-west-2) — keep them together. Storefront reads are
  cached across requests with `unstable_cache` + tags (`src/lib/cache.ts`:
  products / settings / categories / sales) and de-duplicated per request with
  React `cache()`; `getProductBySlug` and every listing filter the cached active
  catalogue. **Every write must call `bust(TAGS.x)`** (product CRUD, inventory
  edits, stock changes in `automations.ts`, `setSettings`, category CRUD) so
  edits show at once.
- **Recommendations** ("Recommended for You", at the base of every PDP, and
  the post-purchase upsell): `RecommendedForYou` (client) fetches on mount via
  `recommendAction` → `src/lib/recommend.ts`. The core is a **deterministic
  similarity engine** (`src/lib/similarity.ts`, `rankSimilar`) that scores the
  whole catalogue for the viewed shirt: same team (other seasons), same world
  (nations ↔ nations by continent, clubs ↔ same league), same era (season-year
  distance; retro vs modern), shirt ↔ matching jacket of the same team, iconic
  kits (`src/lib/iconic.ts`, shared with the home "Featured now"), team fame and
  real paid sales; it excludes test/placeholder, out-of-stock and photo-less
  items and keeps max 2 per team. When `ANTHROPIC_API_KEY` is set, Claude
  (`claude-opus-5-5` via `askJson` in `src/lib/claude.ts`) **re-ranks only the
  engine's top 16** (so it can't pick something unrelated), cached 6 h per
  product; the label says "AI picks" only when Claude chose. `getRelatedProducts`
  uses the same engine. Season years come from `jerseyYear()`, where the year in
  the title wins over the `season` field (some imported jackets carry a wrong
  "25/26" season).
- **Scratch-card popup** (`ScratchPopup`, store layout; `src/lib/scratch.ts`):
  **three steps** with a "Step n of 3" bar (owner, 18 Dec 2026: it used to
  jump to the email by itself 1.6 s after scratching — never again):
  1 scratch a canvas (or "tap to reveal" for a11y) → 2 the offer ("It's
  yours!", stays until "Claim my discount" is tapped) → 3 email + an
  optional, unticked marketing-consent box → the code with Copy / "Add to my
  bag". Same offer for everyone — never framed as luck. The code is only sent
  after the email (`claimScratchAction`), saved as a `Lead` (email unique,
  consent only ever upgrades). Settings (Admin → Storefront): `scratchEnabled`
  ("off" hides it; when on, the old `PromoPopup` is hidden), `scratchCode`
  (default `FREESHIP2`, auto-created: free shipping with **2+ items** via the
  new `Discount.minItems`), `scratchImageUrl`. Leads list + CSV at
  `/api/admin/leads`. Shown once after ~5 s, not on checkout/account/partner,
  not when the bag has a code; closing hides it 7 days. `minItems` is enforced
  by `promoConditionsMet` / `promoFreeShipping` (catalog.ts) in the bag, the
  checkout UI and server-side in `placeOrder`.
- **Vercel Blob, public OR private store** (`src/lib/blob-access.ts`): the
  owner's store is **private** ("Cannot use public access on a private store").
  `blobAccess()` probes once (cached in `blob.access` per token), `putBlob()`
  writes with the right access (client `upload()` gets it as a prop:
  `NewPost`/`ScheduleForm` `access`), `blobViewUrl()` turns a private URL into
  a signed link `/api/media/blob/f.<ext>?u=…&s=…` (HMAC with AUTH_SECRET) that
  302-redirects to a short-lived presigned blob URL (falls back to streaming),
  and `fetchBlob()` reads server-side with the token. Use these for any new
  blob read/write; product image uploads return the signed link.
  The key is read as `BLOB_READ_WRITE_TOKEN`; a store connected with another
  prefix (`<X>_READ_WRITE_TOKEN`) is aliased to it at start
  (`src/lib/blob-token.ts`, `src/instrumentation.ts`).
- **Tracking pixels** (`src/lib/pixels.ts`, `Pixels` in the store layout):
  Meta / Google / TikTok via `NEXT_PUBLIC_*` IDs, plus **Metricool** (image
  pixel `tracker.metricool.com/c3po.jpg?hash=…`, one hit per page view incl.
  client navigation; hash defaulted in code, `NEXT_PUBLIC_METRICOOL_HASH` to
  change or "off"). **All load only after the cookie banner's "Accept"**
  (`hasAnalyticsConsent`); never on admin pages. The cookie policy
  (`src/data/legal/cookies.ts`) names them.
- **Approximate local currency**: the store charges in **EUR only**. Outside
  the euro area an indicative "≈ R$ 279" is shown next to euro prices (cards,
  PDP, bag total, checkout total + a "charged in EUR" note). Country from the
  `x-vercel-ip-country` header → currency (`src/lib/currency.ts`); EUR rates
  from open.er-api.com cached 12 h (`src/lib/currency-rates.ts`, failure → euro
  only, never a made-up value); footer `CurrencySelect` overrides via the
  `k0bra.currency` cookie ("EUR" = euro only). Provided by `CurrencyProvider`
  in the store layout; `ApproxPrice` renders it.
- **Env vars** (see `.env.example`): `DATABASE_URL`, `AUTH_SECRET`,
  `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and optional `ANTHROPIC_API_KEY` (enables the
  Claude-powered recommendations), `RESEND_API_KEY` / `EMAIL_FROM` / `SITE_URL` /
  `CRON_SECRET` (email automations + affiliate discovery), `META_ACCESS_TOKEN` /
  `META_IG_USER_ID` (optional Instagram numbers for the affiliate CRM), `YOUTUBE_CLIENT_ID` / `YOUTUBE_CLIENT_SECRET` (YouTube Shorts). `.env` is gitignored.

## Deployment (Vercel + Neon)

The live site needs a Postgres database. On Vercel: create a **Neon** (or
Supabase) Postgres, set the four env vars above (`DATABASE_URL` = the pooled
Neon URL), then run migrations + seed once:

```bash
# with DATABASE_URL pointing at the hosted DB:
npx prisma migrate deploy
npm run db:seed
```

`postinstall` runs `prisma generate`; `build` runs `prisma generate && next build`.

## Vercel free-plan diet (owner, 13 Dec 2026: "tenta o 3 primeiro")

The owner chose to stay on Vercel Hobby (€0) and cut usage instead of moving
(Oracle signup failed). Keep these in place:
- **Link prefetch is OFF by default** in the store: `Link` from
  `src/i18n/navigation.tsx` is a wrapper with `prefetch={false}` (every store
  page is dynamic, so each prefetched card was a server call). Pass `prefetch`
  explicitly only where it's worth it.
- **Heartbeat** (`Tracker`): every 60 s while visible, max 10 per page.
- **No background jobs on shop visits**: payment reminders, TikTok,
  Instagram, YouTube run from the clock (`/api/cron/tiktok`, cron-job.org;
  payment reminders added there) and from admin visits only. The store layout
  keeps only the claimed one-offs (no-ops after the first run).
- **Scrapers blocked**: `src/middleware.ts` returns 403 to SEO/AI scrapers
  (`BAD_BOTS`: Ahrefs, Semrush, Bytespider, GPTBot, ClaudeBot… — never Google,
  Bing or social previews), and `robots.ts` disallows them.

## Cloudflare Workers (owner, 14–17 Dec 2026: "Workers Paid", migration)

The store also runs on **Cloudflare Workers via OpenNext** (`@opennextjs/cloudflare`,
Workers Paid, $5/mo; the free plan's 3 MB limit is too small — the Worker is
~5.5 MB gzip). Owner's steps: `deploy/CLOUDFLARE.md` (PT); audit:
`deploy/CLOUDFLARE-AUDITORIA.md`. Vercel / Cloud Run / `next start` keep
working from the same code — keep both paths green.
- Build `npm run cf:build`, local run `npx wrangler dev` (needs `.dev.vars`,
  `CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE`, and once
  `opennextjs-cloudflare populateCache local` for the D1 tag table). Workers
  Builds: build `npx opennextjs-cloudflare build`, deploy
  `npx opennextjs-cloudflare deploy`, previews `… upload`.
- `wrangler.jsonc` (name `k0bra-loja`): Hyperdrive (Postgres), KV (data
  cache) + D1 (tags) for `unstable_cache`/`bust()`, smart placement (near
  Neon), `limits.cpu_ms` 120000, observability, Cron Triggers. `worker.ts` is
  the entry: wraps `.open-next/worker.js`, maps crons → `/api/cron/*` with
  `Bearer CRON_SECRET`, and imports the image WASM codecs.
- **Prisma**: `engineType = "client"` + `@prisma/adapter-pg` everywhere.
  `prisma` (src/lib/prisma.ts) is a Proxy: one client per request on Workers
  (Workers can't reuse a socket across requests), a singleton on Node.
- **Images**: `src/lib/image-ops.ts` — sharp (lazy `createRequire`) on Node,
  jSquash WASM on Workers. Workers refuse `WebAssembly.compile(bytes)`, so the
  codecs are imported in `worker.ts` and passed on
  `globalThis.__K0BRA_IMAGE_WASM`. Catalogue photos use Shopify's own
  `?width=` resize (`imgSrc`), `/api/img` only redirects there (0 CPU).
- `@swc/core` is pinned to **1.16.2** (`overrides` in package.json): next-intl's
  plugin requires it when next.config loads, and 1.16.12+ ship a "compressed
  carrier" that must unpack into a cache dir — Cloudflare's build image refuses
  (`ERR_SWC_NATIVE_CACHE`, world-writable parent). 1.16.2 is a plain `.node`.
  Don't lift the pin without a Workers Builds test.
- `wrangler.jsonc` Hyperdrive has a placeholder `localConnectionString`:
  `opennextjs-cloudflare deploy` starts a local platform proxy that throws
  without one on Workers Builds. Never deployed; local dev overrides it.
- **New AUTH_SECRET on Cloudflare** (Vercel's values are "Sensitive", unreadable):
  stored private-photo links (`/api/media/blob/…&s=`) are re-signed by
  `resignBlobLinksIfNeeded` (`src/lib/blob-resign.ts`) from the
  `/api/cron/tiktok` clock (Product.imageUrl/images, Category/Review.imageUrl,
  every Setting value; fingerprint in `blob.resign.secret`). TikTok/YouTube/
  Instagram OAuth tokens (sealed with AUTH_SECRET) need one reconnect; old
  pay/review/unsubscribe links in sent emails stop working. Revolut webhook
  secret: Admin → Pagamentos → register webhook shows a new one.
- `undici` is aliased to the global fetch (`src/lib/shims/undici.ts`,
  `turbopack.resolveAlias`) — @vercel/blob's undici compiles WASM at run time.
- Big bodies stream (`src/lib/stream-upload.ts`): YouTube upload, TikTok
  video chunks, TikTok video download. 128 MB memory per Worker.
- `src/middleware.ts` (edge) replaces `proxy.ts` — OpenNext only supports edge
  middleware officially. Same bot block + next-intl.
- `/api/version` → `host: "cloudflare"`, `build` = `K0BRA_BUILD_ID` (inlined
  at build); `/api/health` counts the Hyperdrive binding as the DB.
- Cloudflare sends the visitor's country (`cf-ipcountry`) → local-currency
  hint works again.
- **Live since 18 Dec 2026**: k0bra.store DNS on Cloudflare (nameservers
  apollo/margot; before: Vercel's), `www` + apex = Worker custom domains,
  Hyperdrive → Neon production branch. Vercel cron jobs disabled,
  cron-job.org jobs left (old key → refused). `keep_vars: true` in
  wrangler.jsonc so dashboard text vars survive deploys (one deploy wiped
  EMAIL_FROM). Revolut set 18 Dec (same secret/public key as Vercel,
  production, new webhook secret; the old Vercel-era webhook still exists in
  Revolut — its deliveries fail the signature, harmless). Apple Pay domain
  `www.k0bra.store` registered (the admin action now always registers the
  SITE_URL host). The apex `k0bra.store` 308-redirects pages to www in
  `src/middleware.ts` (Vercel used to do it). Still unset: TikTok / YouTube /
  Meta / Anthropic keys, pixels.

## Google Cloud Run (owner, 13 Dec 2026: chose "B" — €0, Vercel paused until 11 Jan 2027)

Vercel paused the team for **Fluid Active CPU** (Hobby fair use) until
11 Jan 2027, and the Oracle signup failed, so the store moves to **Cloud Run**
(region **europe-west1**, Tier-1 free tier; Neon stays in London).
Owner's guide: `deploy/CLOUD-RUN.md` (PT). The code still runs on Vercel.
- `Dockerfile` (root): node:22-bookworm-slim, `npm ci` → `prisma generate` →
  `next build` → `npm prune --omit=dev`, runs **`next start`** on `$PORT`
  (8080). **Not** `output: "standalone"`: its server turned next-intl's
  middleware rewrites into absolute `localhost` URLs → unprefixed English
  pages 500 / redirect loop (tested). The build needs **no env vars**.
- **Public config at request time**: `NEXT_PUBLIC_*` would be inlined at build
  (empty on Cloud Build), so the server passes them: `publicPixelConfig()` →
  `<Pixels config>` → `setPixelConfig` (`src/lib/pixels.ts`), and
  `revolutPublicKey()` → `CheckoutClient revolutKey` (`src/lib/public-config.ts`).
  Any new client-side public value must follow this pattern.
- Continuous deploy: Cloud Run "deploy from repository" (Cloud Build GitHub
  app, branch main, Dockerfile). Request-based billing, min 0 / max 2
  instances, 1 vCPU / 1 GiB, timeout 300 s. Artifact Registry cleanup keeps 1
  image (0.5 GB free). Domain: Cloud Run domain mapping (www CNAME
  `ghs.googlehosted.com`, apex A/AAAA).
- Clock: cron-job.org (`/api/cron/tiktok?key=`, every 10 min; `/api/cron/daily`
  and `/api/cron/discover` now also accept `?key=`). CPU is throttled after a
  response on request-based billing, so **never rely on `after()` for work
  that must happen** — put it in a cron route.
- `/api/version` → `host: "cloudrun"`, `revision` (K_REVISION), `build`
  (.next/BUILD_ID), `startedAt`. No commit sha on Cloud Run — verify a deploy
  by a new `build`/`revision` plus the change itself.
- No geo header on Cloud Run → `ipCountry()` is null → prices in euro only.

## Self-hosting: Oracle Cloud + Cloudflare (owner, 12 Dec 2026: "0 euros")

Vercel Hobby paused the project (402 `DEPLOYMENT_DISABLED`, usage limit) and
the owner wants €0/month, so the store is prepared to run on an Oracle Cloud
*Always Free* VM behind a **Cloudflare Tunnel** (no open ports, Cloudflare
does HTTPS + DNS). Owner's step-by-step guide: `deploy/GUIA.md` (PT).
The code still deploys on Vercel too — keep it working on both.
- `deploy/oracle-cloud-init.sh` (pasted in Oracle's "Initialization script";
  no secrets): Node 22 from nodejs.org (checksum), git, cloudflared (official
  apt repo), user `k0bra`, 2 GB swap, `/usr/local/bin/k0bra-setup`.
- `sudo k0bra-setup` → asks a read-only fine-grained GitHub token
  (`/opt/k0bra/.github-token`, used via `k0bra-git-askpass`), clones to
  `/opt/k0bra/repo`, runs `deploy/server/setup.sh`: `/opt/k0bra/.env` from
  `env.template` (owner pastes the Vercel values in nano), `cloudflared service
  install <tunnel token>`, systemd units, `/etc/cron.d/k0bra`, first build.
- **Deploys**: `k0bra-update.timer` runs `deploy/server/release.sh` every 2 min:
  new commit on main → `git archive` into `/opt/k0bra/releases/<sha>` → `npm ci`
  + build → switch the `current` symlink → restart `k0bra.service` → wait for
  `/api/version` to show the sha, else roll back (failed sha in `.failed`, not
  retried). Keeps 3 builds. So after a push, **verify with
  `https://www.k0bra.store/api/version`** (`sha` + `host: "server"|"vercel"`).
- Env is loaded by `deploy/server/with-env.mjs` (Node `util.parseEnv`, no shell
  expansion; blank template lines = unset) — `node --env-file` breaks Next
  build workers (not allowed in NODE_OPTIONS).
- Clock: `/etc/cron.d/k0bra` calls `/api/cron/tiktok` every 5 min,
  `/api/cron/daily` 07:00 and `/api/cron/discover` 05:30 UTC on localhost with
  `Authorization: Bearer $CRON_SECRET` (`deploy/server/cron.sh`), replacing
  Vercel Cron and cron-job.org.
- Geo: `ipCountry(headers)` (`src/lib/geo.ts`) reads `x-vercel-ip-country` or
  Cloudflare's `cf-ipcountry` — use it for any new country lookup.
  `next.config.ts` allows Server Actions from www/apex `k0bra.store`.
- `/api/health` (DB/env diagnostic) is unchanged; `/api/version` is new.
- Files stay on Vercel Blob for now (works off-Vercel with the token); if the
  paused Vercel account blocks it, move to Cloudflare R2 (free 10 GB).

## Commands

```bash
npm run dev        # local dev (http://localhost:3000)
npm run build      # prisma generate + production build
npm run start      # serve the production build
npm run lint       # eslint
npm run db:migrate # prisma migrate deploy
npm run db:seed    # seed the 17 jerseys
```

Local DB: a Postgres must be running and `DATABASE_URL` set in `.env`.
