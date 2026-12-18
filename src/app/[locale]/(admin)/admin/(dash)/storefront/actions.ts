"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { setSettings } from "@/lib/settings";
import { getSession } from "@/lib/auth";
import { COVER_COLLECTIONS, coverSettingKey, rankedCollections, type CoverKey } from "@/lib/collection-covers";

export async function updateMediaAction(formData: FormData) {
  if (!(await getSession())) redirect("/admin/login");
  const heroImageUrl = String(formData.get("heroImageUrl") ?? "").trim();
  const heroImageMobileUrl = String(formData.get("heroImageMobileUrl") ?? "").trim();
  const heroBadge = String(formData.get("heroBadge") ?? "").trim().slice(0, 40);
  await setSettings({ heroImageUrl, heroImageMobileUrl, heroBadge });
  revalidatePath("/admin/storefront");
  redirect("/admin/storefront?ok=media");
}

export async function updateHomeMediaAction(formData: FormData) {
  if (!(await getSession())) redirect("/admin/login");
  const str = (k: string, max = 2000) => String(formData.get(k) ?? "").trim().slice(0, max);
  await setSettings({
    // Portrait feature block (after the first rail).
    featureImageUrl: str("featureImageUrl"),
    featureTitle: str("featureTitle", 80),
    featureText: str("featureText", 240),
    // Our Story overlapping collage.
    ourStoryImageUrl: str("ourStoryImageUrl"),
    ourStoryImage2Url: str("ourStoryImage2Url"),
    // Footer spinning-logo GIF.
    footerLogoGifUrl: str("footerLogoGifUrl"),
    // All-jerseys funnel tiles (Clubs / Nations).
    browseClubsImageUrl: str("browseClubsImageUrl"),
    browseNationsImageUrl: str("browseNationsImageUrl"),
    // (Shop-by-collection covers moved to updateCollectionCoverAction.)
  });
  revalidatePath("/admin/storefront");
  revalidatePath("/", "layout");
  redirect("/admin/storefront?ok=homemedia");
}

export async function updatePromoAction(formData: FormData) {
  if (!(await getSession())) redirect("/admin/login");
  // Welcome-offer popup. Leaving the title empty disables the popup entirely.
  const promoPopupTitle = String(formData.get("promoPopupTitle") ?? "").trim().slice(0, 60);
  const promoPopupText = String(formData.get("promoPopupText") ?? "").trim().slice(0, 200);
  const promoPopupCode = String(formData.get("promoPopupCode") ?? "").trim().slice(0, 40).toUpperCase();
  const promoPopupImageUrl = String(formData.get("promoPopupImageUrl") ?? "").trim();
  await setSettings({ promoPopupTitle, promoPopupText, promoPopupCode, promoPopupImageUrl });
  revalidatePath("/admin/storefront");
  revalidatePath("/", "layout");
  redirect("/admin/storefront?ok=promo");
}

export async function updateScratchAction(formData: FormData) {
  if (!(await getSession())) redirect("/admin/login");
  // Scratch-card popup: on/off, the code it reveals, optional banner image.
  const scratchEnabled = formData.get("scratchEnabled") === "on" ? "on" : "off";
  const scratchCode = String(formData.get("scratchCode") ?? "").trim().slice(0, 40).toUpperCase();
  const scratchImageUrl = String(formData.get("scratchImageUrl") ?? "").trim();
  await setSettings({ scratchEnabled, scratchCode, scratchImageUrl });
  revalidatePath("/admin/storefront");
  revalidatePath("/", "layout");
  redirect("/admin/storefront?ok=scratch");
}

export async function updatePriceDisplayAction(formData: FormData) {
  if (!(await getSession())) redirect("/admin/login");
  // Compare-at price / SALE marks on the storefront (display only — no price changes).
  const showSaleMarks = formData.get("showSaleMarks") === "on" ? "on" : "off";
  await setSettings({ showSaleMarks });
  revalidatePath("/admin/storefront");
  revalidatePath("/", "layout");
  redirect("/admin/storefront?ok=prices");
}

export async function updateBundleAction(formData: FormData) {
  if (!(await getSession())) redirect("/admin/login");
  // Automatic 3-for-€120 bundle in the bag/checkout (re-validated in placeOrder).
  await setSettings({ bundle3for120: formData.get("bundle3for120") === "on" ? "on" : "off" });
  revalidatePath("/admin/storefront");
  revalidatePath("/", "layout");
  redirect("/admin/storefront?ok=bundle");
}

/** Admin → Storefront → "Capas das coleções": one collection's cover. */
export async function updateCollectionCoverAction(formData: FormData) {
  if (!(await getSession())) redirect("/admin/login");
  const key = String(formData.get("key") ?? "") as CoverKey;
  if (!COVER_COLLECTIONS.some((c) => c.key === key)) redirect("/admin/storefront");
  const choice = String(formData.get("choice") ?? "auto");
  const custom = String(formData.get("customUrl") ?? "").trim().slice(0, 2000);
  const before = String(formData.get("customBefore") ?? "").trim();
  const other = String(formData.get("other") ?? "").trim().toLowerCase();

  let value = ""; // automatic
  if (other) {
    // "Outra camisola": typed / picked from the list by title (or slug).
    const list = (await rankedCollections())[key];
    const p = list.find((x) => x.title.toLowerCase() === other || x.slug === other) ?? list.find((x) => x.title.toLowerCase().includes(other));
    if (p) value = `p:${p.slug}`;
  } else if (choice.startsWith("p:")) value = choice.slice(0, 200);
  // A newly uploaded / pasted photo wins even if "Outra foto" wasn't ticked.
  else if (custom && (choice === "custom" || custom !== before)) value = `img:${custom}`;

  await setSettings({ [coverSettingKey(key)]: value });
  revalidatePath("/admin/storefront");
  revalidatePath("/", "layout");
  redirect(`/admin/storefront?ok=cover#capa-${key}`);
}
