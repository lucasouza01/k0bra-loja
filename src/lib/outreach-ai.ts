import "server-only";
import type { Prospect, ProspectEvent } from "@prisma/client";
import { askJson } from "./claude";
import { answersOf, listReplies, type Answers } from "./replies";
import { detectLang } from "./prospects";
import { codeAvailable, suggestCodes } from "./affiliates";
import { AFFILIATE, normCode } from "@/data/affiliate";

/*
 * The outreach agent's writing helpers. Each one uses Claude when a key is set
 * and otherwise falls back to the saved-answer library / simple rules, so the
 * CRM always works. Nothing here sends a message: the owner copies and sends.
 */

const RULES = `K0bra is a football-shirt store. Partnership offer for football-edit Instagram pages:
- followers get ${AFFILIATE.discountPct}% off with the page's own code; the page earns €${AFFILIATE.commissionEur} per paid order with the code
- a sale is confirmed ${AFFILIATE.holdDays} days after payment; cancelled/refunded orders earn nothing; own purchases earn nothing
- payouts on day ${AFFILIATE.payoutDay} of each month once the balance reaches €${AFFILIATE.minPayoutEur}; payment details are added later on their private page
- no face or videos needed: code in bio, end of captions, stories with the link
- no contract, no minimum posts, no free shirts
- NEVER say or imply the shirts are official, licensed, original or authentic; never promise delivery times, stock or earnings.`;

export type SuggestedStage = "negotiating" | "accepted" | "declined" | "paused" | "none";

export type ReplyDraft = { lang: "en" | "pt" | "es" | "fr"; reply: string; stage: SuggestedStage; why: string };

const LANGS = ["en", "pt", "es", "fr"] as const;

function timelineText(events: ProspectEvent[]): string {
  return [...events]
    .reverse()
    .filter((e) => ["dm_sent", "followup_sent", "reply_in", "reply_out"].includes(e.kind))
    .slice(-12)
    .map((e) => `${e.kind === "reply_in" ? "THEM" : "US"}: ${e.text}`)
    .join("\n\n");
}

// ---------------------------------------------------------------- fallback

const YES = /\b(sim|bora|claro|aceito|topo|yes|yeah|sure|ok|okay|deal|let'?s go|interested|interesad[oa]|vale|dale|oui|d'accord|ça marche|intéressé)\b/i;
const NO = /\b(não|nao|no thanks|not interested|no gracias|no me interesa|non merci|pas intéressé|nope)\b/i;

const STOP = new Set(["como", "para", "with", "that", "this", "your", "have", "what", "when", "voce", "isso", "esse", "pour", "avec", "comment", "quanto", "cuanto", "combien", "tenho", "tengo", "posso", "puedo", "sobre", "there", "about", "aqui", "also"]);

/** Accent-free 5-letter stems, so "pagamento" ~ "pagamos", "receber" ~ "recebes". */
function tokens(s: string) {
  return new Set(
    s
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length > 3 && !STOP.has(w))
      .map((w) => w.slice(0, 5)),
  );
}

function fallbackDraft(incoming: string, lang: ReplyDraft["lang"], library: { question: string; answers: Answers }[]): ReplyDraft {
  const words = tokens(incoming);
  const scored = library
    .map((item) => {
      const pool = tokens(`${item.question} ${Object.values(item.answers).join(" ")}`);
      let score = 0;
      for (const w of words) if (pool.has(w)) score++;
      return { score, item };
    })
    .sort((a, b) => b.score - a.score);
  const [best, second] = scored;
  const confident = best && (best.score >= 2 || (best.score === 1 && (!second || second.score === 0)));
  const stage: SuggestedStage = NO.test(incoming) ? "declined" : YES.test(incoming) ? "negotiating" : "none";
  return {
    lang,
    reply: confident ? best.item.answers[lang] : "",
    stage,
    why: confident ? `closest saved answer: "${best.item.question}"` : "no close saved answer",
  };
}

/**
 * Draft our answer to the page's latest message and suggest the next stage.
 * The owner reviews/edits before sending, and confirms any stage change.
 */
export async function draftReply(p: Prospect & { events: ProspectEvent[] }, incoming: string): Promise<ReplyDraft> {
  const library = (await listReplies()).map((r) => ({ question: r.question, answers: answersOf(r) }));
  // The language they actually wrote in wins over the page's stored guess.
  const said = detectLang(incoming);
  const guessLang: ReplyDraft["lang"] = said !== "en" ? said : (LANGS as readonly string[]).includes(p.lang) ? (p.lang as ReplyDraft["lang"]) : "en";

  const ai = await askJson<ReplyDraft>({
    system:
      "You help a small football-shirt store answer Instagram DMs from edit pages it invited to a revshare partnership. " +
      "Write the reply the owner will paste into Instagram: short (1–4 sentences), friendly, casual, in the same language as the page's message " +
      "(European Portuguese for pt). Only state facts from the programme rules or the saved answers; if you don't know, say you'll check. " +
      `Programme rules:\n${RULES}`,
    prompt:
      `Page: @${p.handle}${p.name ? ` (${p.name})` : ""}. Current stage: ${p.stage}.\n\n` +
      `Saved answers (use their facts and tone):\n${library.map((l) => `Q: ${l.question}\nA: ${l.answers.en}`).join("\n\n")}\n\n` +
      `Conversation so far:\n${timelineText(p.events) || "(none)"}\n\nTheir latest message:\n${incoming}\n\n` +
      'Return the reply, its language, and the stage you suggest next: "accepted" if they clearly agreed to join, "negotiating" if interested/asking questions, ' +
      '"declined" if they said no, "paused" if they asked to talk later, "none" if unclear. "why" is one short line.',
    schema: {
      type: "object",
      additionalProperties: false,
      required: ["lang", "reply", "stage", "why"],
      properties: {
        lang: { type: "string", enum: [...LANGS] },
        reply: { type: "string" },
        stage: { type: "string", enum: ["negotiating", "accepted", "declined", "paused", "none"] },
        why: { type: "string" },
      },
    },
  });
  if (ai && ai.reply?.trim()) return { ...ai, reply: ai.reply.trim() };
  return fallbackDraft(incoming, guessLang, library);
}

/** Answer a question typed in the Replies tab (no specific page). */
export async function draftLibraryAnswer(question: string): Promise<ReplyDraft> {
  const library = (await listReplies()).map((r) => ({ question: r.question, answers: answersOf(r) }));
  const lang = detectLang(question);
  const ai = await askJson<ReplyDraft>({
    system:
      "You answer questions from football-edit Instagram pages about a store's revshare partnership. Short (1–4 sentences), friendly, " +
      `in the language of the question (European Portuguese for pt). Only use these facts:\n${RULES}`,
    prompt:
      `Saved answers:\n${library.map((l) => `Q: ${l.question}\nA: ${l.answers.en}`).join("\n\n")}\n\nQuestion received:\n${question}\n\n` +
      'Return the reply and its language. Set stage to "none" and why to one short line.',
    schema: {
      type: "object",
      additionalProperties: false,
      required: ["lang", "reply", "stage", "why"],
      properties: {
        lang: { type: "string", enum: [...LANGS] },
        reply: { type: "string" },
        stage: { type: "string", enum: ["none"] },
        why: { type: "string" },
      },
    },
  });
  if (ai && ai.reply?.trim()) return { ...ai, reply: ai.reply.trim(), stage: "none" };
  return { ...fallbackDraft(question, lang, library), stage: "none" };
}

/**
 * Memorable code ideas: Claude proposes short, catchy, on-theme codes tied to
 * the page's name; they're checked for availability and topped up with the
 * deterministic ideas.
 */
export async function suggestMemorableCodes(handle: string, name = "", bio = ""): Promise<string[]> {
  const ai = await askJson<{ codes: string[] }>({
    system:
      "You create discount codes for football-edit Instagram pages. Their handles are often random letters, hard to remember. " +
      "Make codes a fan hears once and remembers: 5–10 uppercase letters A–Z only (no digits), pronounceable, clearly linked to the page " +
      "(a readable part of its name or theme) and football-flavoured when it fits. Avoid real club, player, league or brand names.",
    prompt: `Handle: @${handle}\nName: ${name || "-"}\nBio: ${bio || "-"}\nGive 6 options.`,
    schema: {
      type: "object",
      additionalProperties: false,
      required: ["codes"],
      properties: { codes: { type: "array", items: { type: "string" } } },
    },
  });
  const out: string[] = [];
  for (const c of (ai?.codes ?? []).map((x) => normCode(x).replace(/[^A-Z]/g, ""))) {
    if (c.length >= 5 && c.length <= 10 && !out.includes(c) && (await codeAvailable(c))) out.push(c);
    if (out.length >= 3) break;
  }
  if (out.length < 3) for (const c of await suggestCodes(handle, name, 3)) if (!out.includes(c) && out.length < 3) out.push(c);
  return out;
}

/** A one-line, specific compliment for the first DM (from bio/recent captions). */
export async function complimentFor(p: { handle: string; name: string; bio: string; lang: string }, captions: string[] = []): Promise<string | null> {
  const ai = await askJson<{ line: string }>({
    system:
      "Write ONE short, genuine-sounding compliment (max 15 words) a small football-shirt store would open an Instagram DM with, " +
      "addressed to a football-edit page. Be specific to what the page posts if the details allow; never invent facts; no hashtags; at most one emoji. " +
      "Language: " + (({ pt: "European Portuguese", es: "Spanish", fr: "French" } as Record<string, string>)[p.lang] ?? "English") + ".",
    prompt: `Handle: @${p.handle}\nName: ${p.name || "-"}\nBio: ${p.bio || "-"}\nRecent captions:\n${captions.slice(0, 6).join("\n---\n") || "-"}`,
    schema: { type: "object", additionalProperties: false, required: ["line"], properties: { line: { type: "string" } } },
  });
  return ai?.line?.trim() || null;
}
