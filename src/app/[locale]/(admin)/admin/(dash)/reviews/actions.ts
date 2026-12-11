"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { createReview, deleteReview, setReviewActive, updateReview } from "@/lib/reviews";

/** Create a customer review from the admin form. */
export async function createReviewAction(formData: FormData) {
  if (!(await getSession())) redirect("/admin/login");
  const productNames = formData.getAll("productName").map((v) => String(v).trim()).filter(Boolean);
  const author = String(formData.get("author") ?? "").trim();
  const text = String(formData.get("text") ?? "").trim();
  const title = String(formData.get("title") ?? "").trim();
  const imageUrl = String(formData.get("imageUrl") ?? "").trim();
  const rating = Math.round(Number(formData.get("rating")));
  // Nothing is mandatory: blank author → "Cliente", blank stars → 5. Only a
  // completely empty form is ignored.
  if (!productNames.length && !text && !title && !imageUrl) redirect("/admin/reviews");
  await createReview({
    productNames,
    author: author || "Cliente",
    rating: Number.isFinite(rating) && rating > 0 ? rating : 5,
    title,
    text,
    imageUrl,
    active: true,
  });
  revalidatePath("/admin/reviews");
  revalidatePath("/", "layout");
  redirect("/admin/reviews");
}

/** Save the edit form of one review. */
export async function updateReviewAction(id: string, formData: FormData) {
  if (!(await getSession())) redirect("/admin/login");
  const productNames = formData.getAll("productName").map((v) => String(v).trim()).filter(Boolean);
  const author = String(formData.get("author") ?? "").trim();
  const text = String(formData.get("text") ?? "").trim();
  const title = String(formData.get("title") ?? "").trim();
  const imageUrl = String(formData.get("imageUrl") ?? "").trim();
  const rating = Math.round(Number(formData.get("rating")));
  await updateReview(id, {
    productNames,
    author: author || "Cliente",
    rating: Number.isFinite(rating) && rating > 0 ? rating : 5,
    title,
    text,
    imageUrl,
  });
  revalidatePath("/admin/reviews");
  revalidatePath("/", "layout");
  redirect("/admin/reviews");
}

/** Publish / unpublish a review (controls whether it shows on the storefront). */
export async function toggleReviewAction(id: string, active: boolean) {
  if (!(await getSession())) redirect("/admin/login");
  await setReviewActive(id, active);
  revalidatePath("/admin/reviews");
  revalidatePath("/", "layout");
  redirect("/admin/reviews");
}

/** Permanently delete a review. */
export async function deleteReviewAction(id: string) {
  if (!(await getSession())) redirect("/admin/login");
  await deleteReview(id);
  revalidatePath("/admin/reviews");
  revalidatePath("/", "layout");
  redirect("/admin/reviews");
}
