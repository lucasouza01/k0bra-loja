import { redirect } from "next/navigation";

/** The scheduler now lives in the single TikTok tab. */
export default async function OldTikTokSchedule({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const q = new URLSearchParams(await searchParams).toString();
  redirect(`/admin/tiktok${q ? `?${q}` : ""}`);
}
