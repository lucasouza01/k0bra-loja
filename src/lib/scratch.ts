import "server-only";
import { unstable_cache } from "next/cache";
import { prisma } from "./prisma";
import { ensureSchema } from "./db-bootstrap";
import { getSettings } from "./settings";
import { TAGS } from "./cache";
import type { PromoRule, PromoType } from "@/data/catalog";

/**
 * Scratch-card popup (storefront). The visitor scratches a card, sees the
 * offer, leaves an email (marketing consent is a separate, optional checkbox)
 * and only THEN gets the code. Everyone gets the same offer — it's a playful
 * reveal, never presented as a game of chance.
 *
 * Settings (Admin → Storefront): scratchEnabled ("off" = hidden),
 * scratchCode (default FREESHIP2), scratchImageUrl (optional banner).
 * If the configured code doesn't exist yet it is created on first claim:
 * free shipping when the bag has 2+ items.
 */
export const DEFAULT_SCRATCH_CODE = "FREESHIP2";

/** What the popup shows before the code is revealed (never the code itself). */
export type ScratchOffer = {
  kind: "freeShipping" | "percentage" | "flat";
  value: number; // % or € (0 for free shipping only)
  freeShipping: boolean;
  minItems: number | null;
  minSubtotalEur: number | null;
  imageUrl: string | null;
};

function codeFrom(settings: Record<string, string>): string {
  return (settings.scratchCode || DEFAULT_SCRATCH_CODE).trim().toUpperCase();
}

async function ensureOfferDiscount(code: string) {
  await ensureSchema();
  const existing = await prisma.discount.findUnique({ where: { code } });
  if (existing) return existing;
  // Only the built-in default is auto-created; a custom code must exist in Discounts.
  if (code !== DEFAULT_SCRATCH_CODE) return null;
  return prisma.discount.create({
    data: { code, type: "percentage", value: 0, freeShipping: true, minItems: 2, active: true },
  });
}

const loadOffer = unstable_cache(
  async (code: string, imageUrl: string | null): Promise<ScratchOffer | null> => {
    const d = await ensureOfferDiscount(code);
    if (!d || !d.active) return null;
    if (d.endsAt && Date.now() >= d.endsAt.getTime()) return null;
    if (d.maxUses != null && d.usedCount >= d.maxUses) return null;
    const kind: ScratchOffer["kind"] = d.value > 0 ? (d.type === "flat" ? "flat" : "percentage") : "freeShipping";
    return {
      kind,
      value: d.value,
      freeShipping: d.freeShipping,
      minItems: d.minItems,
      minSubtotalEur: d.minSubtotalEur,
      imageUrl,
    };
  },
  ["scratch-offer-v1"],
  { tags: [TAGS.settings, TAGS.discounts], revalidate: 300 },
);

/** The offer to show, or null when the popup is off / the code isn't usable. */
export async function getScratchOffer(): Promise<ScratchOffer | null> {
  try {
    const settings = await getSettings();
    if (settings.scratchEnabled === "off") return null;
    return await loadOffer(codeFrom(settings), settings.scratchImageUrl || null);
  } catch {
    return null;
  }
}

/**
 * Record the email (upsert) and return the code + its client-safe rule.
 * Consent only ever moves from "no" to "yes" here, never the other way.
 */
export async function claimScratchOffer(input: {
  email: string;
  marketingOptIn: boolean;
  locale: string;
  country: string | null;
}): Promise<{ code: string; rule: PromoRule } | null> {
  const settings = await getSettings();
  if (settings.scratchEnabled === "off") return null;
  const code = codeFrom(settings);
  const d = await ensureOfferDiscount(code);
  if (!d || !d.active) return null;
  const email = input.email.trim().toLowerCase();
  await prisma.lead.upsert({
    where: { email },
    create: {
      email,
      source: "scratch",
      code,
      marketingOptIn: input.marketingOptIn,
      locale: input.locale,
      country: input.country,
    },
    update: { code, ...(input.marketingOptIn ? { marketingOptIn: true } : {}) },
  });
  return {
    code: d.code,
    rule: {
      code: d.code,
      type: d.type as PromoType,
      value: d.value,
      minSubtotalEur: d.minSubtotalEur,
      freeShipping: d.freeShipping,
      minItems: d.minItems,
    },
  };
}

export async function listLeads(limit = 200) {
  await ensureSchema();
  const [rows, total, optedIn] = await Promise.all([
    prisma.lead.findMany({ orderBy: { createdAt: "desc" }, take: limit }),
    prisma.lead.count(),
    prisma.lead.count({ where: { marketingOptIn: true } }),
  ]);
  return { rows, total, optedIn };
}
