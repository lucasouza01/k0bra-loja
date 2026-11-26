import { listReplies, answersOf, REPLY_LOCALES } from "@/lib/replies";
import { Panel } from "../../_components/ui";
import { LibraryAsk } from "../_components/LibraryAsk";
import { CopyButton } from "@/components/partner/CopyButton";
import { deleteReplyAction, saveReplyAction } from "../actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin — Affiliates · Replies" };

const input =
  "h-9 w-full rounded-md border border-line bg-paper px-2 text-sm text-ink focus:border-[var(--accent)] focus:bg-card focus:outline-none";
const area = "w-full rounded-md border border-line bg-paper p-2 text-[13px] text-ink focus:border-[var(--accent)] focus:bg-card focus:outline-none";
const label = "font-mono text-[10px] uppercase tracking-[0.12em] text-faint";
const LOCALE_NAME: Record<string, string> = { en: "English", pt: "Português", es: "Español", fr: "Français" };

export default async function RepliesPage() {
  const replies = await listReplies();
  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1fr_340px] [&>*]:min-w-0">
      <div className="flex min-w-0 flex-col gap-4">
        {replies.map((r) => {
          const a = answersOf(r);
          return (
            <details key={r.id} className="group rounded-xl border border-line bg-card admin-shadow">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-3.5">
                <span className="text-sm font-semibold text-ink">{r.question}</span>
                <span className="text-[12px] text-faint group-open:hidden">open</span>
              </summary>
              <div className="border-t border-line p-5">
                <div className="grid gap-3 md:grid-cols-2">
                  {REPLY_LOCALES.map((l) => (
                    <div key={l} className="rounded-lg border border-line p-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className={label}>{LOCALE_NAME[l]}</span>
                        <CopyButton text={a[l]} label="Copy" done="Copied" className="h-7 rounded-md border-line px-2.5 text-[10px]" />
                      </div>
                      <p className="mt-2 whitespace-pre-line text-[13px] leading-relaxed text-ink">{a[l] || "—"}</p>
                    </div>
                  ))}
                </div>
                <details className="mt-4">
                  <summary className="cursor-pointer text-[12px] text-mute hover:text-ink">Edit</summary>
                  <form action={saveReplyAction.bind(null, r.id)} className="mt-3 flex flex-col gap-3">
                    <input name="question" defaultValue={r.question} className={input} />
                    <div className="grid gap-3 md:grid-cols-2">
                      {REPLY_LOCALES.map((l) => (
                        <label key={l} className="flex flex-col gap-1">
                          <span className={label}>{LOCALE_NAME[l]}</span>
                          <textarea name={l} rows={4} defaultValue={a[l]} className={area} />
                        </label>
                      ))}
                    </div>
                    <div className="flex items-center gap-4">
                      <button className="h-9 rounded-md bg-ink px-4 text-sm text-on-ink hover:bg-ink-2">Save</button>
                    </div>
                  </form>
                  <form action={deleteReplyAction.bind(null, r.id)} className="mt-2">
                    <button className="text-[12px] text-faint hover:text-[#b42318]">Delete</button>
                  </form>
                </details>
              </div>
            </details>
          );
        })}
      </div>

      <aside className="flex flex-col gap-5">
        <Panel title="Answer a question">
          <LibraryAsk />
        </Panel>
        <Panel title="New saved answer">
          <form action={saveReplyAction.bind(null, null)} className="flex flex-col gap-3">
            <input name="question" required placeholder="Question" className={input} />
            {REPLY_LOCALES.map((l) => (
              <label key={l} className="flex flex-col gap-1">
                <span className={label}>{LOCALE_NAME[l]}</span>
                <textarea name={l} rows={3} className={area} />
              </label>
            ))}
            <button className="h-9 rounded-md bg-ink px-4 text-sm text-on-ink hover:bg-ink-2">Save answer</button>
          </form>
        </Panel>
      </aside>
    </div>
  );
}
