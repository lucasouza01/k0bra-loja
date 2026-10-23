import { cn } from "@/lib/cn";

/**
 * Order lifecycle statuses. These are internal fulfilment states the admin sets
 * by hand — none of them imply a real payment capture or a carrier-confirmed
 * delivery, which would require the Payments / Shipping integrations.
 */
export const ORDER_STATUSES = [
  "PENDING",
  "PAID",
  "PROCESSING",
  "SHIPPED",
  "DELIVERED",
  "CANCELLED",
  "REFUNDED",
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

const TONE: Record<string, string> = {
  PENDING: "border border-line-strong text-ink",
  PAID: "border border-line-strong text-ink",
  PROCESSING: "border border-line-strong text-ink",
  SHIPPED: "bg-ink text-on-ink",
  DELIVERED: "bg-ink text-on-ink",
  CANCELLED: "border border-dashed border-line-strong text-mute",
  REFUNDED: "border border-dashed border-line-strong text-mute",
};

export function OrderStatusTag({ status }: { status: string }) {
  return (
    <span
      className={cn(
        "inline-flex px-2 py-1 font-mono text-[10px] uppercase tracking-[0.12em]",
        TONE[status] ?? "border border-line text-mute",
      )}
    >
      {status}
    </span>
  );
}
