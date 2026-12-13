// Advertising pixels (client-side), loaded ONLY after the visitor accepts
// analytics/marketing cookies. IDs come from public env vars — set the ones you
// use and redeploy; the rest stay off. Supports Meta Pixel, Google (GA4 and/or
// Google Ads) and TikTok. Standard events: PageView, AddToCart, Purchase.
import { hasAnalyticsConsent } from "./consent";

// IDs are read at build time (Vercel) and can be replaced at request time by
// the server (`<Pixels config>` → `setPixelConfig`), so a host that builds
// without env vars (Google Cloud Run, Dec 2026) still gets them.
export type PixelConfig = { meta?: string; ga?: string; ads?: string; tiktok?: string; metricool?: string };
let META = process.env.NEXT_PUBLIC_META_PIXEL_ID?.trim();
let GA = process.env.NEXT_PUBLIC_GA_ID?.trim(); // GA4: G-XXXXXXX
let ADS = process.env.NEXT_PUBLIC_GOOGLE_ADS_ID?.trim(); // Google Ads: AW-XXXXXXXXX
let TIKTOK = process.env.NEXT_PUBLIC_TIKTOK_PIXEL_ID?.trim();
// Metricool web tracking (visits shown next to the social stats). The hash is
// public (it sits in every page's HTML); an env var can replace or ("off") remove it.
const DEFAULT_METRICOOL = "b7b9df025d3e641f9615ab8038a3193c";
const metricoolFrom = (v?: string) => (v === "off" ? "" : v || DEFAULT_METRICOOL);
let METRICOOL = metricoolFrom(process.env.NEXT_PUBLIC_METRICOOL_HASH?.trim());

/** Server-side values (see `publicPixelConfig`) win over the build-time ones. */
export function setPixelConfig(c: PixelConfig) {
  if (c.meta) META = c.meta;
  if (c.ga) GA = c.ga;
  if (c.ads) ADS = c.ads;
  if (c.tiktok) TIKTOK = c.tiktok;
  if (c.metricool) METRICOOL = metricoolFrom(c.metricool);
}

const CURRENCY = "EUR";

type W = Window & {
  fbq?: (...args: unknown[]) => void;
  gtag?: (...args: unknown[]) => void;
  ttq?: { page: () => void; track: (name: string, data?: unknown) => void; load: (id: string) => void };
};

let loaded = false;

export function pixelsConfigured(): boolean {
  return Boolean(META || GA || ADS || TIKTOK || METRICOOL);
}

/** Metricool's tracking pixel: one image request per page view (it reads the page from the referrer). */
function metricoolHit() {
  if (!METRICOOL) return;
  const img = new Image();
  img.referrerPolicy = "no-referrer-when-downgrade"; // send the full page URL, not just the domain
  img.src = `https://tracker.metricool.com/c3po.jpg?hash=${encodeURIComponent(METRICOOL)}&_=${Date.now()}`;
}

function injectInline(js: string) {
  const s = document.createElement("script");
  s.textContent = js;
  document.head.appendChild(s);
}

function injectSrc(src: string) {
  const s = document.createElement("script");
  s.async = true;
  s.src = src;
  document.head.appendChild(s);
}

/** Load every configured pixel once, if the visitor has consented. */
export function loadPixels(): void {
  if (loaded || typeof window === "undefined") return;
  if (!hasAnalyticsConsent() || !pixelsConfigured()) return;
  loaded = true;

  metricoolHit();

  if (META) {
    injectInline(
      `!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${META}');fbq('track','PageView');`,
    );
  }

  if (GA || ADS) {
    const primary = GA || ADS!;
    injectSrc(`https://www.googletagmanager.com/gtag/js?id=${primary}`);
    injectInline(
      `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}window.gtag=gtag;gtag('js',new Date());${GA ? `gtag('config','${GA}');` : ""}${ADS ? `gtag('config','${ADS}');` : ""}`,
    );
  }

  if (TIKTOK) {
    injectInline(
      `!function(w,d,t){w.TiktokAnalyticsObject=t;var ttq=w[t]=w[t]||[];ttq.methods=['page','track','identify','instances','debug','on','off','once','ready','alias','group','enableCookie','disableCookie'];ttq.setAndDefer=function(t,e){t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}};for(var i=0;i<ttq.methods.length;i++)ttq.setAndDefer(ttq,ttq.methods[i]);ttq.instance=function(t){for(var e=ttq._i[t]||[],n=0;n<ttq.methods.length;n++)ttq.setAndDefer(e,ttq.methods[n]);return e};ttq.load=function(e,n){var r='https://analytics.tiktok.com/i18n/pixel/events.js';ttq._i=ttq._i||{};ttq._i[e]=[];ttq._i[e]._u=r;ttq._t=ttq._t||{};ttq._t[e]=+new Date;ttq._o=ttq._o||{};ttq._o[e]=n||{};var o=d.createElement('script');o.type='text/javascript';o.async=!0;o.src=r+'?sdkid='+e+'&lib='+t;var a=d.getElementsByTagName('script')[0];a.parentNode.insertBefore(o,a)};ttq.load('${TIKTOK}');ttq.page()}(window,document,'ttq');`,
    );
  }
}

export function pixelPageView(): void {
  if (!loaded || typeof window === "undefined") return;
  const w = window as W;
  if (META && w.fbq) w.fbq("track", "PageView");
  if (TIKTOK && w.ttq) w.ttq.page();
  if ((GA || ADS) && w.gtag) w.gtag("event", "page_view");
  metricoolHit();
}

export function pixelAddToCart(value?: number): void {
  if (!loaded || typeof window === "undefined") return;
  const w = window as W;
  if (META && w.fbq) w.fbq("track", "AddToCart", { value, currency: CURRENCY });
  if (TIKTOK && w.ttq) w.ttq.track("AddToCart", { value, currency: CURRENCY });
  if ((GA || ADS) && w.gtag) w.gtag("event", "add_to_cart", { value, currency: CURRENCY });
}

export function pixelPurchase(value?: number, ref?: string): void {
  if (!loaded || typeof window === "undefined") return;
  const w = window as W;
  if (META && w.fbq) w.fbq("track", "Purchase", { value, currency: CURRENCY });
  if (TIKTOK && w.ttq) w.ttq.track("CompletePayment", { value, currency: CURRENCY });
  if (GA && w.gtag) w.gtag("event", "purchase", { value, currency: CURRENCY, transaction_id: ref });
  if (ADS && w.gtag) w.gtag("event", "conversion", { send_to: ADS, value, currency: CURRENCY, transaction_id: ref });
}
