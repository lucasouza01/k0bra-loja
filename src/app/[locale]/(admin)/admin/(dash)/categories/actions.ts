"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import {
  createCategory,
  deleteCategory,
  syncCategoriesFromProducts,
  updateCategory,
  type CategoryInput,
} from "@/lib/categories";
import { getSession } from "@/lib/auth";
import { HOME_SECTION_IDS } from "@/data/catalog";

async function guard() {
  if (!(await getSession())) redirect("/admin/login");
}

function slugify(s: string): string {
  return s.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

function parse(formData: FormData): CategoryInput | null {
  const label = String(formData.get("label") ?? "").trim() || "Nova categoria";
  const slug =
    slugify(String(formData.get("slug") ?? "") || String(formData.get("label") ?? "")) ||
    `categoria-${Math.random().toString(36).slice(2, 6)}`;
  const homeRaw = String(formData.get("homeSection") ?? "").trim();
  const homeSection = HOME_SECTION_IDS.includes(homeRaw) ? homeRaw : null;
  return {
    slug,
    label,
    description: String(formData.get("description") ?? "").trim(),
    imageUrl: String(formData.get("imageUrl") ?? "").trim() || null,
    homeSection,
    order: Math.round(Number(formData.get("order") ?? 0)) || 0,
    active: formData.get("active") === "on",
  };
}

export async function createCategoryAction(formData: FormData) {
  await guard();
  const input = parse(formData);
  if (!input) redirect("/admin/categories?err=invalid");
  try {
    await createCategory(input);
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      redirect("/admin/categories?err=slug");
    }
    redirect("/admin/categories?err=save");
  }
  revalidatePath("/admin/categories");
  revalidatePath("/admin/products");
  redirect("/admin/categories?ok=created");
}

export async function updateCategoryAction(id: string, formData: FormData) {
  await guard();
  const input = parse(formData);
  if (!input) redirect("/admin/categories?err=invalid");
  try {
    await updateCategory(id, input);
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      redirect("/admin/categories?err=slug");
    }
    redirect("/admin/categories?err=save");
  }
  revalidatePath("/admin/categories");
  revalidatePath("/admin/products");
  redirect("/admin/categories?ok=saved");
}

export async function deleteCategoryAction(id: string) {
  await guard();
  await deleteCategory(id);
  revalidatePath("/admin/categories");
  revalidatePath("/admin/products");
  redirect("/admin/categories?ok=deleted");
}

export async function syncCategoriesAction() {
  await guard();
  const created = await syncCategoriesFromProducts();
  revalidatePath("/admin/categories");
  redirect(`/admin/categories?ok=synced&n=${created}`);
}
