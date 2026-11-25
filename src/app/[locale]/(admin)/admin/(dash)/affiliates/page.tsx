import { redirect } from "next/navigation";

// The CRM tab lands in the next step; until then the module opens on Partners.
export default function AffiliatesIndex() {
  redirect("/admin/affiliates/partners");
}
