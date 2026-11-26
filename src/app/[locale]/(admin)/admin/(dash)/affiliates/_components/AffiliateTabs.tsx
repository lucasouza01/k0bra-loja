"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";

const TABS = [
  { href: "/admin/affiliates", label: "CRM", match: (p: string) => p === "/admin/affiliates" || p.startsWith("/admin/affiliates/crm") },
  { href: "/admin/affiliates/replies", label: "Replies", match: (p: string) => p.startsWith("/admin/affiliates/replies") },
  { href: "/admin/affiliates/partners", label: "Partners", match: (p: string) => p.startsWith("/admin/affiliates/partners") },
  { href: "/admin/affiliates/payouts", label: "Payouts", match: (p: string) => p.startsWith("/admin/affiliates/payouts") },
];

export function AffiliateTabs() {
  const path = usePathname().replace(/^\/(pt|es|fr)(?=\/)/, "");
  return (
    <nav className="no-scrollbar flex gap-1 overflow-x-auto border-b border-line">
      {TABS.map((t) => {
        const active = t.match(path);
        return (
          <Link
            key={t.href}
            href={t.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "shrink-0 border-b-2 px-4 py-2.5 text-sm transition-colors",
              active ? "border-[var(--accent)] font-medium text-[color:var(--accent)]" : "border-transparent text-mute hover:text-ink",
            )}
          >
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
