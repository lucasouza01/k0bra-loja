import { redirect } from "next/navigation";

/** The scheduler now lives in Admin → Redes sociais → TikTok. */
export default async function OldTikTokSchedule({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const q = new URLSearchParams(await searchParams).toString();
  redirect(`/admin/social?tab=tiktok${q ? `&${q}` : ""}`);
}
