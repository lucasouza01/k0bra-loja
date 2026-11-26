import Link from "next/link";
import { notFound } from "next/navigation";
import { PROSPECT_STAGES, getProspect, stageLabel } from "@/lib/prospects";
import { prisma } from "@/lib/prisma";
import { aiConfigured } from "@/lib/claude";
import { instagramConfigured } from "@/lib/instagram";
import { cn } from "@/lib/cn";
import { Panel } from "../../../_components/ui";
import { CodePicker } from "../../_components/CodePicker";
import { ConversationBox } from "../../_components/ConversationBox";
import { DmButton } from "../../_components/DmButton";
import {
  addNoteAction,
  createAffiliateAction,
  deleteProspectAction,
  markDmSentAction,
  markFollowupSentAction,
  refreshProspectAction,
  regenerateDraftsAction,
  saveDraftsAction,
  setStageAction,
  updateProspectAction,
} from "../../actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin — Affiliates · Page" };

const input =
  "h-9 w-full rounded-md border border-line bg-paper px-2 text-sm text-ink focus:border-[var(--accent)] focus:bg-card focus:outline-none";
const area = "w-full rounded-md border border-line bg-paper p-2.5 text-sm text-ink focus:border-[var(--accent)] focus:bg-card focus:outline-none";
const label = "font-mono text-[10px] uppercase tracking-[0.12em] text-faint";
const btn = "h-8 rounded-md border border-line px-3 text-[12px] text-ink hover:bg-cloud";

const KIND: Record<string, string> = {
  dm_sent: "DM sent",
  followup_sent: "Follow-up sent",
  reply_in: "They wrote",
  reply_out: "We answered",
  note: "Note",
  stage: "Stage",
};

const ERRORS: Record<string, string> = {
  CODE_TAKEN: "That code is already used by another discount.",
  CODE_LENGTH: "Codes need 4–16 letters or numbers.",
};

export default async function ProspectPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { id } = await params;
  const { error } = await searchParams;
  const p = await getProspect(id);
  if (!p) notFound();
  const affiliate = p.affiliateId ? await prisma.affiliate.findUnique({ where: { id: p.affiliateId } }) : null;
  const day = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : "");

  return (
    <>
      <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link href="/admin/affiliates?view=board" className="text-[12px] text-mute hover:text-ink">← CRM</Link>
          <h2 className="mt-1 text-xl font-semibold text-ink">
            @{p.handle}
            {p.score != null && <span className="ml-3 rounded-full bg-cloud px-2.5 py-0.5 font-mono text-sm text-ink">{p.score}</span>}
          </h2>
          <p className="mt-1 text-[13px] text-mute">
            {p.scoreNote || "—"} ·{" "}
            <a href={`https://instagram.com/${p.handle}`} target="_blank" rel="noreferrer" className="underline">profile</a>
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {PROSPECT_STAGES.filter((s) => s.key !== "affiliate").map((s) => (
            <form key={s.key} action={setStageAction.bind(null, p.id, s.key)}>
              <button
                className={cn(
                  "rounded-full border px-2.5 py-1 text-[11px]",
                  p.stage === s.key ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[color:var(--accent)]" : "border-line text-mute hover:text-ink",
                )}
              >
                {s.label}
              </button>
            </form>
          ))}
          {p.stage === "affiliate" && (
            <span className="rounded-full border border-[var(--accent)] bg-[var(--accent-soft)] px-2.5 py-1 text-[11px] text-[color:var(--accent)]">Partner</span>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_360px] [&>*]:min-w-0">
        <div className="flex min-w-0 flex-col gap-5">
          <Panel
            title="Messages to send"
            right={
              <form action={regenerateDraftsAction.bind(null, p.id)}>
                <button className="text-[12px] text-mute hover:text-ink">{aiConfigured() ? "Rewrite with a personal opening" : "Rebuild in page language"}</button>
              </form>
            }
          >
            <form action={saveDraftsAction.bind(null, p.id)} className="flex flex-col gap-3">
              <label className="flex flex-col gap-1.5">
                <span className={label}>First DM · {p.lang.toUpperCase()}</span>
                <textarea name="dmDraft" rows={7} defaultValue={p.dmDraft} className={area} />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className={label}>Follow-up (once, 5 days later)</span>
                <textarea name="followupDraft" rows={3} defaultValue={p.followupDraft} className={area} />
              </label>
              <button className={`${btn} self-start`}>Save drafts</button>
            </form>
            <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-4">
              <DmButton handle={p.handle} text={p.dmDraft} label="Copy DM & open" />
              <form action={markDmSentAction.bind(null, p.id)}><button className={btn}>Mark DM sent</button></form>
              <DmButton handle={p.handle} text={p.followupDraft} label="Copy follow-up & open" className="bg-ink" />
              <form action={markFollowupSentAction.bind(null, p.id)}><button className={btn}>Mark follow-up sent</button></form>
            </div>
          </Panel>

          <Panel title="Conversation">
            <ConversationBox id={p.id} handle={p.handle} />
          </Panel>

          <Panel title="Timeline">
            <form action={addNoteAction.bind(null, p.id)} className="mb-4 flex gap-2">
              <input name="note" placeholder="Add a note…" className={input} />
              <button className={btn}>Add</button>
            </form>
            <ol className="flex flex-col gap-3">
              {p.events.map((e) => (
                <li
                  key={e.id}
                  className={cn(
                    "rounded-lg border p-3 text-[13px]",
                    e.kind === "reply_in" ? "border-[var(--accent)] bg-[var(--accent-soft)]/40" : "border-line",
                  )}
                >
                  <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-faint">
                    {KIND[e.kind] ?? e.kind} · {e.createdAt.toISOString().slice(0, 16).replace("T", " ")}
                  </p>
                  {e.text && <p className="mt-1 whitespace-pre-line text-ink">{e.text}</p>}
                </li>
              ))}
            </ol>
          </Panel>
        </div>

        <div className="flex flex-col gap-5">
          <div id="partner">
            <Panel title={affiliate ? "Partner" : "They accepted? Create the partner"}>
              {affiliate ? (
                <p className="text-sm text-ink">
                  Code <span className="font-mono font-semibold">{affiliate.code}</span> ·{" "}
                  <Link href={`/admin/affiliates/partners/${affiliate.id}`} className="underline">open partner, welcome message & stats</Link>
                </p>
              ) : (
                <form action={createAffiliateAction} className="flex flex-col gap-3">
                  <input type="hidden" name="prospectId" value={p.id} />
                  <input type="hidden" name="handle" value={p.handle} />
                  <input type="hidden" name="name" value={p.name} />
                  <input type="hidden" name="locale" value={p.lang} />
                  <div className="flex flex-col gap-1.5">
                    <span className={label}>Code — pick one easy to remember</span>
                    <CodePicker initialHandle={p.handle} initialName={p.name} initialBio={p.bio} />
                  </div>
                  {error && <p className="text-[12px] text-[#b42318]">{ERRORS[error] ?? "Could not create the partner."}</p>}
                  <button className="h-9 rounded-md bg-ink px-4 text-sm text-on-ink hover:bg-ink-2">Create code, link & page</button>
                </form>
              )}
            </Panel>
          </div>

          <Panel
            title="Page details"
            right={
              instagramConfigured() ? (
                <form action={refreshProspectAction.bind(null, p.id)}>
                  <button className="text-[12px] text-mute hover:text-ink">Refresh from Instagram</button>
                </form>
              ) : undefined
            }
          >
            <form action={updateProspectAction.bind(null, p.id)} className="flex flex-col gap-3">
              <div className="grid grid-cols-2 gap-2">
                <label className="flex flex-col gap-1">
                  <span className={label}>Followers</span>
                  <input name="followers" defaultValue={p.followers ?? ""} className={input} />
                </label>
                <label className="flex flex-col gap-1">
                  <span className={label}>Engagement %</span>
                  <input name="engagementPct" defaultValue={p.engagementPct ?? ""} className={input} />
                </label>
                <label className="flex flex-col gap-1">
                  <span className={label}>Last post</span>
                  <input name="lastPostAt" type="date" defaultValue={day(p.lastPostAt)} className={input} />
                </label>
                <label className="flex flex-col gap-1">
                  <span className={label}>Language</span>
                  <select name="lang" defaultValue={p.lang} className={input}>
                    <option value="en">EN</option>
                    <option value="pt">PT</option>
                    <option value="es">ES</option>
                    <option value="fr">FR</option>
                  </select>
                </label>
                <label className="flex flex-col gap-1">
                  <span className={label}>Audience</span>
                  <select name="region" defaultValue={p.region ?? ""} className={input}>
                    <option value="">Unknown / Europe</option>
                    <option value="europe">Europe</option>
                    <option value="americas">Americas</option>
                    <option value="other">Other</option>
                  </select>
                </label>
                <label className="flex flex-col gap-1">
                  <span className={label}>Next action</span>
                  <input name="nextActionAt" type="date" defaultValue={day(p.nextActionAt)} className={input} />
                </label>
              </div>
              <label className="flex flex-col gap-1">
                <span className={label}>Name</span>
                <input name="name" defaultValue={p.name} className={input} />
              </label>
              <label className="flex flex-col gap-1">
                <span className={label}>Bio</span>
                <textarea name="bio" rows={3} defaultValue={p.bio} className={area} />
              </label>
              <label className="flex flex-col gap-1">
                <span className={label}>Tags (comma separated)</span>
                <input name="tags" defaultValue={p.tags.join(", ")} className={input} />
              </label>
              <button className={`${btn} self-start`}>Save & re-score</button>
            </form>
            <p className="mt-3 text-[11px] text-faint">
              Stage: {stageLabel(p.stage)} · added {day(p.createdAt)} ({p.source})
              {p.dmSentAt ? ` · DM ${day(p.dmSentAt)}` : ""}
              {p.followupSentAt ? ` · follow-up ${day(p.followupSentAt)}` : ""}
            </p>
          </Panel>

          <form action={deleteProspectAction.bind(null, p.id)}>
            <button className="text-[12px] text-faint hover:text-[#b42318]">Delete this page from the CRM</button>
          </form>
        </div>
      </div>
    </>
  );
}
