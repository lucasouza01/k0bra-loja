import { redirect } from "next/navigation";

/** instagram now lives in Admin → Redes sociais (one tab with the calendar, TikTok and Instagram). */
export default async function OldInstagramTab({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const q = new URLSearchParams({ tab: "instagram", ...(await searchParams) }).toString();
  redirect(`/admin/social?${q}`);
}
