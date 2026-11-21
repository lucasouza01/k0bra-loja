"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ensureSchema } from "@/lib/db-bootstrap";
import { updateOrderMeta, updateOrderCustomer } from "@/lib/orders";
import { changeOrderStatus } from "@/lib/automations";
import { getSession } from "@/lib/auth";
import { ORDER_STATUSES } from "../_components/order-status";

export async function setStatusAction(id: string, formData: FormData) {
  if (!(await getSession())) redirect("/admin/login");
  const status = String(formData.get("status") ?? "PENDING");
  if (!(ORDER_STATUSES as readonly string[]).includes(status)) return;
  // Status change + its automations (stock, customer emails).
  await changeOrderStatus(id, status);
  revalidatePath(`/admin/orders/${id}`);
  revalidatePath("/admin/orders");
  redirect(`/admin/orders/${id}`);
}

/** Inline status change from the orders table — stays on the list. */
export async function quickSetStatusAction(id: string, status: string) {
  if (!(await getSession())) redirect("/admin/login");
  if (!(ORDER_STATUSES as readonly string[]).includes(status)) return;
  // Status change + its automations (stock, customer emails).
  await changeOrderStatus(id, status);
  revalidatePath("/admin/orders");
  revalidatePath("/admin");
}

const DEMO_TAG = "DEMO";

/**
 * Insert clearly-labelled SAMPLE orders (notes = "DEMO") so the dashboard has
 * data to show. These are NOT real sales — remove them with the button beside
 * this one before going live. Reversible and self-contained.
 */
export async function generateDemoOrdersAction() {
  if (!(await getSession())) redirect("/admin/login");
  await ensureSchema();
  const products = await prisma.product.findMany({ where: { status: "active" }, take: 60 });
  if (products.length === 0) redirect("/admin/orders?demo=noproducts");

  const names = [["Alex", "Reis"], ["Sam", "Costa"], ["Noa", "Silva"], ["Kai", "Lopes"], ["Max", "Ferreira"], ["Eli", "Santos"], ["Robin", "Dias"], ["Charlie", "Nunes"]];
  const countries = ["Portugal", "Spain", "France", "Germany", "Italy", "England", "Brazil", "Netherlands"];
  const statuses = ["PENDING", "PAID", "PROCESSING", "SHIPPED", "DELIVERED", "DELIVERED", "SHIPPED", "PROCESSING"];

  for (let i = 0; i < 18; i++) {
    const created = new Date(Date.now() - Math.floor(Math.random() * 18) * 86_400_000 - i * 3_600_000);
    const nItems = 1 + (i % 3);
    const picks = Array.from({ length: nItems }, () => products[Math.floor(Math.random() * products.length)]);
    const items = picks.map((p) => ({
      productId: p.id,
      team: p.team,
      kit: p.kit,
      season: p.season,
      size: ["S", "M", "L", "XL"][Math.floor(Math.random() * 4)],
      patch: "none",
      quantity: 1,
      priceEur: p.salePriceEur ?? p.priceEur,
      colorway: p.colorway as Prisma.InputJsonValue,
    }));
    const subtotal = items.reduce((s, it) => s + it.priceEur * it.quantity, 0);
    const nm = names[i % names.length];
    await prisma.order.create({
      data: {
        orderNumber: "DEMO-" + String(1000 + i),
        notes: DEMO_TAG,
        email: `${nm[0].toLowerCase()}@demo.local`,
        firstName: nm[0],
        lastName: nm[1],
        address: "1 Demo Street",
        city: "Lisbon",
        postal: "1000",
        country: countries[i % countries.length],
        deliveryMethod: "standard",
        status: statuses[i % statuses.length],
        subtotalEur: subtotal,
        createdAt: created,
        items: { create: items },
      },
    });
  }
  revalidatePath("/admin/orders");
  revalidatePath("/admin");
  redirect("/admin/orders?demo=added");
}

export async function clearDemoOrdersAction() {
  if (!(await getSession())) redirect("/admin/login");
  await ensureSchema();
  await prisma.order.deleteMany({ where: { notes: DEMO_TAG } });
  revalidatePath("/admin/orders");
  revalidatePath("/admin");
  redirect("/admin/orders?demo=cleared");
}

export async function saveOrderCustomerAction(id: string, formData: FormData) {
  if (!(await getSession())) redirect("/admin/login");
  const str = (k: string) => String(formData.get(k) ?? "").trim();
  // Required fields: if any is blank, don't overwrite — just reload the page.
  const fields = {
    firstName: str("firstName"),
    lastName: str("lastName"),
    email: str("email"),
    address: str("address"),
    postal: str("postal"),
    city: str("city"),
    country: str("country"),
  };
  if (Object.values(fields).some((v) => v === "")) {
    redirect(`/admin/orders/${id}?customer=missing`);
  }
  await updateOrderCustomer(id, fields);
  revalidatePath(`/admin/orders/${id}`);
  revalidatePath("/admin/orders");
  redirect(`/admin/orders/${id}?customer=saved`);
}

export async function saveOrderMetaAction(id: string, formData: FormData) {
  if (!(await getSession())) redirect("/admin/login");
  const str = (k: string) => {
    const v = String(formData.get(k) ?? "").trim();
    return v === "" ? null : v;
  };
  await updateOrderMeta(id, {
    trackingCode: str("trackingCode"),
    carrier: str("carrier"),
    notes: str("notes"),
  });
  revalidatePath(`/admin/orders/${id}`);
  redirect(`/admin/orders/${id}`);
}
