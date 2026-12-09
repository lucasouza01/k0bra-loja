import { redirect } from "next/navigation";

/** tiktok now lives in Admin → Redes sociais (one tab with the calendar, TikTok and Instagram). */
export default async function OldTiktokTab({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const q = new URLSearchParams({ tab: "tiktok", ...(await searchParams) }).toString();
  redirect(`/admin/social?${q}`);
}
