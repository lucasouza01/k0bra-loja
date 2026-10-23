import { moduleBySlug } from "@/lib/admin-nav";
import { ModuleScaffold } from "../_components/ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin — Shipping" };

export default function ShippingPage() {
  const mod = moduleBySlug("shipping")!;
  return (
    <ModuleScaffold
      module={mod}
      note="Dispatch queues, shipping labels, tracking numbers and automatic delivery updates require a connection to a real carrier or logistics platform. Until one is connected, the store never shows a tracking number or delivery confirmation it cannot back up. You can still mark an order as shipped from the Orders module as an internal status."
      groups={[
        { title: "Fulfilment queues", items: ["To prepare", "Ready to ship", "Shipped", "Delivered", "Delayed", "Returned to sender"] },
        { title: "Per-shipment", items: ["Carrier & service", "Shipping label", "Tracking code", "Shipping cost", "Dispatch date", "Estimated vs actual delivery", "Destination country"] },
        { title: "Customer", items: ["Shipping notifications", "Delivery updates"] },
        { title: "Needs integration", items: ["Carrier account (labels + live tracking)", "Webhook for delivery status"] },
      ]}
    />
  );
}
