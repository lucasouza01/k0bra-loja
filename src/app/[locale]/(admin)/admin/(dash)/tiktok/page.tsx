import { moduleBySlug } from "@/lib/admin-nav";
import { PageHeader, Panel } from "../_components/ui";
import { TikTokSaver } from "./TikTokSaver";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin — TikTok Saver" };

export default async function TikTokPage({
  searchParams,
}: {
  searchParams: Promise<{ url?: string }>;
}) {
  const { url } = await searchParams;
  const mod = moduleBySlug("tiktok")!;

  return (
    <>
      <PageHeader module={mod} />

      <p className="mb-5 max-w-2xl text-[12px] leading-relaxed text-faint">
        In TikTok, open a photo carousel, tap <span className="text-ink">Share → Copy link</span>, then paste it
        here. On a phone, <span className="text-ink">Save all</span> opens the share menu, where{" "}
        <span className="text-ink">Save images</span> puts every photo in your gallery; on a computer it downloads a
        .zip. Only repost photos you own or have the creator&rsquo;s permission to use.
      </p>

      <Panel title="Save a carousel">
        <TikTokSaver initialUrl={url} />
      </Panel>
    </>
  );
}
