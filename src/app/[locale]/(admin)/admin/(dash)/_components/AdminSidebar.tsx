"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ADMIN_MODULES, moduleHref } from "@/lib/admin-nav";
import { cn } from "@/lib/cn";

/** True when `href` is the active module for the current path (locale-agnostic). */
function isActive(pathname: string, href: string): boolean {
  // Strip a leading locale segment (e.g. /pt/admin -> /admin).
  const path = pathname.replace(/^\/(pt|es|fr)(?=\/)/, "");
  if (href === "/admin") return path === "/admin";
  return path === href || path.startsWith(href + "/");
}

export function AdminSidebar({ email }: { email: string }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const nav = (
    <nav className="flex flex-col">
      {ADMIN_MODULES.map((m) => {
        const href = moduleHref(m.slug);
        const active = isActive(pathname, href);
        return (
          <Link
            key={m.num}
            href={href}
            onClick={() => setOpen(false)}
            aria-current={active ? "page" : undefined}
            className={cn(
              "group flex items-start gap-3 border-l-2 px-4 py-2.5 transition-colors",
              active
                ? "border-ink bg-cloud text-ink"
                : "border-transparent text-mute hover:border-line-strong hover:bg-cloud/50 hover:text-ink",
            )}
          >
            <span className="mt-0.5 font-mono text-[10px] tabular-nums text-faint">{m.num}</span>
            <span className="min-w-0">
              <span className="block font-mono text-[12px] uppercase tracking-[0.12em]">{m.title}</span>
              <span className="mt-0.5 block text-[11px] leading-tight text-faint">{m.blurb}</span>
            </span>
          </Link>
        );
      })}
    </nav>
  );

  return (
    <>
      {/* Mobile toggle */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="fixed bottom-4 right-4 z-50 border border-line-strong bg-ink px-4 py-2.5 font-mono text-[11px] uppercase tracking-[0.12em] text-on-ink lg:hidden"
        aria-expanded={open}
      >
        {open ? "Close" : "Menu"}
      </button>

      {/* Sidebar */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 w-[264px] overflow-y-auto border-r border-line bg-paper transition-transform lg:translate-x-0",
          open ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="border-b border-line px-4 py-5">
          <p className="display text-lg text-ink">STORE ADMIN</p>
          <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.14em] text-faint">
            Football Jersey Store · Administration
          </p>
        </div>
        {nav}
        <div className="mt-2 border-t border-line px-4 py-4">
          <p className="truncate font-mono text-[11px] text-faint">{email}</p>
          <div className="mt-3 flex flex-col gap-2">
            <Link
              href="/"
              className="font-mono text-[11px] uppercase tracking-[0.12em] text-mute transition-colors hover:text-ink"
            >
              View store ↗
            </Link>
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
