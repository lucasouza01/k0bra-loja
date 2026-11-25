"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { moduleBySlug, moduleHref, type AdminModule } from "@/lib/admin-nav";
import { cn } from "@/lib/cn";
import { ModuleIcon } from "./icons";

/** Sidebar sections — every module grouped, in a sensible SaaS order. */
const GROUPS: { label: string; slugs: string[] }[] = [
  { label: "General", slugs: [""] },
  { label: "Commerce", slugs: ["products", "categories", "inventory", "orders", "shipping", "payments", "discounts"] },
  { label: "People", slugs: ["customers", "support"] },
  { label: "Content", slugs: ["storefront", "reviews"] },
  { label: "Insights", slugs: ["analytics", "logs"] },
  { label: "Growth", slugs: ["affiliates", "marketing", "automations", "agents"] },
  { label: "System", slugs: ["api", "security", "code", "settings"] },
];

/** True when `href` is the active module for the current path (locale-agnostic). */
function isActive(pathname: string, href: string): boolean {
  const path = pathname.replace(/^\/(pt|es|fr)(?=\/)/, "");
  if (href === "/admin") return path === "/admin";
  return path === href || path.startsWith(href + "/");
}

const DOT: Record<string, string> = { partial: "bg-[#f59e0b]", integration: "bg-[#c2c6cf]" };

export function AdminSidebar({ email }: { email: string }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const initials = (email.slice(0, 2) || "A").toUpperCase();

  const item = (m: AdminModule) => {
    const href = moduleHref(m.slug);
    const active = isActive(pathname, href);
    return (
      <Link
        key={m.num}
        href={href}
        onClick={() => setOpen(false)}
        aria-current={active ? "page" : undefined}
        className={cn(
          "group flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors",
          active
            ? "bg-[var(--accent-soft)] font-medium text-[color:var(--accent)]"
            : "text-mute hover:bg-cloud hover:text-ink",
        )}
      >
        <ModuleIcon
          slug={m.slug}
          className={cn("h-[18px] w-[18px] shrink-0", active ? "text-[color:var(--accent)]" : "text-faint group-hover:text-ink")}
        />
        <span className="min-w-0 flex-1 truncate">{m.title}</span>
        {m.status !== "live" && <span className={cn("h-1.5 w-1.5 shrink-0 rounded-full", DOT[m.status])} aria-hidden />}
      </Link>
    );
  };

  const nav = (
    <nav className="flex flex-col gap-5 px-3 py-4">
      {GROUPS.map((g) => (
        <div key={g.label}>
          <p className="px-3 pb-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-faint">{g.label}</p>
          <div className="flex flex-col gap-0.5">
            {g.slugs.map((s) => moduleBySlug(s)).filter(Boolean).map((m) => item(m!))}
          </div>
        </div>
      ))}
    </nav>
  );

  // Key modules for the mobile bottom tab bar (the rest live under "Menu").
  const TABS = ["", "products", "orders", "analytics"];

  return (
    <>
      {/* Mobile bottom tab bar */}
      <nav className="fixed inset-x-0 bottom-0 z-50 flex items-stretch border-t border-line bg-ink text-on-ink lg:hidden">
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
                active ? "text-on-ink" : "text-on-ink/45",
              )}
            >
              <ModuleIcon slug={slug} className="h-5 w-5" />
              <span className="truncate">{m.title}</span>
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-expanded={open}
          className={cn("flex flex-1 flex-col items-center gap-1 py-2.5 text-[10px] font-medium transition-colors", open ? "text-on-ink" : "text-on-ink/45")}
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
          "fixed inset-y-0 left-0 z-40 flex w-[260px] flex-col overflow-y-auto border-r border-line bg-card transition-transform lg:translate-x-0",
          open ? "translate-x-0" : "-translate-x-full",
        )}
      >
        {/* Brand */}
        <div className="flex items-center gap-3 border-b border-line px-5 py-4">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--accent)] font-mono text-[13px] font-bold text-[color:var(--accent-ink)]">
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
          <div className="flex items-center gap-3 rounded-lg px-2 py-2">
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
          className="fixed inset-0 z-30 bg-ink/20 lg:hidden"
        />
      )}
    </>
  );
}
