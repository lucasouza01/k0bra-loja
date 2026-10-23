"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import {
  createProduct,
  deleteProduct,
  updateProduct,
  upsertProductBySlug,
  type ProductInput,
} from "@/lib/products";
import { getSession } from "@/lib/auth";
import { parseCsv } from "@/lib/csv";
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
  const saleRaw = String(formData.get("salePriceEur") ?? "").trim();
  const salePriceEur = saleRaw === "" ? null : Math.round(Number(saleRaw));
  const imageUrl = get("imageUrl") || null;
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
  if (salePriceEur !== null && (!Number.isFinite(salePriceEur) || salePriceEur < 0)) {
    return { error: "Sale price must be a positive number (or blank)." };
  }
  if (salePriceEur !== null && salePriceEur >= priceEur) {
    return { error: "Sale price must be lower than the regular price." };
  }
  if (!Number.isFinite(stock) || stock < 0) return { error: "Stock must be zero or more." };
  if (sizes.length === 0) return { error: "Select at least one size." };

  return {
    input: { slug, title, team, description, category, kit, season, priceEur, salePriceEur, imageUrl, stock, isNew, sizes, colorway },
  };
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

// ---- CSV import ----

export type ImportState = { error: string | null; imported: number; errors: string[] };

const PATTERNS = ["plain", "stripes", "hoops", "sash", "halves"];
const KITS = ["home", "away", "third", "retro"];

function rowToInput(cols: Record<string, string>): { input?: ProductInput; error?: string } {
  const slug = (cols.slug ?? "").trim();
  const title = (cols.title ?? "").trim();
  const team = (cols.team ?? "").trim();
  const season = (cols.season ?? "").trim();
  if (!slug || !title || !team || !season) return { error: "missing slug/title/team/season" };

  const priceEur = Math.round(Number(cols.priceEur));
  const stock = Math.round(Number(cols.stock || "0"));
  if (!Number.isFinite(priceEur) || priceEur < 0) return { error: "invalid price" };
  if (!Number.isFinite(stock) || stock < 0) return { error: "invalid stock" };

  const saleRaw = (cols.salePriceEur ?? "").trim();
  let salePriceEur: number | null = saleRaw === "" ? null : Math.round(Number(saleRaw));
  if (salePriceEur !== null && (!Number.isFinite(salePriceEur) || salePriceEur <= 0 || salePriceEur >= priceEur)) {
    salePriceEur = null; // ignore an invalid sale price rather than reject the row
  }

  const sizes = (cols.sizes ?? "").split(/[|;]/).map((s) => s.trim()).filter(Boolean);
  if (sizes.length === 0) return { error: "no sizes" };

  const kit = (KITS.includes(cols.kit?.trim()) ? cols.kit.trim() : "home") as Kit;
  const pattern = (PATTERNS.includes(cols.pattern?.trim()) ? cols.pattern.trim() : "plain") as Pattern;

  return {
    input: {
      slug,
      title,
      team,
      description: (cols.description ?? "").trim(),
      category: ((cols.category ?? "club").trim() || "club") as CategoryId,
      kit,
      season,
      priceEur,
      salePriceEur,
      imageUrl: (cols.imageUrl ?? "").trim() || null,
      stock,
      isNew: /^(true|1|yes|y)$/i.test((cols.isNew ?? "").trim()),
      sizes,
      colorway: {
        primary: (cols.primary ?? "#15402b").trim() || "#15402b",
        secondary: (cols.secondary ?? "#e8c558").trim() || "#e8c558",
        number: (cols.number ?? "10").trim() || "10",
        numberColor: (cols.numberColor ?? "#f6f5f1").trim() || "#f6f5f1",
        pattern,
      },
    },
  };
}

export async function importProductsAction(_prev: ImportState, formData: FormData): Promise<ImportState> {
  await guard();
  const file = formData.get("file");
  const pasted = String(formData.get("csv") ?? "");
  let text = pasted;
  if (file instanceof File && file.size > 0) text = await file.text();
  if (!text.trim()) return { error: "Paste CSV or choose a .csv file to import.", imported: 0, errors: [] };

  const rows = parseCsv(text);
  if (rows.length < 2) return { error: "CSV needs a header row and at least one product.", imported: 0, errors: [] };

  const header = rows[0].map((h) => h.trim());
  const errors: string[] = [];
  let imported = 0;

  for (let r = 1; r < rows.length; r++) {
    const cols: Record<string, string> = {};
    header.forEach((h, i) => (cols[h] = rows[r][i] ?? ""));
    const { input, error } = rowToInput(cols);
    if (error || !input) {
      errors.push(`Row ${r + 1}: ${error ?? "invalid"}`);
      continue;
    }
    try {
      await upsertProductBySlug(input);
      imported++;
    } catch {
      errors.push(`Row ${r + 1} (${input.slug}): could not save`);
    }
  }

  revalidatePath("/admin/products");
  revalidatePath("/admin/inventory");
  return { error: null, imported, errors: errors.slice(0, 20) };
}
