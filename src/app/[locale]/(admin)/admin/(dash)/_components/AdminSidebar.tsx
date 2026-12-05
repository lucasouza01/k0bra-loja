"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { moduleBySlug, moduleHref, type AdminModule } from "@/lib/admin-nav";
import { cn } from "@/lib/cn";
import { ModuleIcon } from "./icons";

/** Always-visible core — the handful of modules used day to day. Everything
 *  else lives, one click away, behind the "More" disclosure below: all 21
 *  modules stay reachable, but the sidebar itself no longer reads as a wall
 *  of 21 equally-weighted tabs. */
const PINNED = ["", "products", "orders", "customers", "affiliates", "analytics"];

/** The rest, lightly grouped so the collapsed panel is still scannable. */
const MORE_GROUPS: { label: string; slugs: string[] }[] = [
  { label: "Catalog", slugs: ["categories", "inventory", "discounts", "storefront", "reviews"] },
  { label: "Operations", slugs: ["shipping", "payments", "support", "logs", "security"] },
  { label: "Growth", slugs: ["marketing", "tiktok", "tiktok-schedule", "automations", "agents"] },
  { label: "System", slugs: ["api", "code", "settings"] },
];

/** True when `href` is the active module for the current path (locale-agnostic). */
function isActive(pathname: string, href: string): boolean {
  const path = pathname.replace(/^\/(pt|es|fr)(?=\/)/, "");
  if (href === "/admin") return path === "/admin";
  return path === href || path.startsWith(href + "/");
}

export function AdminSidebar({ email }: { email: string }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const initials = (email.slice(0, 2) || "A").toUpperCase();

  const item = (m: AdminModule, variant: "pinned" | "nested" = "pinned") => {
    const href = moduleHref(m.slug);
    const active = isActive(pathname, href);
    return (
      <Link
        key={m.num}
        href={href}
        onClick={() => setOpen(false)}
        aria-current={active ? "page" : undefined}
        className={cn(
          "group flex items-center gap-3 rounded-xl px-3 text-sm transition-colors",
          variant === "pinned" ? "py-2.5" : "py-2",
          active ? "bg-cloud-2 font-medium text-ink" : "text-mute hover:bg-cloud hover:text-ink",
        )}
      >
        <ModuleIcon
          slug={m.slug}
          className={cn("h-[18px] w-[18px] shrink-0", active ? "text-[color:var(--accent)]" : "text-faint group-hover:text-ink")}
        />
        <span className="min-w-0 flex-1 truncate">{m.title}</span>
      </Link>
    );
  };

  const moreActive = MORE_GROUPS.some((g) => g.slugs.some((s) => isActive(pathname, moduleHref(s))));

  const nav = (
    <nav className="flex flex-col gap-1 px-3 py-4">
      {PINNED.map((s) => moduleBySlug(s)).filter(Boolean).map((m) => item(m!))}

      <details className="group/more mt-2" open={moreActive || undefined}>
        <summary className="flex cursor-pointer list-none items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-sm text-mute transition-colors hover:bg-cloud hover:text-ink [&::-webkit-details-marker]:hidden">
          <span className="flex items-center gap-3">
            <span className="flex h-[18px] w-[18px] shrink-0 items-center justify-center">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden>
                <circle cx="5" cy="12" r="1.4" fill="currentColor" stroke="none" />
                <circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none" />
                <circle cx="19" cy="12" r="1.4" fill="currentColor" stroke="none" />
              </svg>
            </span>
            More
          </span>
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="shrink-0 text-faint transition-transform group-open/more:rotate-180"
            aria-hidden
          >
            <path d="m6 9 6 6 6-6" />
          </svg>
        </summary>
        <div className="mt-1 flex flex-col gap-4 pb-1 pl-1 pt-2">
          {MORE_GROUPS.map((g) => (
            <div key={g.label}>
              <p className="px-3 pb-1 font-mono text-[10px] uppercase tracking-[0.14em] text-faint">{g.label}</p>
              <div className="flex flex-col gap-0.5">
                {g.slugs.map((s) => moduleBySlug(s)).filter(Boolean).map((m) => item(m!, "nested"))}
              </div>
            </div>
          ))}
        </div>
      </details>
    </nav>
  );

  // Key modules for the mobile bottom tab bar (the rest live under "Menu").
  const TABS = ["", "products", "orders", "analytics"];

  return (
    <>
      {/* Mobile bottom tab bar */}
      <nav className="fixed inset-x-0 bottom-0 z-50 flex items-stretch border-t border-line bg-card/95 backdrop-blur lg:hidden">
        {TABS.map((slug) => {
          const m = moduleBySlug(slug);
          if (!m) return null;
          const href = moduleHref(slug);
          const active = isActive(pathname, href);
          return (
            <Link
              key={slug || "overview"}
              href={href}
              className={cn(
                "flex flex-1 flex-col items-center gap-1 py-2.5 text-[10px] font-medium transition-colors",
                active ? "text-ink" : "text-faint",
              )}
            >
              <ModuleIcon slug={slug} className={cn("h-5 w-5", active && "text-[color:var(--accent)]")} />
              <span className="truncate">{m.title}</span>
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-expanded={open}
          className={cn("flex flex-1 flex-col items-center gap-1 py-2.5 text-[10px] font-medium transition-colors", open ? "text-ink" : "text-faint")}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
            <path d="M4 7h16M4 12h16M4 17h16" />
          </svg>
          <span>Menu</span>
        </button>
      </nav>

      {/* Sidebar */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex w-[264px] flex-col overflow-y-auto border-r border-line bg-card transition-transform lg:translate-x-0",
          open ? "translate-x-0" : "-translate-x-full",
        )}
      >
        {/* Brand */}
        <div className="flex items-center gap-3 border-b border-line px-5 py-4">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--accent)] font-mono text-[13px] font-bold text-[color:var(--accent-ink)]">
            K0
          </span>
          <span className="min-w-0">
            <span className="block text-sm font-semibold text-ink">K0bra</span>
            <span className="block font-mono text-[10px] uppercase tracking-[0.14em] text-faint">Admin console</span>
          </span>
        </div>

        {nav}

        {/* User */}
        <div className="mt-auto border-t border-line px-3 py-3">
          <div className="flex items-center gap-3 rounded-xl px-2 py-2">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-cloud-2 text-[12px] font-semibold text-ink">
              {initials}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13px] text-ink">{email}</span>
              <Link href="/" className="font-mono text-[10px] uppercase tracking-[0.12em] text-faint transition-colors hover:text-[color:var(--accent)]">
                View store ↗
              </Link>
            </span>
          </div>
        </div>
      </aside>

      {/* Backdrop on mobile */}
      {open && (
        <button
          type="button"
          aria-label="Close menu"
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-30 bg-black/50 lg:hidden"
        />
      )}
    </>
  );
}
