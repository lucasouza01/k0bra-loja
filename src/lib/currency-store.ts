import {
  CURRENCY_STORAGE_KEY,
  DEFAULT_CURRENCY,
  isCurrency,
  type Currency,
} from "./currencies";

/**
 * Minimal external store for the selected display currency, read through
 * `useSyncExternalStore`. Keeping reads/writes here (a plain module, not a
 * component) gives hydration-safe reads without calling setState in an effect,
 * and keeps all storage/cookie side effects out of React render code. Phase 1
 * only persists the choice — there is no conversion.
 */
let cached: Currency | null = null;
const listeners = new Set<() => void>();

/** Client snapshot — stable across renders until the value actually changes. */
export function getCurrencySnapshot(): Currency {
  if (cached !== null) return cached;
  try {
    const stored = window.localStorage.getItem(CURRENCY_STORAGE_KEY);
    cached = isCurrency(stored) ? stored : DEFAULT_CURRENCY;
  } catch {
    cached = DEFAULT_CURRENCY;
  }
  return cached;
}

/** Server/initial snapshot — always the default to avoid hydration mismatch. */
export function getCurrencyServerSnapshot(): Currency {
  return DEFAULT_CURRENCY;
}

export function subscribeCurrency(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Persist a new choice (localStorage + cookie) and notify subscribers. */
export function setCurrency(next: Currency): void {
  cached = next;
  try {
    window.localStorage.setItem(CURRENCY_STORAGE_KEY, next);
    document.cookie = `${CURRENCY_STORAGE_KEY}=${next};path=/;max-age=31536000;samesite=lax`;
  } catch {
    /* storage/cookies may be unavailable (private mode) — keep in-memory only */
  }
  for (const listener of listeners) listener();
}
