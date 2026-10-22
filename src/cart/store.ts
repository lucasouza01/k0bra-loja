import type { Colorway, Jersey, Kit, PatchId } from "@/data/catalog";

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
  priceEur: number;
  size: string;
  patch: PatchId;
  quantity: number;
  colorway: Colorway;
};

type CartState = { lines: CartLine[]; open: boolean };

const STORAGE_KEY = "k0bra.cart.v1";
const MAX_QTY = 10;

let lines: CartLine[] = [];
let open = false;
let loaded = false;
let snapshot: CartState = { lines, open };
const SERVER_SNAPSHOT: CartState = { lines: [], open: false };
const listeners = new Set<() => void>();

function persist() {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(lines));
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
      if (Array.isArray(parsed)) lines = parsed as CartLine[];
    }
  } catch {
    /* ignore */
  }
}

function commit() {
  snapshot = { lines, open };
  for (const l of listeners) l();
}

export function subscribeCart(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getCartSnapshot(): CartState {
  ensureLoaded();
  if (snapshot.lines !== lines || snapshot.open !== open) snapshot = { lines, open };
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
}) {
  ensureLoaded();
  const { jersey, size, patch, quantity } = input;
  const lineId = `${jersey.slug}__${size}__${patch}`;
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
        priceEur: jersey.priceEur,
        size,
        patch,
        quantity: clampQty(quantity),
        colorway: jersey.colorway,
      },
    ];
  }
  open = true;
  persist();
  commit();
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

export function cartSubtotal(state: CartState): number {
  return state.lines.reduce((sum, l) => sum + l.priceEur * l.quantity, 0);
}
