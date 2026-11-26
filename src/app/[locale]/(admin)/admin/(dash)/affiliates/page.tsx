import Link from "next/link";
import type { Prospect } from "@prisma/client";
import {
  PROSPECT_STAGES,
  allTags,
  listProspects,
  queueSettings,
  stageCounts,
  stageLabel,
  todayActions,
  todayQueue,
} from "@/lib/prospects";
import { cn } from "@/lib/cn";
import { Panel, StatTile } from "../_components/ui";
import { DmButton } from "./_components/DmButton";
import { StageBoard } from "./_components/StageBoard";
import { addProspectsAction, discoverAction, markDmSentAction, markFollowupSentAction, queueSettingsAction } from "./actions";
import { aiConfigured } from "@/lib/claude";
import { instagramConfigured } from "@/lib/instagram";
import { DiscoverButton } from "./_components/DiscoverButton";

export const dynamic = "force-dynamic";
// The discovery agent runs as a server action from this page (web search takes a while).
export const maxDuration = 300;
export const metadata = { title: "Admin — Affiliates · CRM" };

const input =
  "h-9 w-full rounded-md border border-line bg-paper px-2 text-sm text-ink focus:border-[var(--accent)] focus:bg-card focus:outline-none";
const label = "font-mono text-[10px] uppercase tracking-[0.12em] text-faint";
const VIEWS = [
  { key: "today", label: "Today" },
  { key: "board", label: "Board" },
  { key: "list", label: "List" },
];

const k = (n: number | null) => (n == null ? "—" : n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n));

function Meta({ p }: { p: Prospect }) {
  return (
    <p className="mt-0.5 flex flex-wrap gap-x-2 text-[12px] text-faint">
      <span>{k(p.followers)} followers</span>
      {p.engagementPct != null && <span>· {p.engagementPct.toFixed(1)}% eng.</span>}
      <span>· {p.lang.toUpperCase()}</span>
      {p.score != null && <span className="font-mono text-ink">· {p.score}</span>}
      {p.scoreNote && <span className="hidden sm:inline">· {p.scoreNote}</span>}
    </p>
  );
}

export default async function CrmPage({
  searchParams,
}: {
  searchParams: Promise<{
    view?: string;
    stage?: string;
    q?: string;
    tag?: string;
    added?: string;
    skipped?: string;
    found?: string;
    verified?: string;
    discoverError?: string;
  }>;
}) {
  const sp = await searchParams;
  const view = VIEWS.some((v) => v.key === sp.view) ? sp.view! : "today";
  const counts = await stageCounts();
  const total = Object.values(counts).reduce((s, n) => s + n, 0);

  return (
    <>
      <div className="mb-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile label="Pages in CRM" value={total} sub={`${counts.found ?? 0} not contacted yet`} />
        <StatTile label="Contacted" value={(counts.dm_sent ?? 0) + (counts.followup_sent ?? 0)} sub="waiting for an answer" />
        <StatTile label="In conversation" value={(counts.replied ?? 0) + (counts.negotiating ?? 0)} />
        <StatTile label="Partners" value={counts.affiliate ?? 0} sub={`${counts.declined ?? 0} declined · ${counts.no_reply ?? 0} no reply`} />
      </div>

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-lg border border-line bg-card p-0.5">
          {VIEWS.map((v) => (
            <Link
              key={v.key}
              href={`/admin/affiliates?view=${v.key}`}
              className={cn("rounded-md px-3 py-1.5 text-[13px]", v.key === view ? "bg-ink text-on-ink" : "text-mute hover:text-ink")}
            >
              {v.label}
            </Link>
          ))}
        </div>
        {sp.discoverError ? (
          <p className="text-[13px] text-[#b42318]">Agent: {sp.discoverError}</p>
        ) : sp.added != null ? (
          <p className="text-[13px] text-mute">
            {sp.found != null ? `Agent found ${sp.found} pages · ` : ""}Added {sp.added} page{sp.added === "1" ? "" : "s"}
            {Number(sp.skipped) > 0 ? ` · ${sp.skipped} skipped (already in the CRM or invalid)` : ""}
            {sp.verified != null && Number(sp.verified) > 0 ? ` · ${sp.verified} verified on Instagram` : ""}.
          </p>
        ) : null}
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1fr_320px] [&>*]:min-w-0">
        <div className="min-w-0">
          {view === "today" && <TodayView />}
          {view === "board" && <BoardView />}
          {view === "list" && <ListView stage={sp.stage} q={sp.q} tag={sp.tag} />}
        </div>
        <aside className="flex flex-col gap-5">
          <Panel title="Find pages (agent)">
            {aiConfigured() ? (
              <form action={discoverAction} className="flex flex-col gap-3">
                <p className="text-[13px] leading-relaxed text-mute">
                  Searches the web for football-edit pages with 3k–100k followers (Americas ranked lower), scores them and
                  writes a DM in their language. It also tops the list up every morning.
                </p>
                <label className="flex items-center gap-2 text-[13px] text-mute">
                  How many
                  <input name="want" type="number" min="5" max="40" defaultValue={20} className={`${input} w-20`} />
                </label>
                <DiscoverButton />
              </form>
            ) : (
              <p className="text-[13px] leading-relaxed text-mute">
                Add <span className="font-mono text-ink">ANTHROPIC_API_KEY</span> to the server environment to let the agent
                search for pages. Until then, paste handles below.
              </p>
            )}
            <p className="mt-3 text-[11px] leading-relaxed text-faint">
              {instagramConfigured()
                ? "Instagram API connected: follower counts, engagement and last post are read from Instagram."
                : "Follower numbers from the web are estimates. Connect the Instagram API (META_ACCESS_TOKEN + META_IG_USER_ID) for real numbers."}
            </p>
          </Panel>
          <Panel title="Add pages">
            <form action={addProspectsAction} className="flex flex-col gap-3">
              <input type="hidden" name="view" value={view} />
              <label className="flex flex-col gap-1.5">
                <span className={label}>@handles or profile links</span>
                <textarea
                  name="handles"
                  required
                  rows={4}
                  placeholder={"@page.edits\ninstagram.com/another_page"}
                  className="w-full rounded-md border border-line bg-paper p-2 text-sm text-ink focus:border-[var(--accent)] focus:outline-none"
                />
              </label>
              <p className="text-[11px] leading-relaxed text-faint">For a single page you can also add its numbers now (or later on its card).</p>
              <div className="grid grid-cols-2 gap-2">
                <label className="flex flex-col gap-1">
                  <span className={label}>Followers</span>
                  <input name="followers" placeholder="12.5k" className={input} />
                </label>
                <label className="flex flex-col gap-1">
                  <span className={label}>Engagement %</span>
                  <input name="engagementPct" placeholder="3.2" className={input} />
                </label>
              </div>
              <button className="h-9 rounded-md bg-ink px-4 text-sm text-on-ink hover:bg-ink-2">Add to CRM</button>
            </form>
          </Panel>
          <QueuePanel />
        </aside>
      </div>
    </>
  );
}

async function QueuePanel() {
  const s = await queueSettings();
  return (
    <Panel title="Daily DM limit">
      <p className="text-[13px] text-mute">
        Today: <span className="font-semibold text-ink">{s.todayCap}</span> new DMs (target {s.target}). Starts at 20/day and
        grows by 10 a week so the account warms up.
      </p>
      {s.blockedAt && (
        <p className="mt-2 rounded-md bg-[#fff8eb] px-2 py-1.5 text-[12px] text-[#b54708]">
          Instagram warning logged on {s.blockedAt} — halved for 7 days.
        </p>
      )}
      <form action={queueSettingsAction} className="mt-3 flex items-end gap-2">
        <input type="hidden" name="intent" value="target" />
        <label className="flex flex-1 flex-col gap-1">
          <span className={label}>Target per day</span>
          <input name="target" type="number" min="5" max="200" defaultValue={s.target} className={input} />
        </label>
        <button className="h-9 rounded-md border border-line px-3 text-[12px] text-ink hover:bg-cloud">Save</button>
      </form>
      <form action={queueSettingsAction} className="mt-2">
        <input type="hidden" name="intent" value={s.blockedAt ? "clear" : "blocked"} />
        <button className="text-[12px] text-mute underline hover:text-ink">
          {s.blockedAt ? "Clear the warning" : "Instagram limited / warned me"}
        </button>
      </form>
      <p className="mt-3 text-[11px] leading-relaxed text-faint">
        Instagram doesn&apos;t publish a DM limit; the risk grows with new accounts, few replies and near-identical messages.
      </p>
    </Panel>
  );
}

async function TodayView() {
  const [{ queue, cap, sentToday }, { followups, awaiting, due }] = await Promise.all([todayQueue(), todayActions()]);
  return (
    <div className="flex flex-col gap-5">
      <Panel title={`Waiting for you (${awaiting.length})`}>
        {awaiting.length === 0 ? (
          <p className="text-[13px] text-faint">No unanswered messages.</p>
        ) : (
          <ul className="divide-y divide-line">
            {awaiting.map((p) => (
              <li key={p.id} className="py-3">
                <Link href={`/admin/affiliates/crm/${p.id}`} className="font-medium text-ink hover:underline">@{p.handle}</Link>
                <span className="ml-2 text-[12px] text-faint">{stageLabel(p.stage)}</span>
                <p className="mt-1 line-clamp-2 text-[13px] text-mute">“{p.events[0]?.text}”</p>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Panel title={`New DMs today · ${sentToday}/${cap} sent`}>
        {queue.length === 0 ? (
          <p className="text-[13px] text-faint">
            {sentToday >= cap ? "Today's limit is reached — come back tomorrow." : "No pages waiting. Add pages or let the agent find some."}
          </p>
        ) : (
          <ul className="divide-y divide-line">
            {queue.map((p) => (
              <li key={p.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <Link href={`/admin/affiliates/crm/${p.id}`} className="font-medium text-ink hover:underline">@{p.handle}</Link>
                  <Meta p={p} />
                  <p className="mt-1 line-clamp-2 text-[12px] text-mute">{p.dmDraft}</p>
                </div>
                <div className="flex shrink-0 gap-2">
                  <DmButton handle={p.handle} text={p.dmDraft} />
                  <form action={markDmSentAction.bind(null, p.id)}>
                    <button className="h-8 rounded-md border border-line px-3 text-[12px] text-ink hover:bg-cloud">Mark sent</button>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Panel title={`Follow-ups due (${followups.length})`}>
        {followups.length === 0 ? (
          <p className="text-[13px] text-faint">Nothing to follow up. Pages get one reminder 5 days after the first DM.</p>
        ) : (
          <ul className="divide-y divide-line">
            {followups.map((p) => (
              <li key={p.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <Link href={`/admin/affiliates/crm/${p.id}`} className="font-medium text-ink hover:underline">@{p.handle}</Link>
                  <p className="text-[12px] text-faint">DM sent {p.dmSentAt?.toISOString().slice(0, 10)}</p>
                </div>
                <div className="flex shrink-0 gap-2">
                  <DmButton handle={p.handle} text={p.followupDraft} label="Copy follow-up & open" />
                  <form action={markFollowupSentAction.bind(null, p.id)}>
                    <button className="h-8 rounded-md border border-line px-3 text-[12px] text-ink hover:bg-cloud">Mark sent</button>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      {due.length > 0 && (
        <Panel title={`Next actions due (${due.length})`}>
          <ul className="divide-y divide-line">
            {due.map((p) => (
              <li key={p.id} className="py-2.5 text-[13px]">
                <Link href={`/admin/affiliates/crm/${p.id}`} className="font-medium text-ink hover:underline">@{p.handle}</Link>
                <span className="ml-2 text-faint">{stageLabel(p.stage)} · due {p.nextActionAt?.toISOString().slice(0, 10)}</span>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </div>
  );
}

async function BoardView() {
  const rows = await listProspects();
  return (
    <StageBoard
      stages={PROSPECT_STAGES.map((s) => ({ key: s.key, label: s.label }))}
      cards={rows.map((p) => ({
        id: p.id,
        handle: p.handle,
        followers: p.followers,
        score: p.score,
        stage: p.stage,
        tags: p.tags,
        lang: p.lang,
        waiting: p.lastEvent?.kind === "reply_in",
      }))}
    />
  );
}

async function ListView({ stage, q, tag }: { stage?: string; q?: string; tag?: string }) {
  const [rows, tags] = await Promise.all([listProspects({ stage, q, tag }), allTags()]);
  return (
    <Panel title={`Pages (${rows.length})`}>
      <form className="mb-4 flex flex-wrap gap-2" action="/admin/affiliates">
        <input type="hidden" name="view" value="list" />
        <input name="q" defaultValue={q} placeholder="Search handle, name, bio" className={`${input} w-56 flex-1`} />
        <select name="stage" defaultValue={stage ?? ""} className={`${input} w-40`}>
          <option value="">All stages</option>
          {PROSPECT_STAGES.map((s) => (
            <option key={s.key} value={s.key}>{s.label}</option>
          ))}
        </select>
        {tags.length > 0 && (
          <select name="tag" defaultValue={tag ?? ""} className={`${input} w-36`}>
            <option value="">All tags</option>
            {tags.map((t) => (
              <option key={t} value={t}>#{t}</option>
            ))}
          </select>
        )}
        <button className="h-9 rounded-md border border-line px-3 text-[12px] text-ink hover:bg-cloud">Filter</button>
      </form>
      {rows.length === 0 ? (
        <p className="py-8 text-center text-sm text-mute">No pages match.</p>
      ) : (
        <div className="-mx-5 -mb-5 overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead>
              <tr className="border-b border-line font-mono text-[10px] uppercase tracking-[0.12em] text-faint">
                <th className="px-5 py-2.5 font-normal">Page</th>
                <th className="px-3 py-2.5 font-normal">Stage</th>
                <th className="px-3 py-2.5 text-right font-normal">Followers</th>
                <th className="px-3 py-2.5 text-right font-normal">Score</th>
                <th className="px-3 py-2.5 font-normal">Last activity</th>
                <th className="px-5 py-2.5 font-normal">Next action</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.id} className="border-b border-line last:border-0 hover:bg-cloud/60">
                  <td className="px-5 py-2.5">
                    <Link href={`/admin/affiliates/crm/${p.id}`} className="font-medium text-ink hover:underline">@{p.handle}</Link>
                    {p.tags.length > 0 && <span className="ml-2 text-[11px] text-faint">#{p.tags.join(" #")}</span>}
                  </td>
                  <td className="px-3 py-2.5 text-[13px]">
                    {stageLabel(p.stage)}
                    {p.lastEvent?.kind === "reply_in" && <span className="ml-1.5 text-[11px] text-[color:var(--accent)]">• waiting for you</span>}
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums text-ink">{k(p.followers)}</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-ink">{p.score ?? "—"}</td>
                  <td className="px-3 py-2.5 text-[12px] text-mute">{p.lastEvent ? p.lastEvent.createdAt.toISOString().slice(0, 10) : "—"}</td>
                  <td className="px-5 py-2.5 text-[12px] text-mute">{p.nextActionAt ? p.nextActionAt.toISOString().slice(0, 10) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}
