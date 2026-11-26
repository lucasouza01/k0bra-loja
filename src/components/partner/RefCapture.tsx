"use client";

import { useEffect } from "react";
import { applyPromo, getCartSnapshot, removePromo } from "@/cart/store";
import { refVisitAction } from "@/app/[locale]/(store)/partner/actions";
import { AFFILIATE, dayKey, normCode } from "@/data/affiliate";

const REF_KEY = "k0bra.ref"; // { code, until } — the affiliate code applied by a link
const SEEN_KEY = "k0bra.ref.seen"; // { code, day } — one counted visit per code per day

type Stored = { code: string; until: number };

function read<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}
function write(key: string, value: unknown) {
  try {
    if (value == null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage blocked — the code just isn't remembered */
  }
}

/**
 * Mounted once in the storefront layout. When the URL carries `?ref=CODE` it
 * counts an anonymous visit for that affiliate (once per day per browser) and
 * applies their discount code to the bag for `refDays` days. Nothing personal is
 * sent or stored. When the window passes, a code that the link applied is
 * removed again (a code the customer typed themselves is left alone).
 */
export function RefCapture() {
  useEffect(() => {
    let ref: string | null = null;
    try {
      ref = new URL(window.location.href).searchParams.get("ref");
    } catch {
      /* ignore */
    }
    const now = Date.now();

    if (ref) {
      const code = normCode(ref).slice(0, 16);
      if (code.length < 4) return;
      const today = dayKey();
      const seen = read<{ code: string; day: string }>(SEEN_KEY);
      const count = !(seen && seen.code === code && seen.day === today);
      // Mark the visit as counted before asking, so a quick reload (or a dev
      // double-mount) can't count the same browser twice.
      if (count) write(SEEN_KEY, { code, day: today });
      refVisitAction(code, count)
        .then((rule) => {
          if (!rule) return;
          applyPromo(rule);
          write(REF_KEY, { code: rule.code, until: now + AFFILIATE.refDays * 86_400_000 } satisfies Stored);
        })
        .catch(() => {});
      return;
    }

    const stored = read<Stored>(REF_KEY);
    if (stored && stored.until < now) {
      if (getCartSnapshot().promo?.code === stored.code) removePromo();
      write(REF_KEY, null);
    }
  }, []);

  return null;
}
