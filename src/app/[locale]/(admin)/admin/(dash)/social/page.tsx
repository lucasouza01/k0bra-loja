import Link from "next/link";
import { moduleBySlug } from "@/lib/admin-nav";
import { cn } from "@/lib/cn";
import { resetSocialQueuesOnce } from "@/lib/social";
import { applyReelCaptionOnce } from "@/lib/instagram-post";
import { TikTokTab } from "../tiktok/TikTokTab";
import { InstagramTab } from "../instagram/InstagramTab";
import { SocialCalendar } from "./SocialCalendar";

export const dynamic = "force-dynamic";
// "Publicar já", "Enviar já para os rascunhos" and TikTok video links wait for the networks (≈20–90 s).
export const maxDuration = 120;
export const metadata = { title: "Admin — Redes sociais" };

const TABS = [
  ["calendario", "Calendário"],
  ["tiktok", "TikTok"],
  ["instagram", "Instagram"],
] as const;
type Tab = (typeof TABS)[number][0];

/**
 * Admin → Redes sociais: ONE tab for the calendar (both networks' real queues +
 * "onde estamos"), the TikTok tools and the Instagram tools (?tab=…).
 */
export default async function SocialPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  await resetSocialQueuesOnce(); // one-off "começar do zero" (no-op after the first run)
  await applyReelCaptionOnce(); // one-off: standard Reel caption "Available in bio 🎄"
  const tab: Tab = TABS.some(([k]) => k === sp.tab) ? (sp.tab as Tab) : "calendario";
  const mod = moduleBySlug("social")!;

  // Title + tabs; each tab puts it in its own top bar next to its key numbers (bento layout).
  const nav = (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <h1 className="text-[18px] font-semibold tracking-tight text-ink">{mod.title}</h1>
      <nav className="flex w-fit flex-wrap gap-1 rounded-full border border-line bg-card p-1" aria-label="Secções">
        {TABS.map(([k, label]) => (
          <Link
            key={k}
            href={k === "calendario" ? "/admin/social" : `/admin/social?tab=${k}`}
            aria-current={tab === k ? "page" : undefined}
            className={cn(
              "rounded-full px-3.5 py-1.5 text-[14px] transition-colors",
              tab === k ? "bg-ink font-medium text-on-ink" : "text-mute hover:bg-cloud hover:text-ink",
            )}
          >
            {label}
          </Link>
        ))}
      </nav>
    </div>
  );

  return (
    // The owner uses this page in a half-height window: everything fits the screen.
    <div className="flex flex-col gap-3 sm:-mt-5 lg:-mb-9">
      {tab === "tiktok" ? (
        <TikTokTab searchParams={sp} nav={nav} />
      ) : tab === "instagram" ? (
        <InstagramTab searchParams={sp} nav={nav} />
      ) : (
        <SocialCalendar day={sp.day} edit={sp.edit === "1"} nav={nav} />
      )}
    </div>
  );
}
