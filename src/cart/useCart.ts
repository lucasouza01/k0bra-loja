"use client";

import { useSyncExternalStore } from "react";
import { getCartServerSnapshot, getCartSnapshot, subscribeCart } from "./store";

/** Subscribe a client component to the cart state (hydration-safe). */
export function useCart() {
  return useSyncExternalStore(subscribeCart, getCartSnapshot, getCartServerSnapshot);
}
