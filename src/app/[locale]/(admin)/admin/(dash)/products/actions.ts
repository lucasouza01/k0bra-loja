"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import {
  createProduct,
  deleteAllProducts,
  deleteProduct,
  reorderProductImages,
  setAllProductsStatus,
  swapProductImages,
  updateProduct,
  upsertProductBySlug,
  type ProductInput,
} from "@/lib/products";
import { getSession } from "@/lib/auth";
import { parseCsv } from "@/lib/csv";
import { SIZES, PRODUCT_STATUSES, type CategoryId, type Kit, type Pattern, type ProductStatus } from "@/data/catalog";

export type ProductFormState = { error: string | null; saved?: boolean };

async function guard() {
  if (!(await getSession())) redirect("/admin/login");
}

const toSlugSafe = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "produto";

function parse(formData: FormData): { input?: ProductInput; error?: string } {
  const get = (k: string) => String(formData.get(k) ?? "").trim();
  let slug = get("slug");
  let title = get("title");
  let team = get("team");
  const description = get("description");
  const category = get("category") as CategoryId;
  // Extra categories (checkboxes named "categories"); drop the primary to avoid
  // storing it twice, and de-dupe.
  const categories = [...new Set(formData.getAll("categories").map((v) => String(v).trim()).filter(Boolean))].filter(
    (s) => s !== category,
  );
  const kit = (get("kit") || "home") as Kit;
  const season = get("season");
  let priceEur = Math.round(Number(formData.get("priceEur")));
  const saleRaw = String(formData.get("salePriceEur") ?? "").trim();
  const salePriceEur = saleRaw === "" ? null : Math.round(Number(saleRaw));
  const costRaw = String(formData.get("costEur") ?? "").trim();
  const costEur = costRaw === "" ? null : Math.round(Number(costRaw));
  const sku = get("sku") || null;
  const statusRaw = get("status");
  let status = (PRODUCT_STATUSES as string[]).includes(statusRaw) ? (statusRaw as ProductStatus) : "active";
  const collection = get("collection") || null;
  const league = get("league") || null;
  const images = formData.getAll("images").map((v) => String(v).trim()).filter(Boolean);
  const imageUrl = images[0] ?? null; // primary = first gallery image
  const isNew = formData.get("isNew") === "on";
  let sizes = formData.getAll("sizes").map(String);

  // Per-size stock: inputs named stock_<SIZE>. Only count available sizes; the
  // total `stock` is their sum. Falls back to a single `stock` field if none.
  const stockBySize: Record<string, number> = {};
  let perSizeTotal = 0;
  let hasPerSize = false;
  for (const s of SIZES) {
    const raw = formData.get(`stock_${s}`);
    if (raw != null && String(raw).trim() !== "") {
      hasPerSize = true;
      if (sizes.includes(s)) {
        const n = Math.max(0, Math.round(Number(raw)) || 0);
        stockBySize[s] = n;
        perSizeTotal += n;
      }
    }
  }
  let stock = hasPerSize ? perSizeTotal : Math.round(Number(formData.get("stock")));
  const colorway = {
    primary: get("primary"),
    secondary: get("secondary"),
    number: get("number"),
    numberColor: get("numberColor"),
    pattern: get("pattern") as Pattern,
  };

  // Nothing is mandatory (owner, Dec 2026): blanks get sensible defaults.
  // Untitled → saved as a draft, so a half-filled product never shows in the store.
  if (!title && !team) status = "draft";
  if (!title) title = team || "Sem título";
  if (!team) team = title;
  if (!slug) slug = `${toSlugSafe(title)}-${Math.random().toString(36).slice(2, 6)}`;
  if (String(formData.get("priceEur") ?? "").trim() === "" || !Number.isFinite(priceEur) || priceEur < 0) priceEur = 45;
  if (salePriceEur !== null && (!Number.isFinite(salePriceEur) || salePriceEur < 0)) {
    return { error: "Sale price must be a positive number (or blank)." };
  }
  if (salePriceEur !== null && salePriceEur >= priceEur) {
    return { error: "Sale price must be lower than the regular price." };
  }
  if (costEur !== null && (!Number.isFinite(costEur) || costEur < 0)) {
    return { error: "Cost price must be a positive number (or blank)." };
  }
  if (!Number.isFinite(stock) || stock < 0) stock = 0;
  if (sizes.length === 0) sizes = [...SIZES];

  return {
    input: {
      slug, title, team, description, category, categories, kit, season, priceEur, salePriceEur,
      costEur, sku, status, collection, league, imageUrl, images, stock,
      stockBySize: hasPerSize ? stockBySize : null,
      isNew, sizes, colorway,
    },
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
  // Stay on the product page — revalidate so the data is fresh, report success.
  revalidatePath("/admin/products");
  revalidatePath("/admin/inventory");
  revalidatePath(`/admin/products/${id}`);
  return { error: null, saved: true };
}

/**
 * Provisional helper: swap a product's 2nd and 3rd images (0-based indices
 * 1 and 2), then return to the same edit page (keeping the current filter via
 * the "back" field). Used to fix the photo order of imported products.
 */
export async function swapImagesAction(id: string, formData: FormData) {
  await guard();
  await swapProductImages(id, 1, 2);
  const back = String(formData.get("back") ?? `/admin/products/${id}`);
  revalidatePath(`/admin/products/${id}`);
  redirect(back.startsWith("/admin/products/") ? back : `/admin/products/${id}`);
}

/**
 * Provisional helper: reorder a product's first 6 photos to [1,4,2,5,3,6]
 * (0-based [0,3,1,4,2,5]) — 1st and 6th stay, 4th→2nd, 2nd→3rd, 5th→4th,
 * 3rd→5th — then go to the next product (keeping the current filter).
 */
export async function reorderImagesAction(id: string, formData: FormData) {
  await guard();
  await reorderProductImages(id, [0, 3, 1, 4, 2, 5]);
  const back = String(formData.get("back") ?? `/admin/products/${id}`);
  revalidatePath(`/admin/products/${id}`);
  redirect(back.startsWith("/admin/products/") ? back : `/admin/products/${id}`);
}

export async function deleteProductAction(id: string) {
  await guard();
  await deleteProduct(id);
  revalidatePath("/admin/products");
  redirect("/admin/products");
}

export async function publishAllAction() {
  await guard();
  await setAllProductsStatus("active");
  revalidatePath("/admin/products");
  redirect("/admin/products");
}

export async function unpublishAllAction() {
  await guard();
  await setAllProductsStatus("draft");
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
  const team = (cols.team ?? "").trim() || title; // default team to title
  const season = (cols.season ?? "").trim(); // optional
  if (!slug || !title) return { error: "missing slug/title" };

  const priceEur = Math.round(Number(cols.priceEur));
  if (!Number.isFinite(priceEur) || priceEur < 0) return { error: "invalid price" };

  const saleRaw = (cols.salePriceEur ?? "").trim();
  let salePriceEur: number | null = saleRaw === "" ? null : Math.round(Number(saleRaw));
  if (salePriceEur !== null && (!Number.isFinite(salePriceEur) || salePriceEur <= 0 || salePriceEur >= priceEur)) {
    salePriceEur = null; // ignore an invalid sale price rather than reject the row
  }

  const costRaw = (cols.costEur ?? "").trim();
  let costEur: number | null = costRaw === "" ? null : Math.round(Number(costRaw));
  if (costEur !== null && (!Number.isFinite(costEur) || costEur < 0)) costEur = null;

  const statusRaw = (cols.status ?? "").trim().toLowerCase();
  const status = (PRODUCT_STATUSES as string[]).includes(statusRaw) ? (statusRaw as ProductStatus) : "active";

  const imagesList = (cols.images ?? "").split("|").map((s) => s.trim()).filter(Boolean);
  const primaryImage = imagesList[0] ?? ((cols.imageUrl ?? "").trim() || null);
  const allImages = imagesList.length ? imagesList : primaryImage ? [primaryImage] : [];

  const sizes = (cols.sizes ?? "").split(/[|;]/).map((s) => s.trim()).filter(Boolean);
  if (sizes.length === 0) return { error: "no sizes" };

  // Per-size stock: "S:10|M:4". Falls back to the single stock column.
  const stockBySize: Record<string, number> = {};
  let hasPerSize = false;
  for (const part of (cols.stockBySize ?? "").split(/[|;]/)) {
    const [k, v] = part.split(":").map((x) => x.trim());
    if (k && v !== undefined && sizes.includes(k)) {
      const n = Math.max(0, Math.round(Number(v)) || 0);
      stockBySize[k] = n;
      hasPerSize = true;
    }
  }
  const stock = hasPerSize
    ? Object.values(stockBySize).reduce((a, b) => a + b, 0)
    : Math.round(Number(cols.stock || "0"));
  if (!Number.isFinite(stock) || stock < 0) return { error: "invalid stock" };

  const kit = (KITS.includes(cols.kit?.trim()) ? cols.kit.trim() : "home") as Kit;
  const pattern = (PATTERNS.includes(cols.pattern?.trim()) ? cols.pattern.trim() : "plain") as Pattern;

  return {
    input: {
      slug,
      title,
      team,
      description: (cols.description ?? "").trim(),
      category: ((cols.category ?? "club").trim() || "club") as CategoryId,
      categories: (cols.categories ?? "").split(/[|;]/).map((s) => s.trim()).filter(Boolean),
      kit,
      season,
      priceEur,
      salePriceEur,
      costEur,
      sku: (cols.sku ?? "").trim() || null,
      status,
      collection: (cols.collection ?? "").trim() || null,
      league: (cols.league ?? "").trim() || null,
      imageUrl: primaryImage,
      images: allImages,
      stock,
      stockBySize: hasPerSize ? stockBySize : null,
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

const DEFAULT_COLORWAY = {
  primary: "#141414",
  secondary: "#f6f5f1",
  number: "10",
  numberColor: "#f6f5f1",
  pattern: "plain" as Pattern,
};

/** Strip HTML tags + decode the few common entities (for Shopify Body (HTML)). */
function stripHtml(html: string): string {
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

/** A Shopify product export: one row per variant/image, grouped by Handle. */
function isShopifyCsv(header: string[]): boolean {
  return header.includes("Handle") && (header.includes("Variant Price") || header.includes("Title"));
}

type ParsedEntry = { input?: ProductInput; error?: string; label: string };

/** Convert a Shopify product CSV into our ProductInput list (one per Handle). */
function parseShopifyProducts(rows: string[][]): ParsedEntry[] {
  const header = rows[0].map((h) => h.trim());
  const idx = (name: string) => header.indexOf(name);
  const g = (row: string[], name: string) => {
    const i = idx(name);
    return i >= 0 ? (row[i] ?? "").trim() : "";
  };

  // Group rows by Handle, preserving order.
  const order: string[] = [];
  const groups = new Map<string, string[][]>();
  for (let r = 1; r < rows.length; r++) {
    const h = g(rows[r], "Handle");
    if (!h) continue;
    if (!groups.has(h)) {
      groups.set(h, []);
      order.push(h);
    }
    groups.get(h)!.push(rows[r]);
  }

  const out: ParsedEntry[] = [];
  for (const handle of order) {
    const grp = groups.get(handle)!;
    const titleRow = grp.find((row) => g(row, "Title")) ?? grp[0];
    const title = g(titleRow, "Title") || handle;

    // Which option (1/2/3) is the size?
    let sizeValueCol: string | null = null;
    for (const o of ["Option1", "Option2", "Option3"]) {
      const nm = grp.map((row) => g(row, `${o} Name`)).find(Boolean);
      if (nm && /size|tamanho|talla|taille/i.test(nm)) {
        sizeValueCol = `${o} Value`;
        break;
      }
    }

    const stockBySize: Record<string, number> = {};
    const sizesOrder: string[] = [];
    let price = 0;
    let compareAt = 0;
    let sku: string | null = null;

    for (const row of grp) {
      const vp = Number(g(row, "Variant Price"));
      if (Number.isFinite(vp) && vp > 0 && price === 0) {
        price = vp;
        compareAt = Number(g(row, "Variant Compare At Price")) || 0;
        sku = g(row, "Variant SKU") || null;
      }
      if (sizeValueCol) {
        const sz = g(row, sizeValueCol);
        if (sz) {
          const qty = Math.max(0, Math.round(Number(g(row, "Variant Inventory Qty")) || 0));
          if (!(sz in stockBySize)) sizesOrder.push(sz);
          stockBySize[sz] = qty;
        }
      }
    }

    // Images across all rows, ordered by Image Position.
    const imgs = grp
      .map((row) => ({ src: g(row, "Image Src"), pos: Number(g(row, "Image Position")) || 0 }))
      .filter((x) => x.src);
    imgs.sort((a, b) => a.pos - b.pos);
    const images = [...new Set(imgs.map((x) => x.src))];

    if (!price || price <= 0) {
      out.push({ error: "no variant price", label: handle });
      continue;
    }

    // Shopify Compare At Price is the original; Price is the (lower) sale price.
    const priceEur = compareAt > price ? Math.round(compareAt) : Math.round(price);
    const salePriceEur = compareAt > price ? Math.round(price) : null;

    const hasPerSize = sizesOrder.length > 0;
    const sizes = hasPerSize ? sizesOrder : ["S", "M", "L", "XL", "2XL"];
    const total = hasPerSize ? Object.values(stockBySize).reduce((a, b) => a + b, 0) : 0;

    const statusRaw = g(titleRow, "Status").toLowerCase();
    const published = g(titleRow, "Published").toUpperCase();
    const status: ProductStatus = (PRODUCT_STATUSES as string[]).includes(statusRaw)
      ? (statusRaw as ProductStatus)
      : published === "FALSE"
        ? "draft"
        : "active";

    const typeRaw = (g(titleRow, "Type") || g(titleRow, "Product Category")).toLowerCase();
    const category = (["club", "national", "retro"].includes(typeRaw) ? typeRaw : "club") as CategoryId;

    out.push({
      label: handle,
      input: {
        slug: handle,
        title,
        team: title,
        description: stripHtml(grp.map((row) => g(row, "Body (HTML)")).find(Boolean) ?? "").slice(0, 2000),
        category,
        kit: "home",
        season: "",
        priceEur,
        salePriceEur,
        costEur: null,
        sku,
        status,
        imageUrl: images[0] ?? null,
        images,
        stock: total,
        stockBySize: hasPerSize ? stockBySize : null,
        isNew: false,
        sizes,
        colorway: DEFAULT_COLORWAY,
      },
    });
  }
  return out;
}

export async function importProductsAction(_prev: ImportState, formData: FormData): Promise<ImportState> {
  await guard();
  const file = formData.get("file");
  const pasted = String(formData.get("csv") ?? "");
  let text = pasted;
  if (file instanceof File && file.size > 0) text = await file.text();
  if (!text.trim()) return { error: "Paste CSV or choose a .csv file to import.", imported: 0, errors: [] };

  const replace = formData.get("replace") === "on";

  const rows = parseCsv(text);
  if (rows.length < 2) return { error: "CSV needs a header row and at least one product.", imported: 0, errors: [] };

  const header = rows[0].map((h) => h.trim());

  // Build the list of products to import — from a Shopify export or our own CSV.
  let entries: ParsedEntry[];
  if (isShopifyCsv(header)) {
    entries = parseShopifyProducts(rows);
  } else {
    entries = [];
    for (let r = 1; r < rows.length; r++) {
      const cols: Record<string, string> = {};
      header.forEach((h, i) => (cols[h] = rows[r][i] ?? ""));
      const { input, error } = rowToInput(cols);
      entries.push({ input, error, label: `Row ${r + 1}` });
    }
  }

  // "Replace catalog": wipe existing products first — but only if the file
  // actually has at least one valid product, so a bad file never empties the store.
  const hasValid = entries.some((e) => e.input && !e.error);
  if (replace && hasValid) await deleteAllProducts();

  const errors: string[] = [];
  let imported = 0;
  for (const { input, error, label } of entries) {
    if (error || !input) {
      errors.push(`${label}: ${error ?? "invalid"}`);
      continue;
    }
    try {
      await upsertProductBySlug(input);
      imported++;
    } catch {
      errors.push(`${label} (${input.slug}): could not save`);
    }
  }

  revalidatePath("/admin/products");
  revalidatePath("/admin/inventory");
  return { error: null, imported, errors: errors.slice(0, 20) };
}
