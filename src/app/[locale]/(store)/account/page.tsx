import { redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Container } from "@/components/ui/Container";
import { getCurrentUser } from "@/lib/user-auth";
import { getUserById, getUserOrders } from "@/lib/users";
import { formatPrice } from "@/data/catalog";
import { signOutAction } from "./actions";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "account" });
  return { title: t("dashboardTitle") };
}

export default async function AccountPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);

  // Guard: not signed in → portal.
  const session = await getCurrentUser();
  if (!session) redirect("/account/login");

  const t = await getTranslations({ locale, namespace: "account" });
  // Orders are fetched strictly by the session user id — never by email.
  const [user, orders] = await Promise.all([getUserById(session.id), getUserOrders(session.id)]);
  if (!user) redirect("/account/login");

  const units = (o: (typeof orders)[number]) => o.items.reduce((n, i) => n + i.quantity, 0);
  const memberSince = user.createdAt.toLocaleDateString(locale, { year: "numeric", month: "long" });

  return (
    <section className="py-14">
      <Container>
        <div className="mb-10 flex flex-wrap items-end justify-between gap-4 border-b border-line pb-6">
          <div>
            <p className="eyebrow mb-3 text-mute">{t("eyebrow")}</p>
            <h1 className="display text-4xl text-ink sm:text-5xl">{t("welcome", { name: user.name })}</h1>
          </div>
          <form action={signOutAction}>
            <button
              type="submit"
              className="h-11 border border-line-strong px-5 font-mono text-[11px] uppercase tracking-[0.14em] text-ink transition-colors hover:bg-ink hover:text-on-ink"
            >
              {t("signOut")}
            </button>
          </form>
        </div>

        <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr]">
          {/* Account details */}
          <aside>
            <h2 className="font-mono text-xs uppercase tracking-[0.16em] text-ink">{t("accountDetails")}</h2>
            <dl className="mt-5 space-y-4 border border-line bg-card p-5 text-sm">
              <div>
                <dt className="font-mono text-[10px] uppercase tracking-[0.12em] text-faint">{t("name")}</dt>
                <dd className="mt-1 text-ink">{user.name}</dd>
              </div>
              <div>
                <dt className="font-mono text-[10px] uppercase tracking-[0.12em] text-faint">{t("email")}</dt>
                <dd className="mt-1 text-ink">{user.email}</dd>
              </div>
              <div>
                <dt className="font-mono text-[10px] uppercase tracking-[0.12em] text-faint">{t("memberSince")}</dt>
                <dd className="mt-1 text-ink">{memberSince}</dd>
              </div>
            </dl>
          </aside>

          {/* Order history — this user's orders only */}
          <div>
            <h2 className="font-mono text-xs uppercase tracking-[0.16em] text-ink">{t("orderHistory")}</h2>
            {orders.length === 0 ? (
              <div className="mt-5 border border-line bg-cloud px-6 py-14 text-center">
                <p className="text-mute">{t("noOrders")}</p>
              </div>
            ) : (
              <div className="mt-5 overflow-x-auto border border-line bg-card">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-line text-left font-mono text-[10px] uppercase tracking-[0.12em] text-faint">
                      <th className="px-4 py-3 font-normal">{t("orderNumber")}</th>
                      <th className="px-4 py-3 font-normal">{t("date")}</th>
                      <th className="px-4 py-3 font-normal">{t("itemsCol")}</th>
                      <th className="px-4 py-3 font-normal">{t("statusCol")}</th>
                      <th className="px-4 py-3 text-right font-normal">{t("total")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {orders.map((o) => (
                      <tr key={o.id} className="align-top">
                        <td className="px-4 py-4 font-mono text-ink">{o.orderNumber}</td>
                        <td className="px-4 py-4 text-mute">
                          {o.createdAt.toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric" })}
                        </td>
                        <td className="px-4 py-4 text-mute">
                          <span className="font-mono text-[11px] text-ink">{t("itemsCount", { count: units(o) })}</span>
                          <ul className="mt-1 space-y-0.5">
                            {o.items.map((i) => (
                              <li key={i.id} className="truncate text-[12px] text-faint">
                                {i.team} · {i.size} · ×{i.quantity}
                              </li>
                            ))}
                          </ul>
                        </td>
                        <td className="px-4 py-4">
                          <span className="inline-flex whitespace-nowrap border border-line-strong px-2 py-1 font-mono text-[10px] uppercase tracking-[0.1em] text-ink">
                            {o.status}
                          </span>
                        </td>
                        <td className="px-4 py-4 text-right font-mono text-ink">
                          {o.discountEur > 0 ? (
                            <span className="flex flex-col items-end">
                              <span className="text-[11px] text-faint line-through">{formatPrice(o.subtotalEur)}</span>
                              <span>{formatPrice(Math.max(0, o.subtotalEur - o.discountEur))}</span>
                            </span>
                          ) : (
                            formatPrice(o.subtotalEur)
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <p className="mt-4 text-[12px] leading-relaxed text-faint">{t("isolationNote")}</p>
          </div>
        </div>
      </Container>
    </section>
  );
}
