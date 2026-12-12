import {
  bestDeal,
  bundleDiscountEur,
  effectivePrice,
  personalizationEur,
  type Colorway,
  type Jersey,
  type Kit,
  type PatchId,
  type PromoRule,
} from "@/data/catalog";
import { track } from "@/lib/track-client";
import { pixelAddToCart } from "@/lib/pixels";

/**
 * Client-side cart (bag) state. This is a per-browser convenience store backed
 * by localStorage — it is NOT a secure, persistent or server-validated cart.
 * Real production flows must validate product, price, quantity and inventory
 * server-side. Read via `useCart()` (useSyncExternalStore); mutate via the
 * exported action functions.
 */
export type CartLine = {
  lineId: string;
  slug: string;
  productId: string;
  title: string;
  team: string;
  kit: Kit;
  season: string;
  priceEur: number; // base jersey price (personalization added via lineUnitPrice)
  size: string;
  patch: PatchId;
  quantity: number;
  kitChoice?: string; // customer-chosen kit when the product has multiple (home/away/third/fourth)
  name?: string; // optional printed name
  number?: string; // optional printed number
  imageUrl?: string | null; // real product photo (chosen kit's front), when available
  colorway: Colorway;
};

type CartState = { lines: CartLine[]; open: boolean; promo: PromoRule | null };

const STORAGE_KEY = "k0bra.cart.v1";
const MAX_QTY = 10;

let lines: CartLine[] = [];
let open = false;
let promo: PromoRule | null = null;
let loaded = false;
let snapshot: CartState = { lines, open, promo };
const SERVER_SNAPSHOT: CartState = { lines: [], open: false, promo: null };
const listeners = new Set<() => void>();

function persist() {
  try {
    // Store lines + promo; older builds stored a bare lines array (read below).
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ lines, promo }));
  } catch {
    /* storage unavailable (private mode) — keep in-memory only */
  }
}

function ensureLoaded() {
  if (loaded) return;
  loaded = true;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        lines = parsed as CartLine[]; // legacy shape
      } else if (parsed && typeof parsed === "object") {
        if (Array.isArray(parsed.lines)) lines = parsed.lines as CartLine[];
        if (parsed.promo) promo = parsed.promo as PromoRule;
      }
    }
  } catch {
    /* ignore */
  }
}

function commit() {
  snapshot = { lines, open, promo };
  for (const l of listeners) l();
}

export function subscribeCart(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getCartSnapshot(): CartState {
  ensureLoaded();
  if (snapshot.lines !== lines || snapshot.open !== open || snapshot.promo !== promo)
    snapshot = { lines, open, promo };
  return snapshot;
}

export function getCartServerSnapshot(): CartState {
  return SERVER_SNAPSHOT;
}

const clampQty = (n: number) => Math.max(1, Math.min(MAX_QTY, Math.round(n)));

export function addToCart(input: {
  jersey: Jersey;
  size: string;
  patch: PatchId;
  quantity: number;
  name?: string;
  number?: string;
  kitChoice?: string;
  imageUrl?: string | null;
}) {
  ensureLoaded();
  const { jersey, size, patch, quantity } = input;
  const name = input.name?.trim() || undefined;
  const number = input.number?.trim() || undefined;
  const kitChoice = input.kitChoice?.trim() || undefined;
  // Personalized / per-kit items stay as their own line so they don't merge.
  const lineId = `${jersey.slug}__${size}__${patch}__${kitChoice ?? ""}__${name ?? ""}__${number ?? ""}`;
  const existing = lines.find((l) => l.lineId === lineId);
  if (existing) {
    lines = lines.map((l) =>
      l.lineId === lineId ? { ...l, quantity: clampQty(l.quantity + quantity) } : l,
    );
  } else {
    lines = [
      ...lines,
      {
        lineId,
        slug: jersey.slug,
        productId: jersey.id,
        title: jersey.title,
        team: jersey.team,
        kit: jersey.kit,
        season: jersey.season,
        priceEur: effectivePrice(jersey), // sale price when on sale
        size,
        patch,
        quantity: clampQty(quantity),
        name,
        number,
        kitChoice,
        imageUrl: input.imageUrl ?? jersey.imageUrl ?? null,
        colorway: jersey.colorway,
      },
    ];
  }
  open = true;
  persist();
  commit();
  track("add_to_cart", { path: typeof location !== "undefined" ? location.pathname : undefined });
  pixelAddToCart(effectivePrice(input.jersey));
}

export function setLineQty(lineId: string, quantity: number) {
  ensureLoaded();
  lines = lines.map((l) => (l.lineId === lineId ? { ...l, quantity: clampQty(quantity) } : l));
  persist();
  commit();
}

export function removeLine(lineId: string) {
  ensureLoaded();
  lines = lines.filter((l) => l.lineId !== lineId);
  persist();
  commit();
}

export function clearCart() {
  lines = [];
  promo = null;
  persist();
  commit();
}

/** Apply a server-validated promo rule (display + checkout re-validate it). */
export function applyPromo(rule: PromoRule) {
  ensureLoaded();
  promo = rule;
  persist();
  commit();
}

/** Remove the applied promo code. */
export function removePromo() {
  ensureLoaded();
  promo = null;
  persist();
  commit();
}

export function openCart() {
  open = true;
  commit();
}

export function closeCart() {
  open = false;
  commit();
}

export function cartCount(state: CartState): number {
  return state.lines.reduce((n, l) => n + l.quantity, 0);
}

/** Per-line personalization surcharge (EUR, per unit). */
export function linePersonalizationEur(line: CartLine): number {
  return personalizationEur({ name: line.name, number: line.number });
}

/** Unit price including any personalization surcharge. */
export function lineUnitPrice(line: CartLine): number {
  return line.priceEur + linePersonalizationEur(line);
}

export function cartSubtotal(state: CartState): number {
  return state.lines.reduce((sum, l) => sum + lineUnitPrice(l) * l.quantity, 0);
}

/** The discount that applies: the promo code or the automatic 3-for-€120
 *  bundle, whichever is larger (never both). Mirrors `placeOrder`. */
export function cartDeal(state: CartState, bundle: boolean) {
  const units = bundle ? state.lines.flatMap((l) => Array<number>(l.quantity).fill(l.priceEur)) : [];
  return bestDeal(state.promo, cartSubtotal(state), cartItemCount(state), bundle ? bundleDiscountEur(units) : 0);
}

/** Euro amount taken off the current subtotal (0 when none). */
export function cartDiscount(state: CartState, bundle = false): number {
  return cartDeal(state, bundle).discountEur;
}

/** Items in the bag (total quantity) — for "min. items" promo conditions. */
export function cartItemCount(state: CartState): number {
  return state.lines.reduce((n, l) => n + l.quantity, 0);
}

/** Payable total: subtotal minus any promo discount (never below 0). */
export function cartTotal(state: CartState, bundle = false): number {
  return cartSubtotal(state) - cartDiscount(state, bundle);
}
