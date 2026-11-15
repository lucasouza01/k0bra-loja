"use client";

import { useEffect, useState } from "react";
import { HeartIcon } from "./Icons";
import { cn } from "@/lib/cn";

const KEY = "k0bra.wishlist";
const EVENT = "k0bra:wishlist";

function read(): string[] {
  try {
    const raw = localStorage.getItem(KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

/**
 * Local wishlist toggle (a filled heart when saved). Stored per-browser in
 * localStorage — a convenience only, not a server-synced account feature, so it
 * never implies more than it does. Instances stay in sync via a window event.
 */
export function WishlistButton({
  id,
  label,
  className,
}: {
  id: string;
  label: string;
  className?: string;
}) {
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const sync = () => setSaved(read().includes(id));
    sync();
    window.addEventListener(EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, [id]);

  const toggle = () => {
    const next = new Set(read());
    if (next.has(id)) next.delete(id);
    else next.add(id);
    try {
      localStorage.setItem(KEY, JSON.stringify([...next]));
    } catch {
      /* ignore */
    }
    window.dispatchEvent(new Event(EVENT));
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={saved}
      aria-label={label}
      className={cn(
        "inline-flex h-9 w-9 items-center justify-center rounded-full border border-line bg-card/80 text-ink backdrop-blur-sm transition-colors hover:bg-card",
        className,
      )}
    >
      <HeartIcon width={16} height={16} fill={saved ? "currentColor" : "none"} />
    </button>
  );
}
