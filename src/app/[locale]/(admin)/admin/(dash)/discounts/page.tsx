import { moduleBySlug } from "@/lib/admin-nav";
import { ModuleScaffold } from "../_components/ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin — Discounts" };

export default function DiscountsPage() {
  const mod = moduleBySlug("discounts")!;
  return (
    <ModuleScaffold
      module={mod}
      note="Promo codes and campaigns can be built on the existing database without an external provider — this is the next in-app module after products, inventory and orders. Discounts must be validated server-side at checkout before any are honoured."
      groups={[
        { title: "Code rules", items: ["Percentage or fixed amount", "Per product or collection", "Minimum order value", "Start & end date", "Usage limit (total)", "Usage limit per customer", "Stacking rules"] },
        { title: "Campaigns", items: ["Launch promotions", "Seasonal campaigns", "Category discounts", "Status: Scheduled / Active / Expired / Disabled"] },
        { title: "Reporting", items: ["Usage report", "Revenue attributed to each code"] },
      ]}
    />
  );
}
