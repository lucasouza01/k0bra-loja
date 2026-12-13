import type { ComponentProps } from "react";
import { createNavigation } from "next-intl/navigation";
import { routing } from "./routing";

/**
 * Locale-aware navigation helpers. Use these (`Link`, `useRouter`, etc.)
 * instead of the ones from `next/navigation` so that the active locale prefix
 * is handled automatically.
 */
const nav = createNavigation(routing);
export const { redirect, usePathname, useRouter, getPathname } = nav;

/**
 * `Link` with prefetch OFF by default (owner, 13 Dec 2026: Vercel's free plan
 * was paused for usage). Every store page is dynamic, so each prefetch of a
 * card/link in view was a server call — a grid of 24 shirts = 24 calls per
 * scroll. Pass `prefetch` explicitly to turn it back on for one link.
 */
export function Link({ prefetch = false, ...props }: ComponentProps<typeof nav.Link>) {
  return <nav.Link prefetch={prefetch} {...props} />;
}
