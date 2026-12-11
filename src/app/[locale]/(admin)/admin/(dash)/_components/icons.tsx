import type { SVGProps } from "react";

/**
 * Lean stroke icons for the admin sidebar / chrome (no external icon dependency).
 * Keyed by module slug ("" = overview); `fallback` covers anything unmapped.
 */
const PATHS: Record<string, string> = {
  "": "M4 13h7V4H4v9Zm9 7h7v-9h-7v9ZM4 20h7v-4H4v4ZM13 4v4h7V4h-7Z", // overview / grid
  products: "M3.5 7 12 3l8.5 4-8.5 4-8.5-4Zm0 0v10l8.5 4 8.5-4V7M12 11v10",
  categories: "M4 5h7v6H4V5Zm9 0h7v6h-7V5ZM4 13h7v6H4v-6Zm9 0h7v6h-7v-6Z",
  inventory: "M3 7h18v13H3V7Zm0 0 2-3h14l2 3M9 11h6",
  orders: "M4 4h12l4 4v12H4V4Zm0 6h16M9 15h6",
  shipping: "M3 6h11v9H3V6Zm11 3h4l3 3v3h-7V9ZM7 18.5a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0Zm12 0a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0Z",
  customers: "M8 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Zm0 0c-3.3 0-6 2.2-6 5v1h12v-1c0-2.8-2.7-5-6-5Zm8-7a3 3 0 0 1 0 6m2 6h4v-1c0-2.3-1.9-4.2-4.5-4.7",
  payments: "M2 7h20v10H2V7Zm0 4h20M6 15h4",
  discounts: "M8.5 8.5h.01M15.5 15.5h.01M7 17 17 7M5 5h5l9 9-5 5-9-9V5Z",
  storefront: "M4 9h16v11H4V9Zm0 0 1.5-5h13L20 9M9 20v-6h6v6",
  support: "M4 5h16v11H8l-4 4V5Zm5 6h.01M12 11h.01M15 11h.01",
  analytics: "M4 20V4m0 16h16M8 16v-5m4 5V8m4 8v-3",
  settings:
    "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm8.4-3a8.4 8.4 0 0 0-.1-1.2l2-1.5-2-3.4-2.3 1a8 8 0 0 0-2-1.2L15.5 2h-4l-.4 2.5a8 8 0 0 0-2 1.2l-2.3-1-2 3.4 2 1.5a8.4 8.4 0 0 0 0 2.4l-2 1.5 2 3.4 2.3-1a8 8 0 0 0 2 1.2l.4 2.5h4l.4-2.5a8 8 0 0 0 2-1.2l2.3 1 2-3.4-2-1.5c.07-.4.1-.8.1-1.2Z",
  marketing: "M3 11v2l13 5V6L3 11Zm0 0H2m14-5 4-2v14l-4-2M7 13v5",
  automations: "M12 2v4m0 12v4m10-10h-4M6 12H2m14.5-6.5-2.8 2.8M8.3 15.7l-2.8 2.8m13 0-2.8-2.8M8.3 8.3 5.5 5.5M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z",
  agents: "M12 7V4M9 4h6M5 7h14v8H5V7Zm2 12h10M9 11h.01M15 11h.01",
  api: "M8 3 4 7l4 4m8-8 4 4-4 4M14 4l-4 16",
  logs: "M5 4h11l3 3v13H5V4Zm3 6h8M8 13h8M8 16h5",
  security: "M12 3 5 6v5c0 4 3 7 7 9 4-2 7-5 7-9V6l-7-3Zm0 7v4",
  code: "m8 8-4 4 4 4m8-8 4 4-4 4M13 6l-2 12",
  affiliates: "M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM2.5 19c.6-3 2.8-5 5.5-5s4.9 2 5.5 5M16 11a2.5 2.5 0 1 0 0-5M17 14c2.3.3 4 2.2 4.5 5",
  instagram: "M7 3h10a4 4 0 0 1 4 4v10a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4Zm5 5a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm5.5-1.5h.01", // camera
  tiktok: "M4 4h16v12H4V4Zm4 4h.01M4 13l4-3 3 2 4-4 5 5M12 18v3m-3-2 3 3 3-3", // photos → download
  social: "M4 5h16v15H4V5Zm0 5h16M8 3v4m8-4v4M8 14h2m4 0h2M8 17h2", // calendar
  kore: "M4 4h16v12H4V4Zm4 4h.01M4 13l4-3 3 2 4-4 5 5M12 18v3m-3-2 3 3 3-3", // photos → download
  reviews: "M12 3.5l2.6 5.3 5.9.9-4.2 4.1 1 5.8L12 17l-5.3 2.6 1-5.8-4.2-4.1 5.9-.9L12 3.5Z",
};

const FALLBACK = "M4 5h16v14H4V5Zm0 5h16";

export function ModuleIcon({ slug, ...props }: { slug: string } & SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      {...props}
    >
      <path d={PATHS[slug] ?? FALLBACK} />
    </svg>
  );
}

export function BellIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden {...props}>
      <path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0" />
    </svg>
  );
}

export function SearchIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden {...props}>
      <circle cx="11" cy="11" r="7" />
      <path d="m21 21-4.3-4.3" />
    </svg>
  );
}
