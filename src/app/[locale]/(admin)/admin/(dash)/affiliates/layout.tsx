import type { ReactNode } from "react";
import { moduleBySlug } from "@/lib/admin-nav";
import { PageHeader } from "../_components/ui";
import { AffiliateTabs } from "./_components/AffiliateTabs";

/** Affiliates module: CRM · Replies · Partners · Payouts. */
export default function AffiliatesLayout({ children }: { children: ReactNode }) {
  const mod = moduleBySlug("affiliates")!;
  return (
    <>
      <PageHeader module={mod} />
      <AffiliateTabs />
      <div className="mt-6">{children}</div>
    </>
  );
}
