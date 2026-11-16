import { prisma } from "@/lib/prisma";
import { ensureSchema } from "@/lib/db-bootstrap";
import { verifyUnsubToken } from "@/lib/automations";
import { emailLocale, emailT, esc } from "@/lib/email/templates";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function page(message: string, status: number) {
  return new Response(
    `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>K0bra</title></head><body style="margin:0;background:#f6f5f1;font-family:Helvetica,Arial,sans-serif"><div style="max-width:480px;margin:80px auto;padding:32px;background:#fff;border:1px solid #e2e0d8;color:#141414;font-size:16px;line-height:1.5"><strong style="display:block;margin-bottom:12px;font-size:20px">K0bra</strong>${esc(message)}</div></body></html>`,
    { status, headers: { "Content-Type": "text/html; charset=utf-8" } },
  );
}

/** One-click unsubscribe from marketing email (signed link from the email). */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const userId = url.searchParams.get("u") ?? "";
  const token = url.searchParams.get("t") ?? "";
  if (!userId || !token || !verifyUnsubToken(userId, token)) return page("This unsubscribe link is not valid.", 400);
  await ensureSchema();
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) return page("This unsubscribe link is not valid.", 400);
  if (user.marketingOptIn) await prisma.user.update({ where: { id: userId }, data: { marketingOptIn: false } });
  return page(emailT(emailLocale(user.locale))("common.unsubscribed"), 200);
}
