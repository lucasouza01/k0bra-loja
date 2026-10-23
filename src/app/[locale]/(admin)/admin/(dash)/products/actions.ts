"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { createProduct, deleteProduct, updateProduct, type ProductInput } from "@/lib/products";
import { getSession } from "@/lib/auth";
import type { CategoryId, Kit, Pattern } from "@/data/catalog";

export type ProductFormState = { error: string | null };

async function guard() {
  if (!(await getSession())) redirect("/admin/login");
}

function parse(formData: FormData): { input?: ProductInput; error?: string } {
  const get = (k: string) => String(formData.get(k) ?? "").trim();
  const slug = get("slug");
  const title = get("title");
  const team = get("team");
  const description = get("description");
  const category = get("category") as CategoryId;
  const kit = get("kit") as Kit;
  const season = get("season");
  const priceEur = Math.round(Number(formData.get("priceEur")));
  const stock = Math.round(Number(formData.get("stock")));
  const isNew = formData.get("isNew") === "on";
  const sizes = formData.getAll("sizes").map(String);
  const colorway = {
    primary: get("primary"),
    secondary: get("secondary"),
    number: get("number"),
    numberColor: get("numberColor"),
    pattern: get("pattern") as Pattern,
  };

  if (!slug || !title || !team || !season) return { error: "Slug, title, team and season are required." };
  if (!Number.isFinite(priceEur) || priceEur < 0) return { error: "Price must be a positive number." };
  if (!Number.isFinite(stock) || stock < 0) return { error: "Stock must be zero or more." };
  if (sizes.length === 0) return { error: "Select at least one size." };

  return { input: { slug, title, team, description, category, kit, season, priceEur, stock, isNew, sizes, colorway } };
}

function isUnique(e: unknown) {
  return e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";
}

export async function createProductAction(_prev: ProductFormState, formData: FormData): Promise<ProductFormState> {
  await guard();
  const { input, error } = parse(formData);
  if (error || !input) return { error: error ?? "Invalid input" };
  try {
    await createProduct(input);
  } catch (e) {
    return { error: isUnique(e) ? "A product with that slug already exists." : "Could not save product." };
  }
  revalidatePath("/admin/products");
  redirect("/admin/products");
}

export async function updateProductAction(
  id: string,
  _prev: ProductFormState,
  formData: FormData,
): Promise<ProductFormState> {
  await guard();
  const { input, error } = parse(formData);
  if (error || !input) return { error: error ?? "Invalid input" };
  try {
    await updateProduct(id, input);
  } catch (e) {
    return { error: isUnique(e) ? "A product with that slug already exists." : "Could not save product." };
  }
  revalidatePath("/admin/products");
  redirect("/admin/products");
}

export async function deleteProductAction(id: string) {
  await guard();
  await deleteProduct(id);
  revalidatePath("/admin/products");
  redirect("/admin/products");
}
