import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { logout } from "../login/actions";
import { AdminSidebar } from "./_components/AdminSidebar";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const session = await getSession();
  if (!session) redirect("/admin/login");

  return (
    <div className="min-h-dvh bg-paper lg:pl-[264px]">
      <AdminSidebar email={session.email} />

      <div className="flex min-h-dvh flex-col">
        <header className="sticky top-0 z-20 flex items-center justify-between gap-4 border-b border-line bg-paper/95 px-4 py-3 backdrop-blur sm:px-8">
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-faint">K0BRA Admin</p>
          <form action={logout}>
            <button
              type="submit"
              className="border border-line-strong px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.12em] text-ink transition-colors hover:bg-ink hover:text-on-ink"
            >
              Logout
            </button>
          </form>
        </header>

        <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-8 sm:px-8 sm:py-10">{children}</main>
      </div>
    </div>
  );
}
