"use client";

import { useTransition } from "react";
import { quickSetStatusAction } from "../orders/actions";
import { ORDER_STATUSES, STATUS_PT } from "./order-status";

/** Inline status dropdown for the orders table — changes status in place. */
export function OrderStatusSelect({ id, status }: { id: string; status: string }) {
  const [pending, start] = useTransition();
  return (
    <select
      defaultValue={status}
      disabled={pending}
      aria-label="Estado da encomenda"
      onChange={(e) => start(() => quickSetStatusAction(id, e.target.value))}
      className="h-9 rounded-md border border-line bg-card px-2 font-mono text-[11px] uppercase tracking-[0.08em] text-ink focus:border-[var(--accent)] focus:outline-none disabled:opacity-50"
    >
      {ORDER_STATUSES.map((s) => (
        <option key={s} value={s}>
          {STATUS_PT[s] ?? s}
        </option>
      ))}
    </select>
  );
}
