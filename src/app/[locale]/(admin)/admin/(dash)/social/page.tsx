import Link from "next/link";
import { moduleBySlug } from "@/lib/admin-nav";
import { cn } from "@/lib/cn";
import { resetSocialQueuesOnce } from "@/lib/social";
import { applyReelCaptionOnce } from "@/lib/instagram-post";
import { PageHeader } from "../_components/ui";
import { TikTokTab } from "../tiktok/TikTokTab";
import { InstagramTab } from "../instagram/InstagramTab";
import { YouTubeTab } from "../youtube/YouTubeTab";
import { SocialCalendar } from "./SocialCalendar";

export const dynamic = "force-dynamic";
// "Publicar já", "Enviar já para os rascunhos" and TikTok video links wait for the networks (≈20–90 s).
export const maxDuration = 120;
export const metadata = { title: "Admin — Redes sociais" };

const TABS = [
  ["calendario", "Calendário"],
  ["tiktok", "TikTok"],
  ["instagram", "Instagram"],
  ["youtube", "YouTube"],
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

  return (
    <div className="flex flex-col gap-6">
      <PageHeader module={mod} />
      <nav className="-mt-4 flex w-fit flex-wrap gap-1 rounded-xl border border-line bg-card p-1" aria-label="Secções">
        {TABS.map(([k, label]) => (
          <Link
            key={k}
            href={k === "calendario" ? "/admin/social" : `/admin/social?tab=${k}`}
            aria-current={tab === k ? "page" : undefined}
            className={cn(
              "rounded-lg px-4 py-2 text-[14px] transition-colors",
              tab === k ? "bg-ink font-medium text-on-ink" : "text-mute hover:bg-cloud hover:text-ink",
            )}
          >
            {label}
          </Link>
        ))}
      </nav>
      {tab === "tiktok" ? (
        <TikTokTab searchParams={sp} />
      ) : tab === "instagram" ? (
        <InstagramTab searchParams={sp} />
      ) : tab === "youtube" ? (
        <YouTubeTab searchParams={sp} />
      ) : (
        <SocialCalendar day={sp.day} edit={sp.edit === "1"} filter={sp.f} />
      )}
    </div>
  );
}
