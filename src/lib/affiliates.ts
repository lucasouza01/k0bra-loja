import "server-only";
import { randomBytes } from "node:crypto";
import { Prisma, type Affiliate, type AffiliatePayout } from "@prisma/client";
import { prisma } from "./prisma";
import { ensureSchema } from "./db-bootstrap";
import { PAID_LIKE } from "./automations";
import { siteUrl } from "./email/provider";
import {
  AFFILIATE,
  PAYOUT_METHODS,
  codeIdeasFromHandle,
  dayKey,
  nextPayoutDay,
  normCode,
  type DailyPoint,
} from "@/data/affiliate";
import type { PromoRule } from "@/data/catalog";

/*
 * Affiliate programme (server). Commissions are derived from orders that carry
 * the affiliate's code — nothing is stored per order — so:
 *  - an order counts once it is paid-like (PAID / PROCESSING / SHIPPED /
 *    DELIVERED) and has a paidAt;
 *  - it is "released" `holdDays` after paidAt, and drops out on its own if the
 *    order is later CANCELLED or REFUNDED;
 *  - orders placed with the affiliate's own email never earn commission;
 *  - demo orders never count.
 * Payouts are manual records (the owner pays outside the store).
 */

const HOLD_MS = AFFILIATE.holdDays * 86_400_000;

export type CommissionOrder = { id: string; paidAt: Date; releaseAt: Date; email: string };

export type Ledger = {
  /** Paid orders with the code that earn commission (released + pending). */
  orders: number;
  releasedOrders: number;
  pendingOrders: number;
  earnedEur: number;
  releasedEur: number;
  pendingEur: number;
  paidOutEur: number;
  /** Released − paid out (0 when forfeited). */
  dueEur: number;
  nextPayout: { date: string; amountEur: number; ready: boolean };
};

export type AffiliateWithStats = Affiliate & {
  ledger: Ledger;
  visitsTotal: number;
  payouts: AffiliatePayout[];
};

function newToken() {
  return randomBytes(18).toString("base64url");
}

// ------------------------------------------------------------------ queries

/** Paid-like, non-demo orders carrying one of these codes. */
async function ordersForCodes(codes: string[]) {
  if (codes.length === 0) return [];
  return prisma.order.findMany({
    where: {
      discountCode: { in: codes },
      status: { in: [...PAID_LIKE] },
      paidAt: { not: null },
      // `notes` is usually NULL, and NOT (NULL = 'DEMO') is NULL in SQL — so
      // allow NULL explicitly rather than negating the equality.
      OR: [{ notes: null }, { notes: { not: "DEMO" } }],
      NOT: { orderNumber: { startsWith: "DEMO-" } },
    },
    select: { id: true, discountCode: true, paidAt: true, email: true },
  });
}

function commissionOrdersFor(aff: Pick<Affiliate, "code" | "email">, rows: Awaited<ReturnType<typeof ordersForCodes>>): CommissionOrder[] {
  const self = aff.email?.trim().toLowerCase() || null;
  return rows
    .filter((o) => o.discountCode === aff.code && o.paidAt)
    .filter((o) => !self || o.email.trim().toLowerCase() !== self)
    .map((o) => ({ id: o.id, paidAt: o.paidAt!, releaseAt: new Date(o.paidAt!.getTime() + HOLD_MS), email: o.email }));
}

export function computeLedger(
  aff: Pick<Affiliate, "forfeited">,
  orders: CommissionOrder[],
  payouts: Pick<AffiliatePayout, "amountEur">[],
  now = new Date(),
): Ledger {
  const c = AFFILIATE.commissionEur;
  const released = orders.filter((o) => o.releaseAt <= now).length;
  const pending = orders.length - released;
  const paidOutEur = payouts.reduce((s, p) => s + p.amountEur, 0);
  const releasedEur = released * c;
  const dueEur = aff.forfeited ? 0 : Math.max(0, releasedEur - paidOutEur);

  // What the next payout will be: everything released by that date, minus what
  // was already paid. Pending orders may still be cancelled, so this is the
  // expected amount, re-checked when the owner actually pays.
  const date = nextPayoutDay(dayKey(now));
  const payoutInstant = new Date(`${date}T23:59:59Z`);
  const byThen = orders.filter((o) => o.releaseAt <= payoutInstant).length * c;
  const amountEur = aff.forfeited ? 0 : Math.max(0, byThen - paidOutEur);

  return {
    orders: orders.length,
    releasedOrders: released,
    pendingOrders: pending,
    earnedEur: orders.length * c,
    releasedEur,
    pendingEur: pending * c,
    paidOutEur,
    dueEur,
    nextPayout: { date, amountEur, ready: amountEur >= AFFILIATE.minPayoutEur },
  };
}

/** Daily visits + paid orders (by payment day) since the affiliate started. */
async function dailySeries(aff: Affiliate, orders: CommissionOrder[], withMoney: boolean): Promise<DailyPoint[]> {
  const visits = await prisma.affiliateVisit.findMany({ where: { affiliateId: aff.id } });
  const map = new Map<string, DailyPoint>();
  const at = (day: string) => {
    let p = map.get(day);
    if (!p) {
      p = { day, visits: 0, orders: 0, ...(withMoney ? { commissionEur: 0 } : {}) };
      map.set(day, p);
    }
    return p;
  };
  for (const v of visits) at(v.day).visits += v.count;
  for (const o of orders) {
    const p = at(dayKey(o.paidAt));
    p.orders += 1;
    if (withMoney) p.commissionEur = (p.commissionEur ?? 0) + AFFILIATE.commissionEur;
  }
  return [...map.values()].sort((a, b) => a.day.localeCompare(b.day));
}

/** Start of the "all time" range: when they joined, or the first activity if earlier. */
function firstDayOf(aff: Affiliate, series: DailyPoint[]): string {
  const joined = dayKey(aff.createdAt);
  return series[0] && series[0].day < joined ? series[0].day : joined;
}

// ------------------------------------------------------------------ admin

export async function listAffiliatesWithStats(): Promise<AffiliateWithStats[]> {
  await ensureSchema();
  const affs = await prisma.affiliate.findMany({ orderBy: { createdAt: "desc" }, include: { payouts: { orderBy: { paidAt: "desc" } } } });
  const rows = await ordersForCodes(affs.map((a) => a.code));
  const visitSums = await prisma.affiliateVisit.groupBy({ by: ["affiliateId"], _sum: { count: true } });
  const visitsBy = new Map(visitSums.map((v) => [v.affiliateId, v._sum.count ?? 0]));
  return affs.map((a) => ({
    ...a,
    ledger: computeLedger(a, commissionOrdersFor(a, rows), a.payouts),
    visitsTotal: visitsBy.get(a.id) ?? 0,
  }));
}

export async function getAffiliateDetail(id: string) {
  await ensureSchema();
  const aff = await prisma.affiliate.findUnique({ where: { id }, include: { payouts: { orderBy: { paidAt: "desc" } } } });
  if (!aff) return null;
  const orders = commissionOrdersFor(aff, await ordersForCodes([aff.code]));
  const series = await dailySeries(aff, orders, true);
  return {
    affiliate: aff,
    ledger: computeLedger(aff, orders, aff.payouts),
    series,
    today: dayKey(),
    firstDay: firstDayOf(aff, series),
  };
}

/** Is this code free in the Discount table (affiliate codes share it)? */
export async function codeAvailable(code: string): Promise<boolean> {
  await ensureSchema();
  const c = normCode(code);
  if (c.length < 4) return false;
  return (await prisma.discount.count({ where: { code: c } })) === 0;
}

/** Up to `n` readable, unused code ideas for a handle (deterministic). */
export async function suggestCodes(handle: string, name = "", n = 3): Promise<string[]> {
  await ensureSchema();
  const ideas = codeIdeasFromHandle(handle, name);
  const taken = new Set(
    (await prisma.discount.findMany({ where: { code: { in: ideas } }, select: { code: true } })).map((d) => d.code),
  );
  const free = ideas.filter((c) => !taken.has(c));
  // Top up with numbered variants (2–9 only: no 0/1 look-alikes) if needed.
  for (let k = 2; free.length < n && k <= 9; k++) {
    const base = (ideas[0] ?? "KOBRA").slice(0, 9);
    const c = `${base}${k}`;
    if (!taken.has(c) && !free.includes(c) && (await codeAvailable(c))) free.push(c);
  }
  return free.slice(0, n);
}

export class AffiliateError extends Error {}

/**
 * Turn a page into an affiliate: creates its 20% Discount code and the
 * affiliate row (with a secret page token) in one transaction, and links the
 * CRM prospect when given.
 */
export async function createAffiliate(input: {
  handle: string;
  name?: string;
  code: string;
  locale?: string;
  prospectId?: string | null;
}): Promise<Affiliate> {
  await ensureSchema();
  const handle = input.handle.trim().replace(/^@/, "").toLowerCase();
  // A blank code is made from the handle (owner: no admin field is mandatory).
  let code = normCode(input.code);
  if (!code) {
    code = normCode(handle).slice(0, 12);
    if (code.length < 4) code = (code + Math.random().toString(36).slice(2, 8)).toUpperCase().slice(0, 8);
  }
  if (code.length < 4 || code.length > 16) throw new AffiliateError("CODE_LENGTH");
  if (!handle) throw new AffiliateError("HANDLE");
  const locale = ["en", "pt", "es", "fr"].includes(input.locale ?? "") ? input.locale! : "en";
  try {
    return await prisma.$transaction(async (tx) => {
      await tx.discount.create({ data: { code, type: "percentage", value: AFFILIATE.discountPct, active: true } });
      const aff = await tx.affiliate.create({
        data: { code, handle, name: input.name?.trim() ?? "", token: newToken(), locale },
      });
      if (input.prospectId) {
        await tx.prospect.update({ where: { id: input.prospectId }, data: { affiliateId: aff.id, stage: "affiliate" } });
        await tx.prospectEvent.create({ data: { prospectId: input.prospectId, kind: "stage", text: `affiliate · code ${code}` } });
      }
      return aff;
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") throw new AffiliateError("CODE_TAKEN");
    throw e;
  }
}

/** Pause/resume, or end (optionally for fraud, which voids unpaid commission). */
export async function setAffiliateState(id: string, state: { active: boolean; reason?: string; fraud?: boolean }) {
  await ensureSchema();
  const aff = await prisma.affiliate.update({
    where: { id },
    data: state.active
      ? { active: true, forfeited: false, endedAt: null, endedReason: null }
      : { active: false, forfeited: !!state.fraud, endedAt: new Date(), endedReason: state.reason?.slice(0, 300) || null },
  });
  // The code stops working the moment the partnership is paused/ended.
  await prisma.discount.updateMany({ where: { code: aff.code }, data: { active: state.active } });
  return aff;
}

export async function updateAffiliateAdmin(id: string, data: { email?: string | null; name?: string; locale?: string }) {
  await ensureSchema();
  return prisma.affiliate.update({
    where: { id },
    data: {
      ...(data.email !== undefined ? { email: data.email?.trim().toLowerCase() || null } : {}),
      ...(data.name !== undefined ? { name: data.name.trim().slice(0, 80) } : {}),
      ...(data.locale && ["en", "pt", "es", "fr"].includes(data.locale) ? { locale: data.locale } : {}),
    },
  });
}

/** Record a payout the owner made. Capped at what is actually due. */
export async function recordPayout(id: string, amountEur: number, note?: string) {
  await ensureSchema();
  const detail = await getAffiliateDetail(id);
  if (!detail) throw new AffiliateError("NOT_FOUND");
  const amount = Math.min(Math.round(amountEur), detail.ledger.dueEur);
  if (!(amount > 0)) throw new AffiliateError("NOTHING_DUE");
  return prisma.affiliatePayout.create({ data: { affiliateId: id, amountEur: amount, note: note?.slice(0, 200) || null } });
}

export async function deletePayout(payoutId: string) {
  await ensureSchema();
  await prisma.affiliatePayout.delete({ where: { id: payoutId } });
}

// ------------------------------------------------------------------ partner page

/** The partner's own view. Never exposes per-order values or customer data. */
export type PartnerView = {
  handle: string;
  name: string;
  code: string;
  locale: string;
  active: boolean;
  termsAccepted: boolean;
  email: string | null;
  payoutMethod: string | null;
  payoutDetails: string | null;
  series: DailyPoint[]; // visits + orders per day (no money)
  today: string;
  firstDay: string;
  paidOrders: number;
  nextPayout: { date: string; amountEur: number; ready: boolean };
  paidOutEur: number;
};

export async function getPartnerView(token: string): Promise<PartnerView | null> {
  if (!token || token.length < 16 || token.length > 64) return null;
  await ensureSchema();
  const aff = await prisma.affiliate.findUnique({ where: { token }, include: { payouts: true } });
  if (!aff) return null;
  const orders = commissionOrdersFor(aff, await ordersForCodes([aff.code]));
  const ledger = computeLedger(aff, orders, aff.payouts);
  const series = await dailySeries(aff, orders, false);
  return {
    handle: aff.handle,
    name: aff.name,
    code: aff.code,
    locale: aff.locale,
    active: aff.active,
    termsAccepted: !!aff.termsAcceptedAt,
    email: aff.email,
    payoutMethod: aff.payoutMethod,
    payoutDetails: aff.payoutDetails,
    series,
    today: dayKey(),
    firstDay: firstDayOf(aff, series),
    paidOrders: ledger.orders,
    nextPayout: ledger.nextPayout,
    paidOutEur: ledger.paidOutEur,
  };
}

export async function acceptTermsByToken(token: string): Promise<boolean> {
  await ensureSchema();
  const res = await prisma.affiliate.updateMany({ where: { token, termsAcceptedAt: null }, data: { termsAcceptedAt: new Date() } });
  return res.count > 0 || (await prisma.affiliate.count({ where: { token } })) > 0;
}

export async function savePayoutDetailsByToken(
  token: string,
  input: { email: string; method: string; details: string },
): Promise<"ok" | "invalid" | "notFound"> {
  await ensureSchema();
  const email = input.email.trim().toLowerCase();
  const method = (PAYOUT_METHODS as readonly string[]).includes(input.method) ? input.method : null;
  const details = input.details.trim().slice(0, 200);
  if (!email.includes("@") || email.length > 200 || !method || details.length < 3) return "invalid";
  const res = await prisma.affiliate.updateMany({ where: { token }, data: { email, payoutMethod: method, payoutDetails: details } });
  return res.count > 0 ? "ok" : "notFound";
}

// ------------------------------------------------------------------ ref link

/**
 * A visitor arrived through `?ref=CODE`. Counts one visit (the browser only
 * asks once per day per code) and returns the promo rule to apply to the bag.
 * Unknown or inactive codes return null and count nothing.
 */
export async function trackRefVisit(rawCode: string, count: boolean): Promise<PromoRule | null> {
  const code = normCode(rawCode).slice(0, 16);
  if (code.length < 4) return null;
  await ensureSchema();
  const aff = await prisma.affiliate.findUnique({ where: { code } });
  if (!aff || !aff.active) return null;
  const d = await prisma.discount.findFirst({ where: { code, active: true } });
  if (!d) return null;
  if (count) {
    const day = dayKey();
    await prisma.affiliateVisit.upsert({
      where: { affiliateId_day: { affiliateId: aff.id, day } },
      update: { count: { increment: 1 } },
      create: { affiliateId: aff.id, day, count: 1 },
    });
  }
  return { code: d.code, type: d.type as PromoRule["type"], value: d.value, minSubtotalEur: d.minSubtotalEur, freeShipping: d.freeShipping };
}

/** Public URL helpers. */
export function storeOrigin(): string {
  return siteUrl() || "https://k0bra.store";
}
export function refLink(code: string): string {
  return `${storeOrigin()}/?ref=${code.toLowerCase()}`;
}
export function partnerLink(token: string, locale = "en"): string {
  return `${storeOrigin()}${locale === "en" ? "" : `/${locale}`}/partner/${token}`;
}

