import { setRequestLocale } from "next-intl/server";
import {
  PlaceholderBody,
  placeholderMetadata,
} from "@/components/PlaceholderPage";

const KEY = "shipping" as const;
const GROUP = "help" as const;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  return placeholderMetadata(locale, KEY);
}

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <PlaceholderBody pageKey={KEY} group={GROUP} />;
}
