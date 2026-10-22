import { createNavigation } from "next-intl/navigation";
import { routing } from "./routing";

/**
 * Locale-aware navigation helpers. Use these (`Link`, `useRouter`, etc.)
 * instead of the ones from `next/navigation` so that the active locale prefix
 * is handled automatically.
 */
export const { Link, redirect, usePathname, useRouter, getPathname } =
  createNavigation(routing);
