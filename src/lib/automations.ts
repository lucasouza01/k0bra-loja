import "server-only";
import { payLink } from "./pay-link";
import { reviewLink } from "./review-link";
import { bust, TAGS } from "./cache";
import { createHmac, timingSafeEqual } from "node:crypto";
import { Prisma, type Order, type OrderItem } from "@prisma/client";
import { prisma } from "./prisma";
import { ensureSchema } from "./db-bootstrap";
import { getSettings } from "./settings";
import { revolutConfigured } from "./revolut";
import { adminNotifyEmail, emailConfigured, sendEmail, siteUrl } from "./email/provider";
import { emailLocale, emailT, renderEmail, storeLink, type EmailOrder } from "./email/templates";
import { formatPrice } from "@/data/catalog";

/**
 * Store automations. Each one is a real rule that runs on an event or on the
 * daily schedule; none of them simulates anything. Email automations need an
 * email provider (RESEND_API_KEY + EMAIL_FROM) — without one every attempt is
 * recorded as "skipped" in the EmailLog instead of being sent.
 */
export type AutomationKey =
  | "welcome"
  | "order-received"
  | "payment-confirmed"
  | "shipped"
  | "delivered"
  | "stock-sync"
  | "admin-new-order"
  | "abandoned-checkout"
  | "review-request"
  | "winback"
  | "tiktok-failed"
  | "instagram-failed"
  | "ltv-reward"
  | "daily-report";

export type AutomationDef = {
  key: AutomationKey;
  title: string;
  trigger: string;
  audience: "customer" | "team" | "system";
  /** "email" needs the provider; "internal" runs without one. */
  channel: "email" | "internal";
  /** Runs from the daily cron rather than on an event. */
  scheduled?: boolean;
  /** Marketing email — only sent to customers who opted in. */
  marketing?: boolean;
};

export const AUTOMATIONS: AutomationDef[] = [
  { key: "welcome", title: "Welcome email", trigger: "A customer creates an account", audience: "customer", channel: "email" },
  { key: "order-received", title: "Order received", trigger: "An order is placed while no payment gateway is configured", audience: "customer", channel: "email" },
  { key: "payment-confirmed", title: "Order & payment confirmation", trigger: "An order becomes PAID (payment webhook or admin)", audience: "customer", channel: "email" },
  { key: "shipped", title: "Shipping notification + tracking code", trigger: "Order status changes to SHIPPED", audience: "customer", channel: "email" },
  { key: "delivered", title: "Delivered email", trigger: "Order status changes to DELIVERED", audience: "customer", channel: "email" },
  { key: "stock-sync", title: "Automatic stock update", trigger: "Paid order → stock deducted per size; cancelled / refunded → restored", audience: "system", channel: "internal" },
  { key: "admin-new-order", title: "New order notification", trigger: "A real order comes in (paid, or placed without a gateway)", audience: "team", channel: "email" },
  { key: "abandoned-checkout", title: "Unpaid order — payment reminders", trigger: "Unpaid checkout: reminders ~1 h, 24 h and 72 h after (the last one takes shipping off), each with a direct payment link; checked every ~10 min", audience: "customer", channel: "email", scheduled: true },
  { key: "review-request", title: "Review request", trigger: "Daily: 5 days after an order is marked DELIVERED", audience: "customer", channel: "email", scheduled: true },
  { key: "winback", title: "Win-back campaign", trigger: "Daily: opted-in customers with no order in 60 days", audience: "customer", channel: "email", scheduled: true, marketing: true },
  { key: "ltv-reward", title: "Next-order reward coupon", trigger: "On PAID: a one-time next-order discount code is issued and emailed with the confirmation", audience: "customer", channel: "email" },
  { key: "tiktok-failed", title: "TikTok post failed", trigger: "A scheduled TikTok post fails (after 3 tries) or the account login expires", audience: "team", channel: "email" },
  { key: "instagram-failed", title: "Instagram post failed", trigger: "A scheduled Instagram post fails (after 3 tries) or the account login expires", audience: "team", channel: "email" },
  { key: "daily-report", title: "Daily sales report + low-stock alert", trigger: "Daily: last 24 h of orders and products running low", audience: "team", channel: "email", scheduled: true },
];

export const PAID_LIKE = new Set(["PAID", "PROCESSING", "SHIPPED", "DELIVERED"]);
const LOW_STOCK = 12; // same threshold as the Inventory module
const HOUR = 3_600_000;
const DAY = 24 * HOUR;

type FullOrder = Order & { items: OrderItem[] };

export function isDemoOrder(o: Pick<Order, "notes" | "orderNumber">): boolean {
  return o.notes === "DEMO" || o.orderNumber.startsWith("DEMO-");
}

/** Per-automation on/off switches live in Settings (`auto.<key>` = "off"). */
export async function automationStates(): Promise<Record<AutomationKey, boolean>> {
  const s = await getSettings();
  return Object.fromEntries(AUTOMATIONS.map((a) => [a.key, s[`auto.${a.key}`] !== "off"])) as Record<AutomationKey, boolean>;
}

async function enabled(key: AutomationKey): Promise<boolean> {
  return (await automationStates())[key];
}

// --- Reward / recovery coupons (LTV + downsell) ---
// percent = money % off; freeShipping also waives the shipping fee.
const REWARD = { percent: 15, days: 30, freeShipping: true }; // next-order reward issued on PAID
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function randomCode(prefix: string): string {
  let s = "";
  for (let i = 0; i < 6; i++) s += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  return `${prefix}-${s}`;
}

/** Create a one-time discount (percent off and/or free shipping), retrying on collision. */
async function createCoupon(prefix: string, percent: number, days: number, freeShipping: boolean): Promise<string | null> {
  for (let attempt = 0; attempt < 4; attempt++) {
    const code = randomCode(prefix);
    try {
      await prisma.discount.create({
        data: { code, type: "percentage", value: percent, active: true, freeShipping, maxUses: 1, endsAt: new Date(Date.now() + days * DAY) },
      });
      return code;
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") continue; // code collision — retry
      return null;
    }
  }
  return null;
}

function couponNote(locale: string | null, key: "rewardNote" | "recoveryNote", percent: number): string {
  return emailT(emailLocale(locale))(`common.${key}`, { percent });
}

/** Issue the next-order reward for a paid order (once; idempotent via rewardCode). */
async function issueReward(o: FullOrder): Promise<{ code: string; note: string } | null> {
  if (isDemoOrder(o) || !(await enabled("ltv-reward"))) return null;
  const note = couponNote(o.locale, "rewardNote", REWARD.percent);
  if (o.rewardCode) return { code: o.rewardCode, note };
  const code = await createCoupon("THANKS", REWARD.percent, REWARD.days, REWARD.freeShipping);
  if (!code) return null;
  await prisma.order.update({ where: { id: o.id }, data: { rewardCode: code } });
  return { code, note };
}


export type DispatchResult = "sent" | "skipped" | "failed" | "duplicate" | "disabled";

/**
 * Send one automated email exactly once per (kind, refKey). The EmailLog row is
 * claimed first (unique index), so a replayed webhook or a second cron run can
 * never double-send. A failed send releases the claim so a later run can retry.
 */
export async function dispatch(
  kind: AutomationKey | "test",
  refKey: string,
  to: string,
  subject: string,
  body: { html: string; text: string },
): Promise<DispatchResult> {
  await ensureSchema();
  if (kind !== "test" && !(await enabled(kind))) return "disabled";
  let row;
  try {
    row = await prisma.emailLog.create({ data: { kind, refKey, to, subject, status: "sending" } });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return "duplicate";
    throw e;
  }
  if (!emailConfigured()) {
    await prisma.emailLog.update({
      where: { id: row.id },
      data: { status: "skipped", error: "No email provider configured (RESEND_API_KEY / EMAIL_FROM)" },
    });
    return "skipped";
  }
  const res = await sendEmail({ to, subject, ...body });
  if (res.ok) {
    await prisma.emailLog.update({ where: { id: row.id }, data: { status: "sent" } });
    return "sent";
  }
  await prisma.emailLog.update({
    where: { id: row.id },
    data: { status: "failed", error: res.error.slice(0, 500), refKey: `${refKey}#failed-${row.id}` },
  });
  return "failed";
}

/** Never let an automation failure break the request that triggered it. */
async function safely(label: string, fn: () => Promise<unknown>) {
  try {
    await fn();
  } catch (e) {
    console.error(`[automation:${label}]`, e);
  }
}

async function toEmailOrder(o: FullOrder): Promise<EmailOrder> {
  // Look up the primary product photo for each line so the email can show real
  // thumbnails; items without a photo fall back to the kit's colour tile.
  const ids = [...new Set(o.items.map((i) => i.productId).filter((v): v is string => Boolean(v)))];
  const imageById = new Map<string, string | null>();
  if (ids.length) {
    try {
      const products = await prisma.product.findMany({ where: { id: { in: ids } }, select: { id: true, imageUrl: true } });
      for (const p of products) imageById.set(p.id, p.imageUrl);
    } catch {
      /* image lookup is best-effort — the email still sends without thumbnails */
    }
  }
  return {
    orderNumber: o.orderNumber,
    firstName: o.firstName,
    lastName: o.lastName,
    address: o.address,
    city: o.city,
    postal: o.postal,
    country: o.country,
    subtotalEur: o.subtotalEur,
    discountEur: o.discountEur,
    shippingEur: o.shippingEur ?? 0,
    items: o.items.map((i) => ({
      team: i.team,
      kit: i.kit,
      size: i.size,
      quantity: i.quantity,
      priceEur: i.priceEur,
      nameOnShirt: i.nameOnShirt,
      numberOnShirt: i.numberOnShirt,
      imageUrl: i.productId ? imageById.get(i.productId) ?? null : null,
      color: (i.colorway as { primary?: string } | null)?.primary ?? null,
    })),
  };
}

// ---------------------------------------------------------------- customers

export async function onUserSignedUp(user: { id: string; email: string; name: string; locale?: string | null }) {
  await safely("welcome", async () => {
    const locale = emailLocale(user.locale);
    const t = emailT(locale);
    const body = renderEmail({
      locale,
      greetingName: user.name,
      heading: t("welcome.heading"),
      paragraphs: [t("welcome.body")],
      cta: { label: t("welcome.cta"), href: storeLink(locale, "/account") },
    });
    await dispatch("welcome", user.id, user.email, t("welcome.subject"), body);
  });
}

async function sendOrderEmail(
  kind: "order-received" | "payment-confirmed" | "shipped" | "delivered" | "review-request",
  o: FullOrder,
  coupon?: { code: string; note: string },
): Promise<DispatchResult> {
  const locale = emailLocale(o.locale);
  const t = emailT(locale);
  const ns = { "order-received": "orderReceived", "payment-confirmed": "paymentConfirmed", shipped: "shipped", delivered: "delivered", "review-request": "review" }[kind] as
    | "orderReceived"
    | "paymentConfirmed"
    | "shipped"
    | "delivered"
    | "review";
  const facts =
    kind === "shipped"
      ? [
          ...(o.carrier ? [{ label: t("shipped.carrier"), value: o.carrier }] : []),
          ...(o.trackingCode ? [{ label: t("shipped.tracking"), value: o.trackingCode }] : []),
        ]
      : undefined;
  const paragraphs = [t(`${ns}.body`)];
  if (kind === "shipped" && !o.trackingCode) paragraphs.push(t("shipped.noTracking"));
  const body = renderEmail({
    locale,
    greetingName: o.firstName,
    heading: t(`${ns}.heading`),
    paragraphs,
    facts,
    order: await toEmailOrder(o),
    hideTotals: kind === "shipped" || kind === "delivered" || kind === "review-request",
    coupon,
    // Review request: a signed link to a short form (saved hidden until the owner publishes it).
    cta: kind === "review-request" ? { label: t("review.cta"), href: reviewLink(o.orderNumber, locale) } : undefined,
  });
  return dispatch(kind, o.orderNumber, o.email, t(`${ns}.subject`, { order: o.orderNumber }), body);
}

async function notifyTeamNewOrder(o: FullOrder) {
  const to = adminNotifyEmail();
  if (!to) return;
  const total = formatPrice(Math.max(0, o.subtotalEur - o.discountEur));
  const body = renderEmail({
    locale: "en",
    heading: `New order ${o.orderNumber}`,
    paragraphs: [`${o.firstName} ${o.lastName} (${o.email}) — ${total} — status ${o.status}.`],
    order: await toEmailOrder(o),
    cta: siteUrl() ? { label: "Open in admin", href: `${siteUrl()}/admin/orders/${o.id}` } : undefined,
  });
  await dispatch("admin-new-order", o.orderNumber, to, `New order ${o.orderNumber} — ${total}`, body);
}

/** Called right after checkout records an order. */
export async function onOrderPlaced(orderNumber: string) {
  await safely("order-placed", async () => {
    const o = await prisma.order.findUnique({ where: { orderNumber }, include: { items: true } });
    if (!o || isDemoOrder(o)) return;
    // With a payment gateway the confirmation waits for the payment (PAID);
    // without one the order is simply registered as awaiting payment.
    if (revolutConfigured()) return;
    await sendOrderEmail("order-received", o);
    await notifyTeamNewOrder(o);
  });
}

// -------------------------------------------------------------------- stock

type StockMap = Record<string, number>;

async function adjustStock(o: FullOrder, direction: -1 | 1) {
  await adjustStockTx(o, direction);
  bust(TAGS.products, TAGS.sales); // stock badges + "most sold" ordering
}

async function adjustStockTx(o: FullOrder, direction: -1 | 1) {
  await prisma.$transaction(async (tx) => {
    // Claim the flag first so two concurrent transitions can't both apply.
    const claimed = await tx.order.updateMany({
      where: { id: o.id, stockDeducted: direction === 1 },
      data: { stockDeducted: direction === -1 },
    });
    if (claimed.count === 0) return;
    for (const item of o.items) {
      if (!item.productId) continue;
      const p = await tx.product.findUnique({ where: { id: item.productId } });
      if (!p) continue;
      const delta = direction * item.quantity;
      const bySize = p.stockBySize && typeof p.stockBySize === "object" && !Array.isArray(p.stockBySize) ? (p.stockBySize as StockMap) : null;
      if (bySize && item.size in bySize) {
        const next: StockMap = { ...bySize, [item.size]: Math.max(0, (Number(bySize[item.size]) || 0) + delta) };
        const total = Object.values(next).reduce((s, n) => s + (Number(n) || 0), 0);
        await tx.product.update({ where: { id: p.id }, data: { stockBySize: next, stock: total } });
      } else {
        await tx.product.update({ where: { id: p.id }, data: { stock: Math.max(0, p.stock + delta) } });
      }
    }
  });
}

// ------------------------------------------------------------ order status

/** Side effects of an order moving to a new status (stock + emails). */
async function afterStatusChange(prev: string, o: FullOrder) {
  if (isDemoOrder(o)) return;
  if (await enabled("stock-sync")) {
    if (PAID_LIKE.has(o.status) && !o.stockDeducted) await safely("stock-deduct", () => adjustStock(o, -1));
    if ((o.status === "CANCELLED" || o.status === "REFUNDED") && o.stockDeducted) await safely("stock-restore", () => adjustStock(o, 1));
  }
  if (o.status === prev) return;
  if (o.status === "PAID") {
    let reward: { code: string; note: string } | undefined;
    try {
      reward = (await issueReward(o)) ?? undefined;
    } catch (e) {
      console.error("[automation:ltv-reward]", e);
    }
    await safely("payment-confirmed", () => sendOrderEmail("payment-confirmed", o, reward));
    await safely("admin-new-order", () => notifyTeamNewOrder(o));
  } else if (o.status === "SHIPPED") {
    await safely("shipped", () => sendOrderEmail("shipped", o));
  } else if (o.status === "DELIVERED") {
    await safely("delivered", () => sendOrderEmail("delivered", o));
  }
}

/** Change an order's status and run the automations tied to that transition. */
export async function changeOrderStatus(id: string, status: string) {
  await ensureSchema();
  const before = await prisma.order.findUnique({ where: { id } });
  if (!before) return null;
  if (before.status === status) return before;
  const order = await prisma.order.update({
    where: { id },
    data: {
      status,
      ...(PAID_LIKE.has(status) && !before.paidAt ? { paidAt: new Date() } : {}),
      ...(status === "DELIVERED" && !before.deliveredAt ? { deliveredAt: new Date() } : {}),
    },
    include: { items: true },
  });
  await afterStatusChange(before.status, order);
  return order;
}

/**
 * Payment webhook: mark the PENDING order with this Revolut id PAID (atomic, so
 * a replayed webhook is a no-op) and run the paid automations once.
 */
/**
 * Get-or-create the next-order reward for a paid order, by order number. Used by
 * the thank-you page so the code shows even if the webhook hasn't issued it yet;
 * idempotent, so the page and the confirmation email always show the same code.
 */
export async function ensureOrderReward(orderNumber: string): Promise<{ code: string; note: string } | null> {
  await ensureSchema();
  const o = await prisma.order.findUnique({ where: { orderNumber }, include: { items: true } });
  if (!o || o.status !== "PAID") return null;
  try {
    return await issueReward(o);
  } catch {
    return null;
  }
}

/** Mark an unpaid order PAID by OUR order number (webhook fallback). */
export async function markPaidByOrderNumber(orderNumber: string): Promise<number> {
  await ensureSchema();
  const res = await prisma.order.updateMany({
    where: { orderNumber, status: "PENDING" },
    data: { status: "PAID", paidAt: new Date() },
  });
  if (res.count > 0) {
    const o = await prisma.order.findFirst({ where: { orderNumber }, include: { items: true } });
    if (o) await afterStatusChange("PENDING", o);
  }
  return res.count;
}

export async function markPaidByRevolutId(revolutOrderId: string): Promise<number> {
  await ensureSchema();
  const res = await prisma.order.updateMany({
    where: { revolutOrderId, status: "PENDING" },
    data: { status: "PAID", paidAt: new Date() },
  });
  if (res.count > 0) {
    const o = await prisma.order.findFirst({ where: { revolutOrderId }, include: { items: true } });
    if (o) await afterStatusChange("PENDING", o);
  }
  return res.count;
}

// -------------------------------------------------------------- unsubscribe

function unsubToken(userId: string): string {
  return createHmac("sha256", process.env.AUTH_SECRET || "dev-secret").update(`unsub:${userId}`).digest("hex").slice(0, 40);
}

export function unsubscribeUrl(userId: string): string {
  return `${siteUrl()}/api/unsubscribe?u=${encodeURIComponent(userId)}&t=${unsubToken(userId)}`;
}

export function verifyUnsubToken(userId: string, token: string): boolean {
  const expected = Buffer.from(unsubToken(userId));
  const given = Buffer.from(token);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

// --------------------------------------------------------------- daily jobs

export type DailySummary = Record<string, Record<string, number> | string>;

function tally(counts: Record<string, number>, r: DispatchResult) {
  counts[r] = (counts[r] ?? 0) + 1;
}

/**
 * Payment reminders for unpaid checkouts (status PENDING): a 3-step sequence per
 * order — ~1 h, 24 h and 72 h after it was placed (within 7 days). Each email
 * has a signed "Complete payment" link straight to paying THAT order (works on
 * any device, even with an empty bag). Step 3 takes shipping off the order (the
 * downsell). Only the newest unpaid checkout per customer, never after they paid
 * on a later attempt, never for DEMO orders. Exactly-once per step via EmailLog.
 */
const UNPAID_STEPS = [
  { step: 1, afterMs: HOUR },
  { step: 2, afterMs: 24 * HOUR },
  { step: 3, afterMs: 72 * HOUR },
] as const;
const UNPAID_WINDOW_MS = 7 * DAY;

/** Reserved test domains (RFC 2606) — never deliverable, so never emailed. */
function isReservedEmail(email: string): boolean {
  return /@(?:[^@]+\.)?(?:example\.(?:com|org|net)|[^@]+\.(?:test|example|invalid|localhost))$/i.test(email);
}

async function jobAbandonedCheckout(now: number): Promise<Record<string, number>> {
  const counts: Record<string, number> = {};
  const candidates = await prisma.order.findMany({
    where: {
      status: "PENDING",
      createdAt: { gte: new Date(now - UNPAID_WINDOW_MS), lte: new Date(now - HOUR) },
    },
    orderBy: { createdAt: "desc" },
    include: { items: true },
  });
  const seen = new Set<string>();
  for (const o of candidates) {
    const email = o.email.toLowerCase();
    if (isDemoOrder(o) || seen.has(email) || isReservedEmail(email)) continue;
    seen.add(email); // newest unpaid checkout per customer only
    // They came back and paid on a later attempt → nothing to chase.
    const paidLater = await prisma.order.count({
      where: { email: { equals: o.email, mode: "insensitive" }, status: { in: [...PAID_LIKE] }, createdAt: { gte: o.createdAt } },
    });
    if (paidLater > 0) continue;

    // Highest step that is due; skip if it (or a later one) was already sent.
    const age = now - o.createdAt.getTime();
    const due = [...UNPAID_STEPS].reverse().find((s) => age >= s.afterMs);
    if (!due) continue;
    const sent = await prisma.emailLog.findMany({
      where: { kind: "abandoned-checkout", refKey: { startsWith: o.orderNumber } },
      select: { refKey: true, status: true },
    });
    const sentSteps = sent
      .filter((l) => l.status === "sent" || l.status === "skipped")
      .map((l) => (l.refKey.includes("#") ? Number(l.refKey.split("#")[1]) : 1));
    if (sentSteps.some((n) => n >= due.step)) continue;

    // Step 3: shipping on us — lower the order's own total (once).
    let order = o;
    let freeShipping = false;
    if (due.step === 3 && (o.shippingEur ?? 0) > 0) {
      order = await prisma.order.update({
        where: { id: o.id },
        data: { shippingEur: 0, recoveryCode: "FREE-SHIPPING" },
        include: { items: true },
      });
      freeShipping = true;
    }

    const locale = emailLocale(order.locale);
    const t = emailT(locale);
    const total = formatPrice(Math.max(0, order.subtotalEur - order.discountEur) + (order.shippingEur ?? 0) / 100);
    const paragraphs = [
      freeShipping ? t("abandoned.bodyFreeShipping", { order: order.orderNumber, total }) : t("abandoned.body", { order: order.orderNumber }),
      t("abandoned.alreadyPaid"),
    ];
    const subjectKey = due.step === 1 ? "abandoned.subject" : due.step === 2 ? "abandoned.subject2" : freeShipping ? "abandoned.subject3" : "abandoned.subject2";
    const body = renderEmail({
      locale,
      greetingName: order.firstName,
      heading: t("abandoned.heading"),
      paragraphs,
      order: await toEmailOrder(order),
      cta: { label: t("abandoned.cta"), href: payLink(order.orderNumber) },
    });
    tally(counts, await dispatch("abandoned-checkout", `${order.orderNumber}#${due.step}`, order.email, t(subjectKey, { order: order.orderNumber }), body));
  }
  return counts;
}

/**
 * Run the payment reminders between daily cron runs: called after storefront
 * requests (via `after()`), at most once every 10 minutes across all server
 * instances (an atomic Setting row acts as the lock). Never throws.
 */
let lastReminderCheck = 0;
export async function runPaymentRemindersIfDue(): Promise<void> {
  const now = Date.now();
  if (now - lastReminderCheck < 60_000) return; // per-instance fast path
  lastReminderCheck = now;
  try {
    if (!emailConfigured()) return;
    await ensureSchema();
    if (!(await enabled("abandoned-checkout"))) return;
    const claimed = await prisma.$queryRawUnsafe<{ key: string }[]>(
      `INSERT INTO "Setting" ("key", "value") VALUES ($1, $2)
       ON CONFLICT ("key") DO UPDATE SET "value" = EXCLUDED."value"
       WHERE CAST("Setting"."value" AS BIGINT) < $3
       RETURNING "key"`,
      "job.paymentReminders.lastRun",
      String(now),
      now - 10 * 60_000,
    );
    if (claimed.length === 0) return; // another instance ran it recently
    await jobAbandonedCheckout(now);
  } catch (e) {
    console.error("[payment-reminders]", e instanceof Error ? e.message : e);
  }
}

async function jobReviewRequest(now: number): Promise<Record<string, number>> {
  const counts: Record<string, number> = {};
  const orders = await prisma.order.findMany({
    where: { status: "DELIVERED", deliveredAt: { gte: new Date(now - 30 * DAY), lte: new Date(now - 5 * DAY) } },
    include: { items: true },
  });
  for (const o of orders) {
    if (isDemoOrder(o)) continue;
    tally(counts, await sendOrderEmail("review-request", o));
  }
  return counts;
}

async function jobWinback(now: number): Promise<Record<string, number>> {
  const counts: Record<string, number> = {};
  const users = await prisma.user.findMany({
    where: { marketingOptIn: true },
    include: { orders: { where: { status: { in: [...PAID_LIKE] } }, orderBy: { createdAt: "desc" }, take: 1 } },
  });
  for (const u of users) {
    const last = u.orders[0];
    if (!last || isDemoOrder(last) || last.createdAt.getTime() > now - 60 * DAY) continue;
    const locale = emailLocale(u.locale);
    const t = emailT(locale);
    const body = renderEmail({
      locale,
      greetingName: u.name,
      heading: t("winback.heading"),
      paragraphs: [t("winback.body")],
      cta: { label: t("winback.cta"), href: storeLink(locale, "/jerseys") },
      unsubscribeHref: unsubscribeUrl(u.id),
    });
    // One win-back per lapse: keyed to the customer's last order.
    tally(counts, await dispatch("winback", `${u.id}:${last.orderNumber}`, u.email, t("winback.subject"), body));
  }
  return counts;
}

async function jobDailyReport(now: number): Promise<Record<string, number>> {
  const counts: Record<string, number> = {};
  const to = adminNotifyEmail();
  if (!to) return { "no-recipient": 1 };
  const since = new Date(now - DAY);
  const [recent, lowStock] = await Promise.all([
    prisma.order.findMany({ where: { createdAt: { gte: since } } }),
    prisma.product.findMany({ where: { status: "active", stock: { lte: LOW_STOCK } }, orderBy: { stock: "asc" }, take: 25 }),
  ]);
  const real = recent.filter((o) => !isDemoOrder(o));
  const paid = real.filter((o) => PAID_LIKE.has(o.status));
  const revenue = paid.reduce((s, o) => s + Math.max(0, o.subtotalEur - o.discountEur), 0);
  const day = new Date(now).toISOString().slice(0, 10);
  const body = renderEmail({
    locale: "en",
    heading: `Daily report — ${day}`,
    paragraphs: [
      "Last 24 hours (demo excluded). Only paid orders count as orders; unpaid checkouts are listed apart and get payment reminders automatically.",
      lowStock.length
        ? `Low stock (≤ ${LOW_STOCK} units): ${lowStock.map((p) => `${p.team} (${p.stock})`).join(", ")}.`
        : `No active product is at or below ${LOW_STOCK} units.`,
    ],
    facts: [
      { label: "Paid orders", value: String(paid.length) },
      { label: "Revenue (paid)", value: formatPrice(revenue) },
      { label: "Unpaid checkouts (not orders)", value: String(real.filter((o) => o.status === "PENDING").length) },
      { label: "Low-stock products", value: String(lowStock.length) },
    ],
    cta: siteUrl() ? { label: "Open the dashboard", href: `${siteUrl()}/admin` } : undefined,
  });
  tally(counts, await dispatch("daily-report", day, to, `K0bra daily report — ${day}`, body));
  return counts;
}

/** Run every scheduled automation once. Safe to call repeatedly (idempotent). */
export async function runDailyJobs(now = Date.now()): Promise<DailySummary> {
  await ensureSchema();
  if (!emailConfigured()) {
    return { status: "Email provider not configured — scheduled emails were not attempted." };
  }
  const summary: DailySummary = {};
  const jobs: [AutomationKey, (n: number) => Promise<Record<string, number>>][] = [
    ["abandoned-checkout", jobAbandonedCheckout],
    ["review-request", jobReviewRequest],
    ["winback", jobWinback],
    ["daily-report", jobDailyReport],
  ];
  for (const [key, job] of jobs) {
    if (!(await enabled(key))) {
      summary[key] = "disabled";
      continue;
    }
    try {
      summary[key] = await job(now);
    } catch (e) {
      summary[key] = `error: ${e instanceof Error ? e.message : String(e)}`;
    }
  }
  return summary;
}

/** Send a test email to the admin address (from the admin Automations page). */
export async function sendTestEmail(): Promise<DispatchResult | "no-recipient"> {
  const to = adminNotifyEmail();
  if (!to) return "no-recipient";
  const body = renderEmail({
    locale: "en",
    heading: "Test email",
    paragraphs: ["If you can read this, the store's email provider is configured correctly and automations can send."],
  });
  return dispatch("test", `test-${Date.now()}`, to, "K0bra — test email", body);
}

export async function recentEmailLog(limit = 50) {
  await ensureSchema();
  return prisma.emailLog.findMany({ orderBy: { createdAt: "desc" }, take: limit });
}

/** Team alert: a scheduled Instagram post failed (once per post). */
export async function notifyInstagramFailure(post: { id: string; scheduledAt: Date }, reason: string): Promise<void> {
  await safely("instagram-failed", async () => {
    const to = adminNotifyEmail();
    if (!to) return;
    const when = post.scheduledAt.toLocaleString("pt-PT", { timeZone: "Europe/Lisbon", dateStyle: "medium", timeStyle: "short" });
    const body = renderEmail({
      locale: "pt",
      heading: "Um post do Instagram falhou",
      paragraphs: [
        `O post agendado para ${when} (hora de Lisboa) não foi publicado.`,
        `Motivo: ${reason}`,
        "Abre a aba Instagram no admin e carrega em “Tentar de novo”, ou cancela-o.",
      ],
      cta: siteUrl() ? { label: "Abrir a aba Instagram", href: `${siteUrl()}/admin/social?tab=instagram` } : undefined,
    });
    await dispatch("instagram-failed", post.id, to, `K0bra — post do Instagram falhou (${when})`, body);
  });
}

/** Team alert: a scheduled TikTok post failed (once per post). */
export async function notifyTikTokFailure(post: { id: string; scheduledAt: Date }, reason: string): Promise<void> {
  await safely("tiktok-failed", async () => {
    const to = adminNotifyEmail();
    if (!to) return;
    const when = post.scheduledAt.toLocaleString("pt-PT", { timeZone: "Europe/Lisbon", dateStyle: "medium", timeStyle: "short" });
    const body = renderEmail({
      locale: "pt",
      heading: "Um post do TikTok falhou",
      paragraphs: [
        `O post agendado para ${when} (hora de Lisboa) não foi publicado depois de 3 tentativas.`,
        `Motivo: ${reason}`,
        "Abre a aba TikTok no admin e carrega em “Tentar de novo”, ou cancela-o.",
      ],
      cta: siteUrl() ? { label: "Abrir a aba TikTok", href: `${siteUrl()}/admin/social?tab=tiktok` } : undefined,
    });
    await dispatch("tiktok-failed", post.id, to, `K0bra — post do TikTok falhou (${when})`, body);
  });
}
