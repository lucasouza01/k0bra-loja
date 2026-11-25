import { moduleBySlug } from "@/lib/admin-nav";
import { listContactMessages } from "@/lib/contact";
import { PageHeader, Panel, StatTile } from "../_components/ui";
import { toggleMessageHandledAction, deleteMessageAction } from "./actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin — Customer Service" };

export default async function SupportPage() {
  const mod = moduleBySlug("support")!;
  const messages = await listContactMessages();
  const unhandled = messages.filter((m) => !m.handled).length;

  return (
    <>
      <PageHeader module={mod} />

      <div className="mb-8 grid gap-4 sm:grid-cols-3">
        <StatTile label="Messages" value={messages.length} />
        <StatTile label="New" value={unhandled} />
        <StatTile label="Handled" value={messages.length - unhandled} />
      </div>

      <Panel title="Contact inbox">
        {messages.length === 0 ? (
          <p className="py-10 text-center text-sm text-faint">
            No messages yet. Submissions from the storefront contact form appear here.
          </p>
        ) : (
          <ul className="divide-y divide-line">
            {messages.map((m) => (
              <li key={m.id} className={m.handled ? "py-4 opacity-60" : "py-4"}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-ink">{m.name}</span>
                      {!m.handled && (
                        <span className="inline-flex items-center rounded-full bg-[color:var(--accent-soft)] px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.1em] text-[color:var(--accent)]">
                          New
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 font-mono text-[12px] text-mute">
                      <a href={`mailto:${m.email}`} className="underline underline-offset-2 hover:text-ink">{m.email}</a>
                      {m.phone ? ` · ${m.phone}` : ""}
                    </div>
                  </div>
                  <span className="shrink-0 font-mono text-[11px] text-faint">
                    {new Date(m.createdAt).toISOString().slice(0, 16).replace("T", " ")}
                  </span>
                </div>
                <p className="mt-2.5 whitespace-pre-wrap text-sm leading-relaxed text-ink">{m.message}</p>
                <div className="mt-3 flex items-center gap-2">
                  <form action={toggleMessageHandledAction.bind(null, m.id, !m.handled)}>
                    <button
                      type="submit"
                      className="h-8 rounded-md border border-line px-3 font-mono text-[10px] uppercase tracking-[0.1em] text-ink transition-colors hover:bg-cloud"
                    >
                      {m.handled ? "Mark as new" : "Mark handled"}
                    </button>
                  </form>
                  <form action={deleteMessageAction.bind(null, m.id)}>
                    <button
                      type="submit"
                      className="h-8 rounded-md border border-line px-3 font-mono text-[10px] uppercase tracking-[0.1em] text-[color:var(--danger-fg)] transition-colors hover:bg-[color:var(--danger-bg)]"
                    >
                      Delete
                    </button>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <p className="mt-5 text-[12px] leading-relaxed text-faint">
        Messages come from the storefront contact form and are stored here — no email is sent. Reply using the
        customer&apos;s email or WhatsApp.
      </p>
    </>
  );
}
