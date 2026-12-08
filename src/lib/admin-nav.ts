/**
 * Admin module map. Drives the sidebar and the per-module page headers.
 *
 * `status` is used purely for honest labelling in the UI:
 *  - "live":        fully functional, backed by the database.
 *  - "partial":     usable now, but some listed capabilities are still planned.
 *  - "integration": needs an external provider (payments, carrier, email) to do
 *                   its real job — shown as a clearly-labelled scaffold so no
 *                   fake transactions / tracking / confirmations are implied.
 */
export type ModuleStatus = "live" | "partial" | "integration";

export type AdminModule = {
  num: string;
  slug: string; // route under /admin ("" = index)
  title: string;
  blurb: string;
  status: ModuleStatus;
};

export const ADMIN_MODULES: AdminModule[] = [
  { num: "01", slug: "", title: "Overview", blurb: "Sales, revenue, orders & performance", status: "live" },
  { num: "02", slug: "products", title: "Products", blurb: "Jerseys, variants, pricing & catalog", status: "partial" },
  { num: "03", slug: "categories", title: "Categories", blurb: "Create & organise catalog categories", status: "live" },
  { num: "04", slug: "inventory", title: "Inventory", blurb: "Stock, sizes, patches & alerts", status: "partial" },
  { num: "05", slug: "orders", title: "Orders", blurb: "Orders, processing & returns", status: "partial" },
  { num: "06", slug: "shipping", title: "Shipping", blurb: "Dispatch, tracking & deliveries", status: "integration" },
  { num: "07", slug: "customers", title: "Customers", blurb: "Customers, history & support", status: "live" },
  { num: "08", slug: "payments", title: "Payments", blurb: "Transactions, refunds & reconciliation", status: "integration" },
  { num: "09", slug: "discounts", title: "Discounts", blurb: "Promo codes & campaigns", status: "live" },
  { num: "10", slug: "storefront", title: "Storefront", blurb: "Homepage, banners, collections & content", status: "partial" },
  { num: "11", slug: "support", title: "Customer Service", blurb: "FAQ, contacts & help requests", status: "live" },
  { num: "12", slug: "analytics", title: "Analytics", blurb: "Conversion, best sellers & margins", status: "live" },
  { num: "13", slug: "settings", title: "Settings", blurb: "Payments, permissions, integrations & security", status: "partial" },
  { num: "14", slug: "marketing", title: "Marketing", blurb: "SEO, email, social & campaigns", status: "integration" },
  { num: "15", slug: "automations", title: "Automations", blurb: "Emails, stock sync & scheduled jobs", status: "partial" },
  { num: "16", slug: "agents", title: "Agents", blurb: "AI assistants for support & ops", status: "integration" },
  { num: "17", slug: "api", title: "API", blurb: "API keys, webhooks & access", status: "integration" },
  { num: "18", slug: "logs", title: "Logs", blurb: "Recent activity & events", status: "partial" },
  { num: "19", slug: "security", title: "Security", blurb: "Access, sessions & protection", status: "partial" },
  { num: "20", slug: "code", title: "Code", blurb: "Custom scripts, snippets & embeds", status: "integration" },
  { num: "21", slug: "reviews", title: "Reviews", blurb: "Customer reviews gallery", status: "live" },
  { num: "22", slug: "affiliates", title: "Affiliates", blurb: "Instagram partner CRM, codes & commissions", status: "live" },
  { num: "23", slug: "tiktok", title: "TikTok", blurb: "Cola o link de um carrossel → fica agendado e é publicado sozinho", status: "live" },
  { num: "24", slug: "instagram", title: "Instagram", blurb: "Cola o link de um carrossel → publicado no Instagram 3× por dia", status: "live" },
];

export function moduleHref(slug: string): string {
  return slug ? `/admin/${slug}` : "/admin";
}

export function moduleBySlug(slug: string): AdminModule | undefined {
  return ADMIN_MODULES.find((m) => m.slug === slug);
}

export const STATUS_LABEL: Record<ModuleStatus, string> = {
  live: "Live",
  partial: "In progress",
  integration: "Needs integration",
};
