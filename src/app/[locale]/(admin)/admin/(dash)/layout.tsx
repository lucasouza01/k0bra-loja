import type { ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { countPendingOrders } from "@/lib/analytics";
import { after } from "next/server";
import { runTikTokIfDue } from "@/lib/tiktok-post";
import { runInstagramIfDue } from "@/lib/instagram-post";
import { runYouTubeIfDue } from "@/lib/youtube-post";
import { logout } from "../login/actions";
import { AdminSidebar } from "./_components/AdminSidebar";
import { BellIcon, SearchIcon } from "./_components/icons";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const session = await getSession();
  if (!session) redirect("/admin/login");
  const pending = await countPendingOrders();
  // After the page is sent: publish any due TikTok posts (throttled, never blocks).
  after(runTikTokIfDue);
  after(runInstagramIfDue);
  after(runYouTubeIfDue);

  return (
    <div className="admin min-h-dvh bg-paper lg:pl-[260px]">
      <AdminSidebar email={session.email} />

      <div className="flex min-h-dvh flex-col">
        <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-line bg-paper/90 px-4 py-3 backdrop-blur sm:px-6">
          {/* Global search → products (real, uses the ?q= filter) */}
          <form action="/admin/products" method="get" className="relative w-full max-w-md" role="search">
            <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" />
            <input
              name="q"
              placeholder="Procurar produtos, SKU, equipa…"
              aria-label="Procurar produtos"
              className="h-10 w-full rounded-full border border-line bg-cloud pl-10 pr-3 text-sm text-ink placeholder:text-faint focus:border-[var(--accent)] focus:bg-card focus:outline-none"
            />
          </form>

          <div className="ml-auto flex items-center gap-2">
            <Link
              href={pending ? "/admin/orders?f=tofulfil" : "/admin/orders"}
              aria-label={`Encomendas${pending ? ` — ${pending} por enviar` : ""}`}
              className="relative flex h-10 w-10 items-center justify-center rounded-full border border-line text-mute transition-colors hover:bg-cloud hover:text-ink"
            >
              <BellIcon className="h-[18px] w-[18px]" />
              {pending > 0 && (
                <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-[var(--accent)] ring-2 ring-[color:var(--color-card)]" />
              )}
            </Link>
            <form action={logout}>
              <button
                type="submit"
                className="h-10 rounded-full border border-line px-4 font-mono text-[11px] uppercase tracking-[0.1em] text-ink transition-colors hover:bg-ink hover:text-on-ink"
              >
                Sair
              </button>
            </form>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 pt-7 pb-24 sm:px-6 sm:pt-9 lg:pb-9">{children}</main>
      </div>
    </div>
  );
}
