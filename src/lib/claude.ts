import "server-only";
import Anthropic from "@anthropic-ai/sdk";

/*
 * Thin Claude helper for the admin's outreach agent. Every caller has a
 * deterministic fallback, so a missing key or a failed call never breaks a
 * page — it just returns null.
 */

export const AI_MODEL = "claude-opus-5-5";

export function aiConfigured(): boolean {
  return !!process.env.ANTHROPIC_API_KEY;
}

let client: Anthropic | null = null;
function getClient(): Anthropic {
  if (!client) client = new Anthropic();
  return client;
}

/** Collect the text blocks of a response. */
function textOf(content: Anthropic.Beta.BetaContentBlock[]): string {
  return content
    .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text")
    .map((b) => b.text)
    .join("\n");
}

/** Parse the last JSON object in a text (models sometimes add a sentence). */
export function extractJson<T>(text: string): T | null {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    return JSON.parse(text.slice(start, end + 1)) as T;
  } catch {
    return null;
  }
}

/**
 * One structured call: the reply is constrained to `schema` (JSON Schema with
 * additionalProperties:false). Returns null without a key, on refusal or error.
 */
export async function askJson<T>(opts: {
  system: string;
  prompt: string;
  schema: Record<string, unknown>;
  effort?: "low" | "medium" | "high";
  maxTokens?: number;
}): Promise<T | null> {
  if (!aiConfigured()) return null;
  try {
    const res = await getClient().beta.messages.create({
      model: AI_MODEL,
      max_tokens: opts.maxTokens ?? 4000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: opts.system,
      output_config: { effort: opts.effort ?? "low", format: { type: "json_schema", schema: opts.schema } },
      messages: [{ role: "user", content: opts.prompt }],
    });
    if (res.stop_reason === "refusal" || res.stop_reason === "max_tokens") return null;
    return extractJson<T>(textOf(res.content));
  } catch (e) {
    console.error("[claude] askJson failed:", e instanceof Error ? e.message : e);
    return null;
  }
}

/**
 * A call that may use server-side web search. Resumes `pause_turn` a few times
 * and returns the final text (the caller parses JSON from it). Null on failure.
 */
export async function askWithWebSearch(opts: {
  system: string;
  prompt: string;
  maxSearches?: number;
  effort?: "low" | "medium" | "high";
}): Promise<string | null> {
  if (!aiConfigured()) return null;
  try {
    const messages: Anthropic.Beta.BetaMessageParam[] = [{ role: "user", content: opts.prompt }];
    for (let turn = 0; turn < 4; turn++) {
      const stream = getClient().beta.messages.stream({
        model: AI_MODEL,
        max_tokens: 32000,
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        system: opts.system,
        output_config: { effort: opts.effort ?? "medium" },
        tools: [{ type: "web_search_20260209", name: "web_search", max_uses: opts.maxSearches ?? 8 }],
        messages,
      });
      const res = await stream.finalMessage();
      if (res.stop_reason === "pause_turn") {
        messages.push({ role: "assistant", content: res.content });
        continue;
      }
      if (res.stop_reason === "refusal") return null;
      return textOf(res.content);
    }
    return null;
  } catch (e) {
    console.error("[claude] web search failed:", e instanceof Error ? e.message : e);
    return null;
  }
}
