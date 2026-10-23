import { moduleBySlug } from "@/lib/admin-nav";
import { ModuleScaffold } from "../_components/ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin — Storefront" };

export default function StorefrontPage() {
  const mod = moduleBySlug("storefront")!;
  return (
    <ModuleScaffold
      module={mod}
      note="Storefront content (hero copy, banners, featured products, collections) is currently defined in code and the message files. Making it editable here needs a content table plus a preview step, so changes can be reviewed before they go live on the active store. Brand lines stay fixed in English per the brand guide."
      groups={[
        { title: "Homepage", items: ["Hero headline, subtitle & CTA", "Banners & imagery", "Seasonal campaigns", "Homepage section order", "Featured products", "You May Also Like recommendations"] },
        { title: "Catalog", items: ["Create & edit collections", "Manage categories: Club / National / Retro", "Seasons & competitions"] },
        { title: "Site content", items: ["Navigation & footer", "FAQ & Size Guide", "Shipping & returns info"] },
        { title: "Safety", items: ["Preview before publish", "Publish or schedule changes"] },
      ]}
    />
  );
}
