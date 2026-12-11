/** FAQ topics (order). Q&A copy lives in the message files under `faq.items`. */
export const FAQ_KEYS = [
  "sizeGuide",
  "shipping",
  "exchanges",
  "returns",
  "payment",
  "tracking",
] as const;

/** The short list shown on the product page (the full list is on /faq). */
export const PDP_FAQ = ["sizeGuide", "shipping", "returns", "payment", "tracking"] as const;

/**
 * Size guide — illustrative measurements in centimetres (flat garment). This is
 * a guide, not a guarantee of fit. Chest = half-chest across; Length = HPS to hem.
 */
export const SIZE_GUIDE: { size: string; chest: number; length: number }[] = [
  { size: "S", chest: 52, length: 70 },
  { size: "M", chest: 55, length: 72 },
  { size: "L", chest: 58, length: 74 },
  { size: "XL", chest: 61, length: 76 },
  { size: "2XL", chest: 64, length: 78 },
];
