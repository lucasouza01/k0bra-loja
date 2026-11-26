"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import {
  AffiliateError,
  createAffiliate,
  deletePayout,
  recordPayout,
  setAffiliateState,
  updateAffiliateAdmin,
} from "@/lib/affiliates";
import {
  addNote,
  addProspects,
  deleteProspect,
  getProspect,
  logIncoming,
  logOutgoing,
  markDmSent,
  markFollowupSent,
  parseHandles,
  regenerateDrafts,
  saveQueueSettings,
  setStage,
  updateProspectData,
} from "@/lib/prospects";
import { complimentFor, draftLibraryAnswer, draftReply, suggestMemorableCodes, type ReplyDraft } from "@/lib/outreach-ai";
import { REPLY_LOCALES, deleteReply, saveReply, type Answers } from "@/lib/replies";
import { discoverPages, refreshProspect } from "@/lib/discovery";
import { instagramConfigured, lookupProfile } from "@/lib/instagram";

async function guard() {
  if (!(await getSession())) redirect("/admin/login");
}

const BASE = "/admin/affiliates";

/** Memorable, unused code ideas for a handle. */
export async function suggestCodesAction(handle: string, name = "", bio = ""): Promise<string[]> {
  await guard();
  return suggestMemorableCodes(String(handle ?? "").replace(/^@/, ""), String(name ?? ""), String(bio ?? ""));
}

/** Create a partner (20% code + private page) — from the form or a CRM card. */
export async function createAffiliateAction(formData: FormData) {
  await guard();
  const prospectId = String(formData.get("prospectId") ?? "") || null;
  const back = prospectId ? `${BASE}/crm/${prospectId}` : `${BASE}/partners`;
  let id: string;
  try {
    const aff = await createAffiliate({
      handle: String(formData.get("handle") ?? ""),
      name: String(formData.get("name") ?? ""),
      code: String(formData.get("code") ?? ""),
      locale: String(formData.get("locale") ?? "en"),
      prospectId,
    });
    id = aff.id;
  } catch (e) {
    if (e instanceof AffiliateError) redirect(`${back}?error=${e.message}`);
    throw e;
  }
  revalidatePath(BASE, "layout");
  redirect(`${BASE}/partners/${id}?welcome=1`);
}

export async function setAffiliateStateAction(id: string, state: "active" | "paused" | "ended" | "fraud", reason = "") {
  await guard();
  await setAffiliateState(id, { active: state === "active", fraud: state === "fraud", reason: reason || state });
  revalidatePath(BASE, "layout");
}

export async function updateAffiliateAction(id: string, formData: FormData) {
  await guard();
  await updateAffiliateAdmin(id, {
    email: String(formData.get("email") ?? ""),
    name: String(formData.get("name") ?? ""),
    locale: String(formData.get("locale") ?? ""),
  });
  revalidatePath(BASE, "layout");
}

export async function recordPayoutAction(id: string, formData: FormData) {
  await guard();
  try {
    await recordPayout(id, Number(formData.get("amount")), String(formData.get("note") ?? ""));
  } catch (e) {
    if (!(e instanceof AffiliateError)) throw e;
  }
  revalidatePath(BASE, "layout");
}

export async function deletePayoutAction(payoutId: string) {
  await guard();
  await deletePayout(payoutId);
  revalidatePath(BASE, "layout");
}

// ------------------------------------------------------------------ CRM

const num = (v: FormDataEntryValue | null) => {
  const s = String(v ?? "").replace(/[\s,]/g, "").toLowerCase();
  if (!s) return null;
  const m = s.match(/^([\d.]+)(k|m)?$/);
  if (!m) return null;
  const n = Number(m[1]) * (m[2] === "k" ? 1_000 : m[2] === "m" ? 1_000_000 : 1);
  return Number.isFinite(n) ? n : null;
};

/** Paste one or many @handles / profile links. Optional numbers apply to a single page. */
export async function addProspectsAction(formData: FormData) {
  await guard();
  const handles = parseHandles(String(formData.get("handles") ?? ""));
  const single = handles.length === 1;
  const followers = single ? num(formData.get("followers")) : null;
  const engagement = single ? num(formData.get("engagementPct")) : null;
  // With the Meta API set up, read each page's real numbers (first 20).
  const looked = instagramConfigured() ? await Promise.all(handles.slice(0, 20).map((h) => lookupProfile(h))) : [];
  const res = await addProspects(
    handles.map((h, i) => {
      const ig = looked[i] ?? null;
      return {
        handle: h,
        name: ig?.name,
        bio: ig?.bio ?? (single ? String(formData.get("bio") ?? "") : ""),
        followers: ig?.followers ?? (followers != null ? Math.round(followers) : null),
        engagementPct: ig?.engagementPct ?? engagement,
        lastPostAt: ig?.lastPostAt ?? null,
      };
    }),
  );
  revalidatePath(BASE, "layout");
  redirect(`${BASE}?view=${String(formData.get("view") ?? "today")}&added=${res.added}&skipped=${res.skipped}`);
}

export async function updateProspectAction(id: string, formData: FormData) {
  await guard();
  const last = String(formData.get("lastPostAt") ?? "");
  const next = String(formData.get("nextActionAt") ?? "");
  const followers = num(formData.get("followers"));
  await updateProspectData(id, {
    name: String(formData.get("name") ?? "").slice(0, 80),
    bio: String(formData.get("bio") ?? "").slice(0, 500),
    followers: followers != null ? Math.round(followers) : null,
    engagementPct: num(formData.get("engagementPct")),
    lastPostAt: last ? new Date(`${last}T12:00:00Z`) : null,
    nextActionAt: next ? new Date(`${next}T09:00:00Z`) : null,
    lang: String(formData.get("lang") ?? "en"),
    region: String(formData.get("region") ?? "") || null,
    tags: String(formData.get("tags") ?? "")
      .split(",")
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean)
      .slice(0, 12),
  });
  revalidatePath(BASE, "layout");
}

export async function saveDraftsAction(id: string, formData: FormData) {
  await guard();
  await updateProspectData(id, { dmDraft: String(formData.get("dmDraft") ?? ""), followupDraft: String(formData.get("followupDraft") ?? "") });
  revalidatePath(BASE, "layout");
}

/** Rebuild the drafts in the page's language, with a specific opening line when AI is available. */
export async function regenerateDraftsAction(id: string) {
  await guard();
  const p = await getProspect(id);
  if (!p) return;
  const line = await complimentFor(p);
  await regenerateDrafts(id, line);
  revalidatePath(BASE, "layout");
}

export async function setStageAction(id: string, stage: string) {
  await guard();
  await setStage(id, stage);
  revalidatePath(BASE, "layout");
}

export async function markDmSentAction(id: string) {
  await guard();
  await markDmSent(id);
  revalidatePath(BASE, "layout");
}

export async function markFollowupSentAction(id: string) {
  await guard();
  await markFollowupSent(id);
  revalidatePath(BASE, "layout");
}

/** Save the page's message to the timeline and draft our answer. */
export async function logIncomingAction(id: string, text: string): Promise<ReplyDraft | null> {
  await guard();
  const msg = String(text ?? "").trim().slice(0, 4000);
  if (!msg) return null;
  await logIncoming(id, msg);
  const p = await getProspect(id);
  revalidatePath(BASE, "layout");
  return p ? draftReply(p, msg) : null;
}

export async function logOutgoingAction(id: string, text: string) {
  await guard();
  await logOutgoing(id, String(text ?? "").slice(0, 4000));
  revalidatePath(BASE, "layout");
}

export async function addNoteAction(id: string, formData: FormData) {
  await guard();
  await addNote(id, String(formData.get("note") ?? "").slice(0, 4000));
  revalidatePath(BASE, "layout");
}

export async function deleteProspectAction(id: string) {
  await guard();
  await deleteProspect(id);
  revalidatePath(BASE, "layout");
  redirect(`${BASE}?view=list`);
}

export async function queueSettingsAction(formData: FormData) {
  await guard();
  const intent = String(formData.get("intent") ?? "");
  await saveQueueSettings({
    target: intent === "target" ? Number(formData.get("target")) : undefined,
    blocked: intent === "blocked",
    clearBlock: intent === "clear",
  });
  revalidatePath(BASE, "layout");
}

// ------------------------------------------------------------------ Replies

export async function saveReplyAction(id: string | null, formData: FormData) {
  await guard();
  const answers = Object.fromEntries(REPLY_LOCALES.map((l) => [l, String(formData.get(l) ?? "")])) as Answers;
  await saveReply(id, String(formData.get("question") ?? ""), answers);
  revalidatePath(`${BASE}/replies`);
}

export async function deleteReplyAction(id: string) {
  await guard();
  await deleteReply(id);
  revalidatePath(`${BASE}/replies`);
}

export async function draftLibraryAnswerAction(question: string): Promise<ReplyDraft | null> {
  await guard();
  const q = String(question ?? "").trim().slice(0, 2000);
  return q ? draftLibraryAnswer(q) : null;
}

// ------------------------------------------------------------------ discovery agent

/** Ask the agent to find new pages now (takes a minute or two). */
export async function discoverAction(formData: FormData) {
  await guard();
  const want = Math.max(5, Math.min(40, Number(formData.get("want")) || 20));
  const r = await discoverPages(want);
  revalidatePath(BASE, "layout");
  const q = r.ok ? `found=${r.found}&added=${r.added}&skipped=${r.skipped}&verified=${r.verified}` : `discoverError=${encodeURIComponent(r.reason ?? "failed")}`;
  redirect(`${BASE}?view=today&${q}`);
}

export async function refreshProspectAction(id: string) {
  await guard();
  await refreshProspect(id);
  revalidatePath(BASE, "layout");
}
