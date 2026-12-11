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
  { num: "01", slug: "", title: "Resumo", blurb: "Vendas, receita, encomendas e desempenho", status: "live" },
  { num: "02", slug: "products", title: "Produtos", blurb: "Camisolas, variantes, preços e catálogo", status: "partial" },
  { num: "03", slug: "categories", title: "Categorias", blurb: "Criar e organizar as categorias", status: "live" },
  { num: "04", slug: "inventory", title: "Stock", blurb: "Stock por tamanho e alertas", status: "partial" },
  { num: "05", slug: "orders", title: "Encomendas", blurb: "Encomendas, envio e devoluções", status: "partial" },
  { num: "06", slug: "shipping", title: "Envios", blurb: "Expedição, seguimento e entregas", status: "integration" },
  { num: "07", slug: "customers", title: "Clientes", blurb: "Clientes e histórico", status: "live" },
  { num: "08", slug: "payments", title: "Pagamentos", blurb: "Transações, reembolsos e reconciliação", status: "integration" },
  { num: "09", slug: "discounts", title: "Descontos", blurb: "Códigos promocionais e campanhas", status: "live" },
  { num: "10", slug: "storefront", title: "Loja", blurb: "Página inicial, banners, coleções e conteúdo", status: "partial" },
  { num: "11", slug: "support", title: "Apoio ao cliente", blurb: "FAQ, contactos e pedidos de ajuda", status: "live" },
  { num: "12", slug: "analytics", title: "Análise", blurb: "Conversão, mais vendidos e margens", status: "live" },
  { num: "13", slug: "settings", title: "Definições", blurb: "Pagamentos, permissões, integrações e segurança", status: "partial" },
  { num: "14", slug: "marketing", title: "Marketing", blurb: "SEO, email, redes e campanhas", status: "integration" },
  { num: "15", slug: "automations", title: "Automações", blurb: "Emails, stock e tarefas agendadas", status: "partial" },
  { num: "16", slug: "agents", title: "Agentes", blurb: "Assistentes para apoio e operações", status: "integration" },
  { num: "17", slug: "api", title: "API", blurb: "Chaves, webhooks e acessos", status: "integration" },
  { num: "18", slug: "logs", title: "Registos", blurb: "Atividade e eventos recentes", status: "partial" },
  { num: "19", slug: "security", title: "Segurança", blurb: "Acessos, sessões e proteção", status: "partial" },
  { num: "20", slug: "code", title: "Código", blurb: "Scripts, snippets e embeds", status: "integration" },
  { num: "21", slug: "reviews", title: "Avaliações", blurb: "Avaliações dos clientes", status: "live" },
  { num: "22", slug: "affiliates", title: "Afiliados", blurb: "Parceiros do Instagram, códigos e comissões", status: "live" },
  { num: "23", slug: "social", title: "Redes sociais", blurb: "Calendário, TikTok e Instagram num só sítio", status: "live" },
  { num: "24", slug: "kore", title: "Fotos Kore", blurb: "Camisolas da Kore que não tens · fotos em JPG", status: "live" },
];

export function moduleHref(slug: string): string {
  return slug ? `/admin/${slug}` : "/admin";
}

export function moduleBySlug(slug: string): AdminModule | undefined {
  return ADMIN_MODULES.find((m) => m.slug === slug);
}

export const STATUS_LABEL: Record<ModuleStatus, string> = {
  live: "Ativo",
  partial: "Em curso",
  integration: "Falta integração",
};
