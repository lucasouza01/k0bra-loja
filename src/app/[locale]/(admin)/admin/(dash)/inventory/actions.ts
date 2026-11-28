"use server";

import { bust, TAGS } from "@/lib/cache";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

/**
 * Update a product's stock and/or price directly from the Inventory panel.
 * Setting stock to 0 marks it out of stock on the storefront.
 */
export async function updateStockPriceAction(id: string, formData: FormData) {
  if (!(await getSession())) redirect("/admin/login");
  const stock = Math.round(Number(formData.get("stock")));
  const price = Math.round(Number(formData.get("priceEur")));
  const data: { stock?: number; priceEur?: number } = {};
  if (Number.isFinite(stock) && stock >= 0) data.stock = stock;
  if (Number.isFinite(price) && price > 0) data.priceEur = price;
  if (Object.keys(data).length > 0) {
    await prisma.product.update({ where: { id }, data });
    bust(TAGS.products);
  }
  revalidatePath("/admin/inventory");
  revalidatePath("/admin");
  redirect("/admin/inventory");
}
