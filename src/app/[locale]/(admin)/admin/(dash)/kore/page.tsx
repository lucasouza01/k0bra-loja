import { moduleBySlug } from "@/lib/admin-nav";
import { PageHeader } from "../_components/ui";
import { KoreList } from "./KoreList";

export const metadata = { title: "Admin — Fotos Kore" };

/** Kore shirts the store doesn't have: photos download as JPG, like the TikTok tab. */
export default function KorePage() {
  return (
    <>
      <PageHeader module={moduleBySlug("kore")!} />
      <KoreList />
    </>
  );
}
