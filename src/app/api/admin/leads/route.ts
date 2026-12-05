import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ensureSchema } from "@/lib/db-bootstrap";

export const dynamic = "force-dynamic";

/** Admin-only CSV of every email collected by the scratch-card popup. */
export async function GET() {
  if (!(await getSession())) return new Response("Not authorised", { status: 401 });
  await ensureSchema();
  const rows = await prisma.lead.findMany({ orderBy: { createdAt: "desc" } });
  const esc = (v: unknown) => {
    const s = v == null ? "" : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [
    ["email", "marketing_opt_in", "code", "source", "locale", "country", "created_at"].join(","),
    ...rows.map((r) =>
      [r.email, r.marketingOptIn ? "yes" : "no", r.code, r.source, r.locale, r.country, r.createdAt.toISOString()].map(esc).join(","),
    ),
  ];
  return new Response(lines.join("\n") + "\n", {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="k0bra-emails-${new Date().toISOString().slice(0, 10)}.csv"`,
    },
  });
}
