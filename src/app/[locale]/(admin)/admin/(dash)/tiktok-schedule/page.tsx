import { moduleBySlug } from "@/lib/admin-nav";
import { prisma } from "@/lib/prisma";
import { ensureSchema } from "@/lib/db-bootstrap";
import { clientKeyHint, getAccount, getCreatorInfo, PRIVACY_LABELS, tiktokConfigured, tiktokRedirectUri, type CreatorInfo } from "@/lib/tiktok-post";
import { cn } from "@/lib/cn";
import { PageHeader, Panel } from "../_components/ui";
import { ScheduleForm } from "./ScheduleForm";
import {
  cancelTikTokPostAction,
  deleteTikTokPostAction,
  disconnectTikTokAction,
  postNowAction,
  refreshQueueAction,
} from "./actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin — TikTok Scheduler" };

const STATUS: Record<string, { label: string; cls: string }> = {
  SCHEDULED: { label: "Scheduled", cls: "bg-[color:var(--accent-soft)] text-ink" },
  UPLOADING: { label: "Uploading", cls: "bg-[color:var(--warning-bg)] text-[color:var(--warning-fg)]" },
  PROCESSING: { label: "Processing on TikTok", cls: "bg-[color:var(--warning-bg)] text-[color:var(--warning-fg)]" },
  PUBLISHED: { label: "Published", cls: "bg-[color:var(--success-bg)] text-[color:var(--success-fg)]" },
  FAILED: { label: "Failed", cls: "bg-[color:var(--danger-bg)] text-[color:var(--danger-fg)]" },
  CANCELLED: { label: "Cancelled", cls: "bg-cloud text-mute" },
};

const ERRORS: Record<string, string> = {
  config: "Add TIKTOK_CLIENT_KEY and TIKTOK_CLIENT_SECRET in Vercel → Settings → Environment Variables, then redeploy.",
  state: "The TikTok login couldn't be verified (expired or opened in another browser). Try again.",
  token: "TikTok didn't accept the login. Check the Client key/secret and the Redirect URI, then try again.",
  client_key: "TikTok rejected the Client key. Use the SANDBOX Client key (not Production), with no spaces — see the check below.",
  access_denied: "The TikTok login was cancelled.",
};

const btn =
  "h-8 rounded-md border border-line px-3 font-mono text-[10px] uppercase tracking-[0.1em] text-ink transition-colors hover:bg-cloud";

function lisbon(d: Date): string {
  return d.toLocaleString("en-GB", { timeZone: "Europe/Lisbon", dateStyle: "medium", timeStyle: "short" });
}

export default async function TikTokSchedulePage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; connected?: string }>;
}) {
  const { error, connected } = await searchParams;
  const mod = moduleBySlug("tiktok-schedule")!;
  const configured = tiktokConfigured();
  await ensureSchema();
  const account = configured ? await getAccount() : null;
  let creator: CreatorInfo | null = null;
  let creatorError: string | null = null;
  if (account) {
    try {
      creator = await getCreatorInfo();
    } catch (e) {
      creatorError = e instanceof Error ? e.message : String(e);
    }
  }
  const posts = await prisma.tikTokPost.findMany({ orderBy: [{ scheduledAt: "desc" }], take: 50 });

  return (
    <>
      <PageHeader module={mod} />

      {error && (
        <p className="mb-5 rounded-lg border border-[color:var(--danger-border)] bg-[color:var(--danger-bg)] px-4 py-3 text-[13px] text-[color:var(--danger-fg)]">
          {ERRORS[error] ?? `TikTok error: ${error}`}
        </p>
      )}
      {connected && (
        <p className="mb-5 inline-flex rounded-full bg-[color:var(--success-bg)] px-3 py-1 font-mono text-[11px] uppercase tracking-[0.08em] text-[color:var(--success-fg)]">
          TikTok account connected
        </p>
      )}

      {!configured ? (
        <Panel title="Set up">
          <ol className="list-decimal space-y-2 pl-5 text-[13px] leading-relaxed text-mute">
            <li>
              In <span className="text-ink">developers.tiktok.com</span>, open the app (Sandbox while testing) and copy its
              <span className="text-ink"> Client key</span> and <span className="text-ink">Client secret</span>.
            </li>
            <li>
              In Vercel → Settings → Environment Variables add <span className="font-mono text-ink">TIKTOK_CLIENT_KEY</span> and{" "}
              <span className="font-mono text-ink">TIKTOK_CLIENT_SECRET</span>, then redeploy.
            </li>
            <li>
              The app&rsquo;s Login Kit Redirect URI must be <span className="font-mono text-ink">{tiktokRedirectUri()}</span>.
            </li>
            <li>Video uploads need a Vercel Blob store (Vercel → Storage → Create → Blob → connect to this project).</li>
          </ol>
        </Panel>
      ) : (
        <div className="grid gap-5 lg:grid-cols-[420px_1fr]">
          <Panel title={account ? "New post" : "Connect TikTok"}>
            {!account ? (
              <div className="text-[13px] text-mute">
                <p>Connect the store&rsquo;s TikTok account once. Posts are only ever published when you schedule them here.</p>
                {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
                <a
                  href="/api/tiktok/connect"
                  className="mt-4 inline-flex h-10 items-center rounded-md bg-ink px-4 font-mono text-[11px] uppercase tracking-[0.1em] text-on-ink hover:bg-ink-2"
                >
                  Connect TikTok account
                </a>
                {(() => {
                  const k = clientKeyHint();
                  return (
                    <div className="mt-5 rounded-lg border border-line bg-paper p-3 text-[12px] leading-relaxed">
                      <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-faint">Check before connecting</p>
                      <p className="mt-1 text-ink">
                        Client key in use: <span className="font-mono">{k.masked}</span> ({k.length} characters) —{" "}
                        {k.sandbox ? "looks like a Sandbox key ✓" : "does NOT look like a Sandbox key (Sandbox keys usually start with “sb”)"}
                      </p>
                      {k.hadWhitespace && (
                        <p className="mt-1 text-[color:var(--warning-fg)]">
                          The value in Vercel has spaces or a line break — they&rsquo;re ignored now, but re-paste it cleanly.
                        </p>
                      )}
                      <p className="mt-1 text-mute">
                        Compare with the Sandbox&rsquo;s Client key on developers.tiktok.com (first and last 4 characters).
                        Redirect URI registered there must be <span className="font-mono text-ink">{tiktokRedirectUri()}</span>.
                      </p>
                    </div>
                  );
                })()}
              </div>
            ) : creator ? (
              <ScheduleForm creator={creator} />
            ) : (
              <p className="text-[13px] text-[color:var(--danger-fg)]">
                Couldn&rsquo;t read the account from TikTok: {creatorError}. Try reconnecting.
              </p>
            )}
            {account && (
              <form action={disconnectTikTokAction} className="mt-6 border-t border-line pt-4">
                <p className="text-[12px] text-faint">
                  Connected as <span className="text-ink">{account.displayName || account.openId}</span>.
                </p>
                <button type="submit" className={cn(btn, "mt-2")}>
                  Disconnect
                </button>
              </form>
            )}
          </Panel>

          <Panel
            title="Queue"
            right={
              <form action={refreshQueueAction}>
                <button type="submit" className={btn}>
                  Check now
                </button>
              </form>
            }
          >
            <p className="mb-4 text-[12px] leading-relaxed text-faint">
              Times are Lisbon time. The queue is checked on admin and store visits (about once a minute) and by the
              cron link, if you set one up. After TikTok receives a video it takes a few minutes to process.
            </p>
            {posts.length === 0 ? (
              <p className="py-8 text-center text-sm text-faint">Nothing scheduled yet.</p>
            ) : (
              <ul className="divide-y divide-line">
                {posts.map((p) => {
                  const s = STATUS[p.status] ?? { label: p.status, cls: "bg-cloud text-mute" };
                  return (
                    <li key={p.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={cn("rounded-full px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.08em]", s.cls)}>
                            {s.label}
                          </span>
                          <span className="font-mono text-[12px] text-ink">{lisbon(p.postedAt ?? p.scheduledAt)}</span>
                          <span className="text-[12px] text-faint">· {PRIVACY_LABELS[p.privacyLevel] ?? p.privacyLevel}</span>
                        </div>
                        <p className="mt-1 line-clamp-2 text-[13px] text-mute">{p.caption || <em>No caption</em>}</p>
                        {p.error && p.status !== "PUBLISHED" && (
                          <p className="mt-1 break-words font-mono text-[11px] text-[color:var(--danger-fg)]">{p.error}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        {(p.status === "SCHEDULED" || p.status === "FAILED") && (
                          <form action={postNowAction.bind(null, p.id)}>
                            <button type="submit" className={btn}>
                              {p.status === "FAILED" ? "Retry now" : "Post now"}
                            </button>
                          </form>
                        )}
                        {p.status === "SCHEDULED" && (
                          <form action={cancelTikTokPostAction.bind(null, p.id)}>
                            <button type="submit" className={btn}>
                              Cancel
                            </button>
                          </form>
                        )}
                        {["PUBLISHED", "FAILED", "CANCELLED"].includes(p.status) && (
                          <form action={deleteTikTokPostAction.bind(null, p.id)}>
                            <button type="submit" className={cn(btn, "text-[color:var(--danger-fg)]")}>
                              Remove
                            </button>
                          </form>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>
        </div>
      )}
    </>
  );
}
